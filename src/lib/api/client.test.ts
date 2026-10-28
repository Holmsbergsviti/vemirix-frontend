import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchReportUrl, request, SESSION_EXPIRED_EVENT } from "./client";
import { tokenStore } from "./tokens";
import { ApiError } from "./types";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("request", () => {
  it("prefixes /api/v1 and sends the bearer token", async () => {
    tokenStore.set("acc", "ref");
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));

    await expect(request("/users/me")).resolves.toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/v1/users/me");
    expect(init.headers.Authorization).toBe("Bearer acc");
  });

  it("refreshes once on a 401 and replays the request", async () => {
    tokenStore.set("old", "ref");
    fetchMock
      .mockResolvedValueOnce(json(401, { detail: "expired" }))
      .mockResolvedValueOnce(json(200, { access_token: "new", refresh_token: "ref2" }))
      .mockResolvedValueOnce(json(200, { id: "u1" }));

    await expect(request("/users/me")).resolves.toEqual({ id: "u1" });
    expect(fetchMock.mock.calls[1][0]).toBe("https://api.test/api/v1/auth/refresh");
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe("Bearer new");
    expect(tokenStore.getRefresh()).toBe("ref2");
  });

  it("shares one refresh between parallel 401s", async () => {
    tokenStore.set("old", "ref");
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url.endsWith("/auth/refresh")) {
        return json(200, { access_token: "new", refresh_token: "ref" });
      }
      const auth = (init.headers as Record<string, string>).Authorization;
      return auth === "Bearer new" ? json(200, {}) : json(401, {});
    });

    await Promise.all([request("/a"), request("/b"), request("/c")]);
    const refreshes = fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/auth/refresh"));
    expect(refreshes).toHaveLength(1);
  });

  it("ends the session when the refresh is refused", async () => {
    tokenStore.set("old", "ref");
    const expired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(401, {}));

    await expect(request("/users/me")).rejects.toMatchObject({ status: 401 });
    expect(tokenStore.getAccess()).toBeNull();
    expect(expired).toHaveBeenCalledOnce();
    window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
  });

  it("does not refresh anonymous calls", async () => {
    fetchMock.mockResolvedValueOnce(json(401, { message: "Wrong password" }));
    await expect(request("/auth/login", { anonymous: true })).rejects.toMatchObject({
      status: 401,
      message: "Wrong password",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it.each([
    ["Vemirix error", { error: "github_reauth_required", message: "Reconnect GitHub" }, "Reconnect GitHub", "github_reauth_required"],
    ["FastAPI detail", { detail: "Not found" }, "Not found", null],
    ["validation error", { detail: [{ msg: "field required" }] }, "field required", null],
  ])("reads a %s body", async (_name, body, message, code) => {
    fetchMock.mockResolvedValueOnce(json(403, body));
    const err = await request("/x").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 403, message, code });
  });

  it("returns undefined for 204", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(request("/x", { method: "DELETE" })).resolves.toBeUndefined();
  });
});

describe("fetchReportUrl", () => {
  it("renews an expired token before downloading", async () => {
    tokenStore.set("old", "ref");
    URL.createObjectURL = vi.fn(() => "blob:report");
    fetchMock
      .mockResolvedValueOnce(json(401, {}))
      .mockResolvedValueOnce(json(200, { access_token: "new", refresh_token: "ref" }))
      .mockResolvedValueOnce(
        new Response("%PDF", { status: 200, headers: { "Content-Type": "application/pdf" } }),
      );

    await expect(fetchReportUrl("scan_1")).resolves.toBe("blob:report");
    expect(fetchMock.mock.calls[2][0]).toBe("https://api.test/api/v1/scans/scan_1/report");
  });
});
