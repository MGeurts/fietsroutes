// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useApproach } from "../src/useApproach";
import { fetchApproach } from "../src/domain/approach";
vi.mock("../src/domain/approach", () => ({ fetchApproach: vi.fn() }));
it("berekent niet wanneer uitgeschakeld, start bij inschakelen en annuleert bij uitschakelen", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  vi.useFakeTimers();
  const root = createRoot(document.createElement("div"));
  let state: ReturnType<typeof useApproach>;
  const origin: [number, number] = [5, 51],
    start: [number, number] = [5.01, 51];
  function Probe({ enabled }: { enabled: boolean }) {
    state = useApproach(origin, start, true, false, 0, 0, enabled);
    return null;
  }
  vi.mocked(fetchApproach).mockImplementation(() => new Promise(() => {}));
  try {
    await act(async () => root.render(<Probe enabled={false} />));
    await act(async () => vi.advanceTimersByTime(600));
    expect(fetchApproach).not.toHaveBeenCalled();
    expect(state!.status).toBe("");
    await act(async () => root.render(<Probe enabled />));
    await act(async () => vi.advanceTimersByTime(600));
    expect(fetchApproach).toHaveBeenCalledOnce();
    const signal = vi.mocked(fetchApproach).mock.calls[0][2];
    await act(async () => root.render(<Probe enabled={false} />));
    expect(signal.aborted).toBe(true);
    expect(state!.route).toBeNull();
    expect(state!.status).toBe("");
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.resetAllMocks();
  }
});
