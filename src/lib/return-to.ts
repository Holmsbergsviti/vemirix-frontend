/**
 * Where to go after signing in.
 *
 * Opening an invitation link while signed out goes through the login page;
 * this brings the person back to the link afterwards instead of dropping them
 * on the dashboard. Only paths inside the app are accepted, so the stored
 * value can never send anyone to another site.
 */
const KEY = "vemirix.return_to";

function isSafe(path: string): boolean {
  return path.startsWith("/app/") && !path.startsWith("//") && !path.includes("\\");
}

export function rememberReturnTo(path: string): void {
  if (!isSafe(path)) return;
  try {
    window.sessionStorage.setItem(KEY, path);
  } catch {
    /* storage unavailable: the person lands on the dashboard instead */
  }
}

/** The remembered path, once, or the dashboard. */
export function takeReturnTo(): string {
  try {
    const path = window.sessionStorage.getItem(KEY);
    window.sessionStorage.removeItem(KEY);
    if (path && isSafe(path)) return path;
  } catch {
    /* fall through */
  }
  return "/app";
}
