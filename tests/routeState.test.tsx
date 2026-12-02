// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRouteHistory } from "../src/useRouteHistory";
import { useRouteLibrary } from "../src/useRouteLibrary";
import type { SavedRoute } from "../src/domain/storage";

let root: Root, element: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.clear();
  element = document.createElement("div");
  root = createRoot(element);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
});
it("verwerkt gebatchte routebewerkingen en wist alleen de redo-tak na een nieuwe wijziging", async () => {
  let history!: ReturnType<typeof useRouteHistory>;
  function Probe() {
    history = useRouteHistory(["1"]);
    return null;
  }
  await act(async () => root.render(<Probe />));
  const ids = ["1", "2"];
  await act(async () => {
    history.push(ids);
    history.push(["1", "2", "3"]);
  });
  ids.push("mutated");
  expect(history.stops).toEqual(["1", "2", "3"]);
  await act(async () => history.undo());
  expect(history.stops).toEqual(["1", "2"]);
  expect(history.canRedo).toBe(true);
  await act(async () => history.push(["1", "4"]));
  expect(history.canRedo).toBe(false);
  await act(async () => {
    history.undo();
    history.undo();
    history.undo();
  });
  expect(history.stops).toEqual(["1"]);
  expect(history.canUndo).toBe(false);
  await act(async () => history.reset(["3", "2"]));
  expect(history.stops).toEqual(["3", "2"]);
  await act(async () => history.undo());
  expect(history.stops).toEqual([]);
});
it("beschermt onleesbare opslag, herlaadt na een storage-event en bewaart geen externe corruptie", async () => {
  let library!: ReturnType<typeof useRouteLibrary>;
  function Probe() {
    library = useRouteLibrary();
    return null;
  }
  localStorage.setItem("fietsroutes:library:v1", "{invalid");
  await act(async () => root.render(<Probe />));
  expect(library.error).toContain("niet leesbaar");
  expect(library.persist([])).toBe(false);
  expect(localStorage.getItem("fietsroutes:library:v1")).toBe("{invalid");
  localStorage.removeItem("fietsroutes:library:v1");
  await act(async () => window.dispatchEvent(new Event("storage")));
  expect(library.error).toBe("");
  const saved: SavedRoute = {
    id: "test",
    name: "Test",
    stops: ["1", "2"],
    favorite: false,
    updatedAt: new Date().toISOString(),
  };
  await act(async () => expect(library.persist([saved])).toBe(true));
  expect(library.library).toHaveLength(1);
  localStorage.setItem("fietsroutes:library:v1", "broken-again");
  await act(async () => expect(library.persist([])).toBe(false));
  expect(localStorage.getItem("fietsroutes:library:v1")).toBe("broken-again");
});
