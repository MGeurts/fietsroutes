// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { QrRouteImport } from "./components/QrRouteImport";
import { parseRouteShareUrl, routeShareUrl } from "./domain/sharing";

const decoder = vi.hoisted(() => vi.fn());
vi.mock("jsqr", () => ({ default: decoder }));
let root: Root, element: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  element = document.createElement("div");
  root = createRoot(element);
  decoder.mockReset();
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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
it("bevestigt een gelezen route expliciet en houdt opslagfouten zichtbaar", async () => {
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
  expect(onImport).not.toHaveBeenCalled();
  expect(element.textContent).toContain("Test");
  await act(async () =>
    [...element.querySelectorAll("button")]
      .find((b) => b.textContent === "Route importeren")!
      .click(),
  );
  expect(onImport).toHaveBeenCalledWith({ stops: ["1", "2"], name: "Test" });
  expect(onClose).not.toHaveBeenCalled();
  expect(element.querySelector("[role=alert]")?.textContent).toBe("Opslag vol");
});
it("stopt een camerastream die pas na sluiten beschikbaar komt", async () => {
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
  await act(async () =>
    [...element.querySelectorAll("button")]
      .find((b) => b.textContent === "Camera starten")!
      .click(),
  );
  expect(getUserMedia).toHaveBeenCalledWith({
    video: { facingMode: { ideal: "environment" } },
    audio: false,
  });
  await act(async () => root.render(null));
  await act(async () => resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream));
  expect(stop).toHaveBeenCalled();
  Reflect.deleteProperty(navigator, "mediaDevices");
});
it("scant een camerabeeld en stopt de camera vóór de importbevestiging", async () => {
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
  const onImport = vi.fn();
  await act(async () => root.render(<QrRouteImport onImport={onImport} onClose={vi.fn()} />));
  await act(async () =>
    [...element.querySelectorAll("button")]
      .find((b) => b.textContent === "Camera starten")!
      .click(),
  );
  expect(element.textContent).toContain("Camera-route");
  expect(stop).toHaveBeenCalled();
  expect(onImport).not.toHaveBeenCalled();
  expect(element.querySelector("video")).toBeNull();
  Reflect.deleteProperty(navigator, "mediaDevices");
});
it("leest een QR-afbeelding lokaal en sluit de bitmap na gebruik", async () => {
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
  expect(element.textContent).toContain("Foto");
  expect(close).toHaveBeenCalled();
  expect(onImport).not.toHaveBeenCalled();
  await act(async () =>
    [...element.querySelectorAll("button")]
      .find((b) => b.textContent === "Route importeren")!
      .click(),
  );
  expect(onClose).toHaveBeenCalled();
  expect(onImport).toHaveBeenCalledWith({ name: "Foto", stops: ["1", "2"] });
});
