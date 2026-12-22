import { describe, expect, it } from "vitest";
import { activityCsv, csvCell, demoActivity, pageActivity, sinceForPeriod } from "./activity";

describe("activity helpers", () => {
  it("keeps spreadsheet formulas as text", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("@sum")).toBe("'@sum");
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell(null)).toBe("");
  });

  it("writes the same columns as the API export", () => {
    const csv = activityCsv(demoActivity(0).slice(0, 1));
    const [header, row] = csv.trim().split("\r\n");
    expect(header).toBe(
      "time_utc,actor,actor_type,action,category,summary,target_type,target_id,target_name,details",
    );
    expect(row).toContain("Demo User signed in with GitHub");
  });

  it("pages newest first with a cursor and filters", () => {
    const all = demoActivity(Date.UTC(2026, 11, 22));
    const first = pageActivity(all, { limit: 5 });
    expect(first.events).toHaveLength(5);
    expect(first.events[0].action).toBe("auth.signed_in");
    const second = pageActivity(all, { limit: 5, before: first.next_cursor! });
    expect(second.events[0].at <= first.events[4].at).toBe(true);
    expect(new Set([...first.events, ...second.events].map((e) => e.id)).size).toBe(10);

    const repos = pageActivity(all, { category: "repo" });
    expect(repos.events.every((e) => e.category === "repo")).toBe(true);
    expect(repos.next_cursor).toBeNull();

    const recent = pageActivity(all, { since: sinceForPeriod("7", Date.UTC(2026, 11, 22)) });
    expect(recent.events.length).toBeLessThan(all.length);
    expect(sinceForPeriod("all")).toBeUndefined();
  });
});
