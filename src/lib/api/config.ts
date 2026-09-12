/** Runtime configuration, read from NEXT_PUBLIC_* at build time. */

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/+$/, "");

export const API_V1 = `${API_BASE_URL}/api/v1`;

/**
 * Demo mode serves the whole UI from an in-memory fixture set and never calls
 * the network. It exists so the frontend can be developed, reviewed and
 * deployed as a public demo before the API is reachable — and so a broken
 * backend never blocks design work.
 *
 * It defaults to ON, and must be switched off explicitly. The reasoning: a
 * fresh `npm run dev` with no `.env` should show a working product rather than
 * a login screen wired to nothing, and pointing at a real API is a deliberate
 * act you perform once. A banner states plainly whenever demo data is in use,
 * so the mode is never silent.
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");
