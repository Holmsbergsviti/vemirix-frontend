/**
 * Whether the dashboard serves fixtures instead of calling the API.
 *
 * Two ways in:
 *   · the build flag `NEXT_PUBLIC_DEMO_MODE` (on by default for local dev), and
 *   · the public /demo page, which turns it on for one browser tab so anyone
 *     can click through the real dashboard on the production site with no
 *     account and no backend.
 *
 * The per-tab switch lives in sessionStorage, so closing the tab ends it and it
 * never leaks into another tab where the same person is signed in for real.
 * Demo mode never reads or writes the real tokens in localStorage.
 */
import { useSyncExternalStore } from "react";
import { DEMO_MODE } from "./api/config";

const DEMO_KEY = "vemirix.demo";
const DEMO_EVENT = "vemirix:demo-changed";

function tabDemo(): boolean {
  if (typeof window === "undefined") return false;
  // The /demo page shows live components fed from the same fixtures.
  if (window.location.pathname.startsWith("/demo")) return true;
  try {
    return window.sessionStorage.getItem(DEMO_KEY) === "1";
  } catch {
    return false;
  }
}

/** True when API calls must be served from fixtures. Call at request time. */
export function isDemo(): boolean {
  return DEMO_MODE || tabDemo();
}

/** True when the demo was opened from /demo, so it can be left again. */
export function isTabDemo(): boolean {
  return !DEMO_MODE && tabDemo();
}

/** Turn the demo on for this tab. */
export function enterDemo(): void {
  try {
    window.sessionStorage.setItem(DEMO_KEY, "1");
  } catch {
    /* storage blocked: the demo still works until the next full reload */
  }
  window.dispatchEvent(new Event(DEMO_EVENT));
}

/** Turn the demo off for this tab. */
export function exitDemo(): void {
  try {
    window.sessionStorage.removeItem(DEMO_KEY);
  } catch {
    /* nothing to clear */
  }
  window.dispatchEvent(new Event(DEMO_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(DEMO_EVENT, onChange);
  return () => window.removeEventListener(DEMO_EVENT, onChange);
}

/**
 * `isDemo()` for rendering. The server always renders the build flag, and the
 * tab switch is read after hydration, so there is no hydration mismatch.
 */
export function useDemo(): boolean {
  return useSyncExternalStore(subscribe, isDemo, () => DEMO_MODE);
}

/** `isTabDemo()` for rendering. */
export function useTabDemo(): boolean {
  return useSyncExternalStore(subscribe, isTabDemo, () => false);
}
