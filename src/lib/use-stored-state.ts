"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * A view preference kept in localStorage (sort order, collapsed groups...),
 * so it survives a reload. Read after mount: the server render has no storage.
 */
export function useStoredState<T>(key: string, fallback: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      // Private mode or a bad value: keep the default.
    }
  }, [key]);
  const set = useCallback(
    (v: T) => {
      setValue(v);
      try {
        window.localStorage.setItem(key, JSON.stringify(v));
      } catch {
        // Storage full or blocked: the preference lasts for this page only.
      }
    },
    [key],
  );
  return [value, set];
}

/** Fired after the repository list changes shape, so the sidebar can refetch. */
export const REPOS_CHANGED = "vemirix:repos-changed";
export const announceReposChanged = () => window.dispatchEvent(new Event(REPOS_CHANGED));
