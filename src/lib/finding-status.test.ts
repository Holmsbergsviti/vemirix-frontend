import { describe, expect, it } from "vitest";
import type { Finding } from "./api/types";
import { initials, matchesWorkflow, statusOf } from "./finding-status";

const f = (extra: Partial<Finding> = {}) => ({ id: "f", ...extra }) as Finding;

describe("finding status", () => {
  it("reads a missing status as open", () => {
    expect(statusOf(f())).toBe("open");
    expect(statusOf(f({ status: "fixed" }))).toBe("fixed");
  });

  it("filters by owner and status", () => {
    const mine = f({ assignee: { id: "u1", name: "Me" }, status: "in_progress" });
    const none = f();
    expect(matchesWorkflow(mine, "mine", "u1")).toBe(true);
    expect(matchesWorkflow(mine, "mine", "u2")).toBe(false);
    expect(matchesWorkflow(none, "mine", null)).toBe(false);
    expect(matchesWorkflow(none, "unassigned", "u1")).toBe(true);
    expect(matchesWorkflow(mine, "in_progress", null)).toBe(true);
    expect(matchesWorkflow(none, "open", null)).toBe(true);
    expect(matchesWorkflow(none, "all", null)).toBe(true);
  });

  it("makes initials", () => {
    expect(initials("Maya Osei")).toBe("MO");
    expect(initials("you@example.com")).toBe("YO");
    expect(initials("Ana")).toBe("AN");
    expect(initials("")).toBe("?");
  });
});
