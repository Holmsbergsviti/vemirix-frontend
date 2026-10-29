"use client";

/**
 * A minimal data-loading hook.
 *
 * Deliberately not React Query: the dashboard has a handful of endpoints, no
 * cross-screen cache invalidation to speak of, and adding a data library before
 * there is a caching problem to solve is weight without payoff. If mutations
 * and shared cache invalidation arrive later, this is the one file to replace.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "./api/types";

interface AsyncState<T> {
  data: T | null;
  error: string | null;
  /** The backend's `error` code for the last failure, when it sent one. */
  errorCode: string | null;
  loading: boolean;
  reload: () => void;
  /** Replace the data in place, e.g. with what a mutation returned. */
  mutate: (update: (prev: T | null) => T | null) => void;
}

export function useAsync<T>(
  fn: () => Promise<T>,
  deps: unknown[],
  options: { enabled?: boolean } = {},
): AsyncState<T> {
  const { enabled = true } = options;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [nonce, setNonce] = useState(0);

  // Keep the latest fn without making it a dependency of the effect.
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);

    fnRef
      .current()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
        setErrorCode(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Something went wrong");
        setErrorCode(e instanceof ApiError ? e.code : null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const mutate = useCallback((update: (prev: T | null) => T | null) => setData(update), []);

  return { data, error, errorCode, loading, reload, mutate };
}
