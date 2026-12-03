import { useCallback, useState, useSyncExternalStore } from "react";
import { clampRailWidth, parseRailWidth, type RailWidthLimits } from "@/lib/menu-layout";

/**
 * The category sidebar's width, remembered in this browser only (like the print method), so each till keeps
 * its own. Stored in localStorage as a number of pixels. Storage can be missing or blocked, so every access
 * is guarded and the sidebar simply uses its default width without it.
 */
const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: number | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, String(value));
  } catch {
    // Private mode or blocked storage: the width simply is not remembered.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export interface RailWidth {
  /** The width to draw, in pixels: the live value while dragging, otherwise the saved one. */
  width: number;
  limits: RailWidthLimits;
  /** Shows a width without saving it (while dragging). */
  preview: (width: number) => void;
  /** Saves a width (end of a drag, or a key press). */
  commit: (width: number) => void;
  /** Drops an unsaved preview (a drag the browser interrupted). */
  cancel: () => void;
  /** Forgets the saved width and goes back to the default. */
  reset: () => void;
}

/** `storageKey` keeps the billing screen and the menu list from sharing one width. */
export function useRailWidth(storageKey: string, limits: RailWidthLimits): RailWidth {
  // The server has no storage, so it renders the default width and the browser corrects it.
  const raw = useSyncExternalStore(
    subscribe,
    () => read(storageKey),
    () => null,
  );
  const saved = parseRailWidth(raw, limits);
  const [dragging, setDragging] = useState<number | null>(null);

  const preview = useCallback((width: number) => setDragging(clampRailWidth(width, limits)), [limits]);
  const commit = useCallback(
    (width: number) => {
      setDragging(null);
      write(storageKey, clampRailWidth(width, limits));
    },
    [limits, storageKey],
  );
  const reset = useCallback(() => {
    setDragging(null);
    write(storageKey, null);
  }, [storageKey]);

  const cancel = useCallback(() => setDragging(null), []);

  return { width: dragging ?? saved, limits, preview, commit, cancel, reset };
}
