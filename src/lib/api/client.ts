/**
 * Thin fetch wrapper around the Vemirix API.
 *
 * Responsibilities, and deliberately nothing more:
 *   · prefix `/api/v1`
 *   · attach the bearer token
 *   · refresh once on 401, then replay the original request
 *   · turn `{ detail }` error bodies into a typed `ApiError`
 */
import { API_V1 } from "./config";
import { tokenStore } from "./tokens";
import { ApiError, type TokenPair } from "./types";

type Json = Record<string, unknown> | unknown[];

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: Json;
  /** Skip the Authorization header (login, register, refresh, health). */
  anonymous?: boolean;
  signal?: AbortSignal;
}

/**
 * Fired on `window` when the session ends underneath the app (the refresh
 * token was rejected), so the dashboard can stop showing a signed-in user.
 */
export const SESSION_EXPIRED_EVENT = "vemirix:session-expired";

/** In-flight refresh, shared so parallel 401s trigger only one round-trip. */
let refreshInFlight: Promise<TokenPair | null> | null = null;

/**
 * Turn an error response into a typed `ApiError`.
 *
 * Three shapes reach us, and the first is the common one:
 *
 *   Vemirix errors    { error, message, detail? }   — app/core/errors.py
 *   FastAPI abort     { detail: "..." }             — raw HTTPException
 *   FastAPI validation{ detail: [{loc, msg, type}] } — 422
 *
 * An earlier version read only `detail`, so every Vemirix error surfaced as
 * bare status text and the actual explanation — which the backend takes care
 * to write well — never reached the user.
 */
async function readError(res: Response): Promise<ApiError> {
  let message = res.statusText || `Request failed (${res.status})`;
  let code: string | null = null;
  try {
    const body = (await res.json()) as {
      error?: unknown;
      message?: unknown;
      detail?: unknown;
    };
    if (typeof body?.error === "string") code = body.error;
    if (typeof body?.message === "string" && body.message) {
      message = body.message;
    } else if (typeof body?.detail === "string" && body.detail) {
      message = body.detail;
    } else if (Array.isArray(body?.detail)) {
      const first = body.detail[0] as { msg?: string } | undefined;
      if (first?.msg) message = first.msg;
    }
  } catch {
    /* body was not JSON — keep the status text */
  }
  return new ApiError(res.status, message, code);
}

async function refreshTokens(): Promise<TokenPair | null> {
  const refresh_token = tokenStore.getRefresh();
  if (!refresh_token) return null;

  refreshInFlight ??= (async () => {
    try {
      const res = await fetch(`${API_V1}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token }),
      });
      if (!res.ok) return null;
      const pair = (await res.json()) as TokenPair;
      tokenStore.set(pair.access_token, pair.refresh_token);
      return pair;
    } catch {
      return null;
    } finally {
      // Allow a later 401 to try again.
      queueMicrotask(() => {
        refreshInFlight = null;
      });
    }
  })();

  return refreshInFlight;
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";

  if (!opts.anonymous) {
    const token = tokenStore.getAccess();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  return fetch(`${API_V1}${path}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
  });
}

/**
 * Send a request, refreshing the access token once on a 401 and replaying it.
 * Throws when the session cannot be renewed; returns any other response as is.
 */
async function sendAuthorized(path: string, opts: RequestOptions): Promise<Response> {
  const res = await send(path, opts);
  if (res.status !== 401 || opts.anonymous) return res;

  const refreshed = await refreshTokens();
  if (refreshed) return send(path, opts);

  tokenStore.clear();
  // Without this the shell kept rendering the user it loaded earlier, so
  // the app looked signed in while every request failed.
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  throw new ApiError(401, "Your session has expired. Please sign in again.");
}

export async function request<T>(
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  const res = await sendAuthorized(path, opts);

  if (!res.ok) throw await readError(res);

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return undefined as T;

  return (await res.json()) as T;
}

/**
 * Resolve a downloadable URL for the PDF report.
 *
 * The backend answers with either a 302 to a presigned S3/R2 URL or the PDF
 * bytes directly (`STORAGE_BACKEND=local`). Both are handled by fetching with
 * the bearer token and handing back an object URL the browser can open.
 */
export async function fetchReportUrl(scanId: string): Promise<string> {
  // Through the same refresh path as every other call: the access token
  // lives 30 minutes, and a report is often downloaded from a tab left open.
  const res = await sendAuthorized(`/scans/${scanId}/report`, {});
  if (!res.ok) throw await readError(res);

  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/**
 * Download a file the API renders (the activity export). Same refresh path as
 * every other call. Returns the bytes, the server's file name and any
 * `X-Vemirix-Truncated` flag.
 */
export async function fetchDownload(
  path: string,
): Promise<{ blob: Blob; filename: string | null; truncated: boolean }> {
  const res = await sendAuthorized(path, {});
  if (!res.ok) throw await readError(res);
  const disposition = res.headers.get("content-disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);
  return {
    blob: await res.blob(),
    filename: match ? match[1] : null,
    truncated: res.headers.get("x-vemirix-truncated") === "true",
  };
}
