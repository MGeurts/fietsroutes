import { useCallback, useState } from "react";

/** One state transition per edit keeps undo/redo coherent during batched updates. */
export function useRouteHistory(initial: string[]) {
  const [state, setState] = useState({ entries: [[...initial]], cursor: 0 });
  const push = useCallback(
    (ids: string[]) =>
      setState((current) => ({
        entries: [...current.entries.slice(0, current.cursor + 1), [...ids]],
        cursor: current.cursor + 1,
      })),
    [],
  );
  const reset = useCallback(
    (ids: string[]) => setState({ entries: [[], [...ids]], cursor: 1 }),
    [],
  );
  const undo = useCallback(
    () => setState((current) => ({ ...current, cursor: Math.max(0, current.cursor - 1) })),
    [],
  );
  const redo = useCallback(
    () =>
      setState((current) => ({
        ...current,
        cursor: Math.min(current.entries.length - 1, current.cursor + 1),
      })),
    [],
  );
  return {
    stops: state.entries[state.cursor],
    canUndo: state.cursor > 0,
    canRedo: state.cursor < state.entries.length - 1,
    push,
    reset,
    undo,
    redo,
  };
}
