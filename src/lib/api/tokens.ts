/**
 * Access/refresh token storage.
 *
 * Tokens live in localStorage because the backend issues a JWT pair
 * (`app/core/security.py`) rather than a cookie session. That is a deliberate
 * trade-off and it is worth naming: it means an XSS on this origin can read
 * the token. Mitigations that belong here as the product hardens:
 *   · short access-token lifetime (backend default: 30 min) — already the case
 *   · refresh-token rotation + a server-side revocation list (ROADMAP v1.x)
 *   · a strict CSP so injected script cannot run in the first place
 * Moving to httpOnly cookies would need a backend change (Set-Cookie + CSRF).
 */

const ACCESS_KEY = "vemirix.access_token";
const REFRESH_KEY = "vemirix.refresh_token";

const isBrowser = () => typeof window !== "undefined";

export const tokenStore = {
  getAccess(): string | null {
    if (!isBrowser()) return null;
    try {
      return window.localStorage.getItem(ACCESS_KEY);
    } catch {
      return null;
    }
  },

  getRefresh(): string | null {
    if (!isBrowser()) return null;
    try {
      return window.localStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  },

  set(access: string, refresh?: string): void {
    if (!isBrowser()) return;
    try {
      window.localStorage.setItem(ACCESS_KEY, access);
      if (refresh) window.localStorage.setItem(REFRESH_KEY, refresh);
    } catch {
      /* private mode or blocked storage — the session simply won't persist */
    }
  },

  clear(): void {
    if (!isBrowser()) return;
    try {
      window.localStorage.removeItem(ACCESS_KEY);
      window.localStorage.removeItem(REFRESH_KEY);
    } catch {
      /* nothing to do */
    }
  },
};
