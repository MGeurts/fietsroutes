import { useCallback, useEffect, useState } from "react";
import { readLibrary, writeLibrary, type SavedRoute } from "./domain/storage";

/** An unreadable library is never overwritten; another tab can repair it. */
export function useRouteLibrary() {
  const [library, setLibrary] = useState<SavedRoute[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    const load = () => {
      try {
        setLibrary(readLibrary());
        setError("");
      } catch {
        setError(
          "De bibliotheek is niet leesbaar. Opslaan is geblokkeerd om je gegevens te bewaren.",
        );
      }
    };
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, []);
  const persist = useCallback(
    (next: SavedRoute[]) => {
      if (error) return false;
      try {
        // Recheck at write time: storage may have changed since the last event.
        readLibrary();
        writeLibrary(next);
        setLibrary(next);
        return true;
      } catch {
        return false;
      }
    },
    [error],
  );
  return { library, error, persist };
}
