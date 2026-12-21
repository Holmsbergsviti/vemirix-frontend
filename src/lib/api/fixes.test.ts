import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scans } from "./endpoints";
import { demoFindings } from "./mock";
import type { FixAttempt } from "./types";
import { canFixWithAi, diffLineKind, latestFix } from "../fixes";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  sessionStorage.clear();
});

describe("fix requests", () => {
  it("posts to the finding", async () => {
    await scans.requestFix("s1", "f1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/api/v1/scans/s1/findings/f1/fix");
    expect(init.method).toBe("POST");
  });

  it("lists a scan's fixes", async () => {
    expect(await scans.fixes("s1")).toEqual([]);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/api/v1/scans/s1/fixes");
  });

  it("walks a demo fix to a pull request without the network", async () => {
    sessionStorage.setItem("vemirix.demo", "1");
    vi.useFakeTimers();
    const started = scans.requestFix("demo", "f_03");
    await vi.advanceTimersByTimeAsync(1000);
    expect((await started).status).toBe("queued");
    await vi.advanceTimersByTimeAsync(20_000);
    const listed = scans.fixes("demo");
    await vi.advanceTimersByTimeAsync(1000);
    expect((await listed)[0]).toMatchObject({ finding_id: "f_03", status: "succeeded" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("fix rules", () => {
  const sql = demoFindings.find((f) => f.id === "f_03")!;

  it("offers a fix only where a code edit is the answer", () => {
    expect(canFixWithAi({ ...sql, suppressed: false })).toBe(true);
    expect(canFixWithAi({ ...sql, suppressed: true })).toBe(false);
    expect(canFixWithAi({ ...sql, line_start: null })).toBe(false);
    expect(canFixWithAi({ ...sql, commit_sha: "abc" })).toBe(false);
    expect(canFixWithAi({ ...sql, category: "secrets" })).toBe(false);
    expect(canFixWithAi({ ...sql, category: "dependencies" })).toBe(false);
  });

  it("takes the newest attempt", () => {
    const list = [{ id: "new", finding_id: "a" }, { id: "old", finding_id: "a" }] as FixAttempt[];
    expect(latestFix(list, "a")?.id).toBe("new");
    expect(latestFix(list, "b")).toBeNull();
  });

  it("tells diff lines apart", () => {
    expect(["--- a/x", "+++ b/x", "@@ -1 +1 @@", "-a", "+b", " c"].map(diffLineKind)).toEqual([
      "file", "file", "hunk", "remove", "add", "context",
    ]);
  });
});
