"use client";

import { useCallback, useEffect, useState } from "react";

const URL_CHANGE = "vemirix:urlchange";

/** Tell useQueryState the URL changed without a remount (a push to the same page). */
export function notifyUrlChange() {
  // After the router has written the new URL.
  setTimeout(() => window.dispatchEvent(new Event(URL_CHANGE)), 50);
}

/**
 * A piece of page state kept in the URL's query string (?tab=findings&f=...),
 * so a reload, the back button after leaving, or a shared link lands on the
 * same view. Written with history.replaceState: switching a tab is not a
 * navigation and must not fill the back stack.
 */
export function useQueryState<T extends string>(
  key: string,
  fallback: T,
  allowed?: readonly T[],
): [T, (v: T | null) => void] {
  const [value, setValue] = useState<T>(fallback);

  // Read after mount (the server render has no URL to read), and again when
  // the URL changes under the same page: back / forward, or a link to the
  // page already open (announced with notifyUrlChange).
  useEffect(() => {
    const read = () => {
      const raw = new URLSearchParams(window.location.search).get(key);
      if (raw === null) setValue(fallback);
      else if (!allowed || (allowed as readonly string[]).includes(raw)) setValue(raw as T);
    };
    read();
    window.addEventListener("popstate", read);
    window.addEventListener(URL_CHANGE, read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener(URL_CHANGE, read);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback(
    (v: T | null) => {
      setValue(v ?? fallback);
      const url = new URL(window.location.href);
      if (v === null || v === fallback) url.searchParams.delete(key);
      else url.searchParams.set(key, v);
      window.history.replaceState(window.history.state, "", url);
    },
    [key, fallback],
  );

  return [value, set];
}
