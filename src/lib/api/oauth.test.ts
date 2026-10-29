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

describe("sign out everywhere", () => {
  it("clears local tokens once the API has revoked every session", async () => {
    localStorage.setItem("vemirix.access_token", "a");
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 204 }));
    await auth.logoutAll();
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://api.test/api/v1/auth/logout-all");
    expect(localStorage.getItem("vemirix.access_token")).toBeNull();
  });

  it("keeps this tab signed in when the API refused, so the failure is visible", async () => {
    localStorage.setItem("vemirix.access_token", "a");
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: "down" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(auth.logoutAll()).rejects.toMatchObject({ status: 503 });
    expect(localStorage.getItem("vemirix.access_token")).toBe("a");
  });
});
