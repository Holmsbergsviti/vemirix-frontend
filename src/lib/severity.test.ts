import { describe, expect, it } from "vitest";
import { confidenceBand, riskLabel } from "./severity";
import { duration, shortSha } from "./format";

describe("riskLabel mirrors app/ai/risk_score.py::_label", () => {
  it.each([
    [100, "Critical"], [80, "Critical"], [79, "High"], [60, "High"], [59, "Moderate"],
    [40, "Moderate"], [39, "Low"], [20, "Low"], [19, "Minimal"], [0, "Minimal"],
  ])("%i is %s", (score, label) => expect(riskLabel(score)).toBe(label));
});

describe("riskLabel caps the band at the worst severity", () => {
  it("six highs scoring 91 are High, not Critical", () => {
    expect(riskLabel(91, { critical_count: 0, high_count: 6, low_count: 1 })).toBe("High");
  });
  it("keeps Critical when a critical is open", () => {
    expect(riskLabel(91, { critical_count: 1, high_count: 6 })).toBe("Critical");
  });
  it("never raises a band", () => {
    expect(riskLabel(10, { critical_count: 1 })).toBe("Minimal");
  });
});

describe("confidenceBand", () => {
  it("maps the three API values to bands", () => {
    expect([0.95, 0.75, 0.55].map(confidenceBand)).toEqual(["High", "Medium", "Low"]);
  });
});

describe("format", () => {
  it("formats durations", () => {
    expect(duration("2026-10-01T00:00:00Z", "2026-10-01T00:00:42Z")).toBe("42s");
    expect(duration("2026-10-01T00:00:00Z", "2026-10-01T00:02:05Z")).toBe("2m 5s");
    expect(duration(null, "2026-10-01T00:00:00Z")).toBe("—");
    expect(duration("2026-10-01T00:01:00Z", "2026-10-01T00:00:00Z")).toBe("—");
  });

  it("shortens commit hashes like git", () => {
    expect(shortSha("8c41f0a9d2e")).toBe("8c41f0a");
    expect(shortSha(null)).toBeNull();
  });
});
