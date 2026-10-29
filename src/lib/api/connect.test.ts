import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connect, safeRedirect } from "./agent-keys";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ redirect_to: "https://claude.ai/api/mcp/auth_callback?code=c&state=s" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe("connect an app", () => {
  it("previews the request", async () => {
    await connect.preview("req-token");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/v1/connect/preview");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ request: "req-token" });
  });

  it("sends the decision and returns where to go", async () => {
    const to = await connect.decide("req-token", { approve: true, workspace_id: "w1", scopes: ["read", "scan"] });
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/v1/connect/decision");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      request: "req-token", approve: true, workspace_id: "w1", scopes: ["read", "scan"],
    });
    expect(to).toContain("code=c");
  });

  it("follows app redirects but never script or data URLs", () => {
    expect(safeRedirect("https://claude.ai/api/mcp/auth_callback?code=x")).not.toBeNull();
    expect(safeRedirect("http://localhost:6274/oauth/callback?code=x")).not.toBeNull();
    expect(safeRedirect("cursor://anysphere.cursor-retrieval/oauth/callback?code=x")).not.toBeNull();
    expect(safeRedirect("javascript:alert(1)")).toBeNull();
    expect(safeRedirect("JavaScript:alert(1)")).toBeNull();
    expect(safeRedirect("data:text/html,hi")).toBeNull();
    expect(safeRedirect("not a url")).toBeNull();
  });
});
