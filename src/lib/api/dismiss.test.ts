import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { repos, scans } from "./endpoints";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ finding: {}, scan: {} }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe("dismissals", () => {
  it("posts the kind and a trimmed reason", async () => {
    await scans.dismiss("s1", "f1", "accepted_risk", "  behind the VPN  ");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/v1/scans/s1/findings/f1/dismiss");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ kind: "accepted_risk", reason: "behind the VPN" });
  });

  it("leaves out an empty reason", async () => {
    await scans.dismiss("s1", "f1", "false_positive", "   ");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ kind: "false_positive" });
  });

  it("restores with DELETE on the same path", async () => {
    await scans.undismiss("s1", "f1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/v1/scans/s1/findings/f1/dismiss");
    expect(init.method).toBe("DELETE");
  });

  it("removes a repository dismissal", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await repos.removeDismissal("w1", "r1", "d1");
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api.test/api/v1/workspaces/w1/repos/r1/dismissals/d1",
    );
  });
});
