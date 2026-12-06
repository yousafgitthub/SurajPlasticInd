import { useCallback, useRef, useState } from "react";

/** Guards local (non-Inertia) save handlers against double-clicks. */
export function useSubmitLock(unlockDelayMs = 500) {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);

  const run = useCallback((action: () => boolean | void) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    let ok = true;
    try {
      ok = action() !== false;
    } catch (error) {
      ok = false;
      throw error;
    } finally {
      window.setTimeout(
        () => {
          locked.current = false;
          setBusy(false);
        },
        ok ? unlockDelayMs : 0,
      );
    }
  }, [unlockDelayMs]);

  return { busy, run };
}
