import { describe, expect, it } from "vitest";
import { describeResult, formatAgo, formatDuration, latestByRepository, parseTime, withChanges } from "./scans";

const scan = (id, repo, started, status, found) =>
  ({ id, repository_id: repo, started_at: started, status, secrets_found: found });

describe("scan helpers", () => {
  it("reads times without a timezone as UTC", () => {
    expect(parseTime("2026-01-02T03:04:05").toISOString()).toBe("2026-01-02T03:04:05.000Z");
    expect(parseTime("2026-01-02T03:04:05+07:00").toISOString()).toBe("2026-01-01T20:04:05.000Z");
    expect(parseTime(null)).toBeNull();
  });

  it("describes how long ago something happened", () => {
    const now = Date.parse("2026-01-02T12:00:00Z");
    expect(formatAgo("2026-01-02T11:59:50", now)).toBe("just now");
    expect(formatAgo("2026-01-02T11:00:00", now)).toBe("1 hour ago");
    expect(formatAgo("2025-12-31T12:00:00", now)).toBe("2 days ago");
  });

  it("formats durations", () => {
    expect(formatDuration(72.4)).toBe("1 min 12 s");
    expect(formatDuration(null)).toBeNull();
  });

  it("keeps the last good result when the newest scan failed", () => {
    const latest = latestByRepository([
      scan("old", "r1", "2026-01-01T00:00:00", "completed", 4),
      scan("new", "r1", "2026-01-02T00:00:00", "failed", 0),
    ]);
    expect(latest.r1.any.id).toBe("new");
    expect(latest.r1.result.id).toBe("old");
  });

  it("never treats an incomplete scan as clean", () => {
    const pick = (...scans) => latestByRepository(scans).r1.result?.id;
    const full = scan("full", "r1", "2026-01-01T00:00:00", "completed", 4);
    expect(pick(scan("part", "r1", "2026-01-02T00:00:00", "incomplete", 0))).toBeUndefined();
    expect(pick(full, scan("part", "r1", "2026-01-02T00:00:00", "incomplete", 0))).toBe("full");
    expect(pick(full, scan("part", "r1", "2026-01-02T00:00:00", "incomplete", 6))).toBe("part");
    expect(describeResult({ status: "incomplete", secrets_found: 0 })).toBe("not every file could be checked");
    expect(describeResult({ status: "completed", secrets_found: 0 })).toBe("no secrets found");
  });

  it("compares each scan with the completed one before it", () => {
    const rows = withChanges([
      scan("a", "r1", "2026-01-01T00:00:00", "completed", 4),
      scan("b", "r1", "2026-01-02T00:00:00", "failed", 0),
      scan("c", "r1", "2026-01-03T00:00:00", "completed", 1),
    ]);
    expect(rows.map((r) => [r.id, r.change])).toEqual([["c", -3], ["b", null], ["a", null]]);
  });
});
