import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "./endpoints";

const OAUTH_STATE_KEY = "vemirix.oauth_state";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(
        JSON.stringify({
          user: { id: "u", email: null, display_name: null, avatar_url: null },
          tokens: { access_token: "a", refresh_token: "r", token_type: "bearer" },
          is_new: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("GitHub callback", () => {
  it("completes a sign-in this tab started", async () => {
    sessionStorage.setItem(OAUTH_STATE_KEY, "s1");
    await auth.exchangeGithubCode("code", "s1");
    expect(localStorage.getItem("vemirix.access_token")).toBe("a");
    expect(sessionStorage.getItem(OAUTH_STATE_KEY)).toBeNull();
  });

  it("refuses a mismatched state", async () => {
    sessionStorage.setItem(OAUTH_STATE_KEY, "s1");
    await expect(auth.exchangeGithubCode("code", "s2")).rejects.toMatchObject({ status: 400 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses a callback this tab never started (login CSRF)", async () => {
    await expect(auth.exchangeGithubCode("attacker-code", "attacker-state")).rejects.toMatchObject({
      status: 400,
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});
