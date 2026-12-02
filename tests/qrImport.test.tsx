// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { QrRouteImport } from "../src/components/QrRouteImport";
import { parseRouteShareUrl, routeShareUrl } from "../src/domain/sharing";

const decoder = vi.hoisted(() => vi.fn());
vi.mock("jsqr", () => ({ default: decoder }));
let root: Root, element: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  element = document.createElement("div");
  root = createRoot(element);
  decoder.mockReset();
  HTMLDialogElement.prototype.showModal = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "mediaDevices");
});
it("leest bestaande QR-deellinks, inclusief Nederlandse punten en routenaam", () => {
  expect(parseRouteShareUrl(routeShareUrl(["1", "nl:2", "1"], "Bos & café"))).toEqual({
    stops: ["1", "nl:2", "1"],
    name: "Bos & café",
  });
});
it.each([
  "https://example.com/#route=1,2",
  "javascript:alert(1)",
  "https://fietsroutes.kreaweb.be/#route=1",
  "https://fietsroutes.kreaweb.be/#route=1,2&route=3,4",
  "https://fietsroutes.kreaweb.be/#route=1,wrong",
  "https://fietsroutes.kreaweb.be/other#route=1,2",
  routeShareUrl(["1", "2"]).replace("#", "?x=1#"),
])("weigert ongeldige QR-inhoud (%#)", (value) =>
  expect(() => parseRouteShareUrl(value)).toThrow("geen geldige"),
);
it("importeert een gelezen link direct en houdt opslagfouten zichtbaar", async () => {
  const onImport = vi.fn(() => {
      throw Error("Opslag vol");
    }),
    onClose = vi.fn();
  await act(async () => root.render(<QrRouteImport onImport={onImport} onClose={onClose} />));
  await act(async () => {
    const input = element.querySelector<HTMLInputElement>("#qr-link")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      input,
      routeShareUrl(["1", "2"], "Test"),
    );
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () =>
    [...element.querySelectorAll("button")].find((b) => b.textContent === "Link lezen")!.click(),
  );
  expect(onImport).toHaveBeenCalledWith({ stops: ["1", "2"], name: "Test" });
  expect(onClose).not.toHaveBeenCalled();
  expect(element.querySelector("[role=alert]")?.textContent).toBe("Opslag vol");
});
it("opent direct een cameradialoog en stopt een laat beschikbare stream bij sluiten", async () => {
  let resolve!: (stream: MediaStream) => void;
  const stop = vi.fn(),
    getUserMedia = vi.fn(
      () =>
        new Promise<MediaStream>((r) => {
          resolve = r;
        }),
    );
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    {} as CanvasRenderingContext2D,
  );
  await act(async () => root.render(<QrRouteImport onImport={vi.fn()} onClose={vi.fn()} />));
  expect(element.querySelector("dialog h2")?.textContent).toBe("QR-code scannen");
  expect(getUserMedia).toHaveBeenCalledWith({
    video: { facingMode: { ideal: "environment" } },
    audio: false,
  });
  await act(async () => root.render(null));
  await act(async () => resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream));
  expect(stop).toHaveBeenCalled();
});
it("importeert een cameracode direct éénmaal en stopt de camera", async () => {
  const stop = vi.fn();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop }] })) },
  });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(100);
  vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(100);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    getImageData: () => ({ data: new Uint8ClampedArray(40000), width: 100, height: 100 }),
  } as unknown as CanvasRenderingContext2D);
  decoder.mockReturnValue({ data: routeShareUrl(["1", "2"], "Camera-route") });
  const onImport = vi.fn(),
    onClose = vi.fn();
  await act(async () => root.render(<QrRouteImport onImport={onImport} onClose={onClose} />));
  expect(onImport).toHaveBeenCalledExactlyOnceWith({ name: "Camera-route", stops: ["1", "2"] });
  expect(onClose).toHaveBeenCalledOnce();
  expect(stop).toHaveBeenCalled();
  expect(element.querySelector("video")).toBeNull();
});
it("importeert een QR-afbeelding direct en sluit de bitmap", async () => {
  const close = vi.fn();
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width: 100, height: 100, close })),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    getImageData: () => ({ data: new Uint8ClampedArray(40000), width: 100, height: 100 }),
  } as unknown as CanvasRenderingContext2D);
  decoder.mockReturnValue({ data: routeShareUrl(["1", "2"], "Foto") });
  const onImport = vi.fn(),
    onClose = vi.fn();
  await act(async () => root.render(<QrRouteImport onImport={onImport} onClose={onClose} />));
  await act(async () => {
    const input = element.querySelector<HTMLInputElement>("#qr-image")!;
    Object.defineProperty(input, "files", {
      value: [new File(["qr"], "qr.png", { type: "image/png" })],
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(close).toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
  expect(onImport).toHaveBeenCalledWith({ name: "Foto", stops: ["1", "2"] });
});
