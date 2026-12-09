import { describe, expect, it } from "vitest";
import type { Repo } from "./api/types";
import {
  buildSections,
  groupSection,
  matchesFilter,
  moveRepo,
  nudgeRepo,
  PINNED,
  REST,
  reposToCsv,
  sortRepos,
} from "./repo-layout";

function repo(id: string, extra: Partial<Repo> = {}): Repo {
  return {
    id,
    workspace_id: "ws",
    github_repo_id: 1,
    full_name: `acme/${id}`,
    owner: "acme",
    name: id,
    is_private: false,
    default_branch: "main",
    description: null,
    deployed_url: null,
    pinned: false,
    position: null,
    group: null,
    latest_scan: null,
    scanning: false,
    trend: [],
    scan_schedule: "off",
    ...extra,
  };
}

const scan = (risk: number, critical = 0, high = 0, at = "2026-12-01T00:00:00Z") => ({
  id: "s",
  risk_score: risk,
  score_version: 3,
  findings_count: critical + high,
  critical_count: critical,
  high_count: high,
  medium_count: 0,
  low_count: 0,
  branch: "main",
  created_at: at,
  finished_at: at,
});

const ids = (rs: Repo[]) => rs.map((r) => r.id);

describe("repo layout", () => {
  const repos = [
    repo("c", { position: 0, group: "Core" }),
    repo("a", { position: 2 }),
    repo("b", { position: 1, pinned: true, group: "Core" }),
    repo("d", { group: "Core", latest_scan: scan(90, 1) }),
    repo("e", { latest_scan: scan(20, 0, 0, "2026-12-05T00:00:00Z") }),
  ];

  it("keeps the workspace order: pinned, dragged order, then name", () => {
    expect(ids(sortRepos(repos, "custom"))).toEqual(["b", "c", "a", "d", "e"]);
  });

  it("sorts by risk, findings, recency and name", () => {
    expect(ids(sortRepos(repos, "risk")).slice(0, 2)).toEqual(["d", "e"]);
    expect(ids(sortRepos(repos, "findings"))[0]).toBe("d");
    expect(ids(sortRepos(repos, "scanned")).slice(0, 2)).toEqual(["e", "d"]);
    expect(ids(sortRepos(repos, "name"))).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("sections: pinned once, groups, then the rest", () => {
    const s = buildSections(repos, { sort: "custom", grouped: true });
    expect(s.map((x) => x.id)).toEqual([PINNED, groupSection("Core"), REST]);
    expect(ids(s[0].repos)).toEqual(["b"]);
    expect(ids(s[1].repos)).toEqual(["c", "d"]);
    expect(ids(s[2].repos)).toEqual(["a", "e"]);
    const flat = buildSections(repos, { sort: "custom", grouped: false });
    expect(flat.map((x) => x.id)).toEqual([PINNED, REST]);
  });

  it("filters by text, group and state", () => {
    expect(repos.filter((r) => matchesFilter(r, "all", "core")).length).toBe(3);
    expect(ids(repos.filter((r) => matchesFilter(r, "attention", "")))).toEqual(["d"]);
    expect(ids(repos.filter((r) => matchesFilter(r, "never", "")))).toEqual(["c", "a", "b"]);
  });

  it("dropping into a group files it there; into Pinned pins it", () => {
    const s = buildSections(repos, { sort: "custom", grouped: true });
    const intoCore = moveRepo(s, "a", groupSection("Core"), "d", true)!;
    expect(intoCore.patch).toEqual({ group: "Core" });
    expect(intoCore.order).toEqual(["b", "c", "a", "d", "e"]);

    const pin = moveRepo(s, "e", PINNED, null, true)!;
    expect(pin.patch).toEqual({ pinned: true });
    expect(pin.order[1]).toBe("e");

    const unpinToRest = moveRepo(s, "b", REST, null, true)!;
    expect(unpinToRest.patch).toEqual({ pinned: false, group: null });

    expect(moveRepo(s, "c", groupSection("Core"), "d", true)).toBeNull();
  });

  it("nudges within a section only", () => {
    const s = buildSections(repos, { sort: "custom", grouped: true });
    expect(nudgeRepo(s, "d", -1)).toEqual(["b", "d", "c", "a", "e"]);
    expect(nudgeRepo(s, "c", -1)).toBeNull();
  });

  it("exports the list as CSV", () => {
    const csv = reposToCsv(repos);
    const lines = csv.trim().split("\r\n");
    expect(lines[0].startsWith("repository,group,pinned")).toBe(true);
    expect(lines).toHaveLength(repos.length + 1);
    expect(lines.find((l) => l.startsWith("acme/d,"))).toContain(",90,1,0,0,0,");
  });
});
