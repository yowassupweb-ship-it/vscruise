import { useCallback, useEffect, useId, useSyncExternalStore } from "react";

type Mode = "pending" | "hover" | "open" | null;
const HOVER_DELAY = 700;
let active: { id: string; mode: Exclude<Mode, null> } | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useCardPopover() {
  const id = useId();
  const mode = useSyncExternalStore(subscribe, () => active?.id === id ? active.mode : null, () => null);
  const setMode = useCallback((next: Mode | ((current: Mode) => Mode)) => {
    const current = active?.id === id ? active.mode : null;
    const mode = typeof next === "function" ? next(current) : next;
    if (mode === current) return;
    active = mode === null ? undefined : { id, mode };
    listeners.forEach((listener) => listener());
  }, [id]);

  useEffect(() => () => setMode(null), [setMode]);
  useEffect(() => {
    if (mode !== "pending") return;
    const timeout = window.setTimeout(() => {
      setMode((current) => current === "pending" ? "hover" : current);
    }, HOVER_DELAY);
    return () => window.clearTimeout(timeout);
  }, [mode, setMode]);
  return [mode, setMode] as const;
}
