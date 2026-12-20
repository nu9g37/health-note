import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getTrendsRangeBounds } from "@/lib/bp/trends-query";
import {
  computeBpDelta,
  computeBpSummary,
  computeBpTrendsStats,
  computeTimeOfDayStats,
  groupBpLogsByDay,
  splitTrendsLogsByPeriod,
} from "@/lib/bp/trends-stats";
import type { BpTrendLog } from "@/types";

function makeLog(
  id: string,
  systolic: number,
  diastolic: number,
  pulse: number | null,
  measured_at: string,
): BpTrendLog {
  return { id, systolic, diastolic, pulse, measured_at };
}

describe("splitTrendsLogsByPeriod", () => {
  const nowMs = Date.parse("2026-12-20T12:00:00.000Z");
  const bounds7d = getTrendsRangeBounds("7d", nowMs);

  it("splits logs accurately across current and previous windows", () => {
    const logs = [
      makeLog("old", 130, 85, 70, "2026-12-06T11:59:59.000Z"),
      makeLog("prev-start", 128, 82, 72, "2026-12-06T12:00:00.000Z"),
      makeLog("prev-end", 126, 80, 74, "2026-12-13T11:59:59.000Z"),
      makeLog("curr-start", 118, 76, 68, "2026-12-13T12:00:00.000Z"),
      makeLog("curr-latest", 115, 72, 65, "2026-12-20T10:00:00.000Z"),
    ];

    const result = splitTrendsLogsByPeriod(logs, bounds7d, false);
    assert.deepEqual(
      result.previousLogs.map((l) => l.id),
      ["prev-start", "prev-end"],
    );
    assert.deepEqual(
      result.currentLogs.map((l) => l.id),
      ["curr-start", "curr-latest"],
    );
    assert.equal(result.isCurrentTruncated, false);
    assert.equal(result.isPreviousTruncated, false);
  });

  it("clears previousLogs when a windowed query is truncated", () => {
    const logs = [
      makeLog("prev", 128, 82, 72, "2026-12-10T00:00:00.000Z"),
      makeLog("curr", 118, 76, 68, "2026-12-19T00:00:00.000Z"),
    ];

    const partialPrev = splitTrendsLogsByPeriod(logs, bounds7d, true);
    assert.equal(partialPrev.isCurrentTruncated, false);
    assert.equal(partialPrev.isPreviousTruncated, true);
    assert.deepEqual(partialPrev.previousLogs, []);
    assert.deepEqual(
      partialPrev.currentLogs.map((l) => l.id),
      ["curr"],
    );

    const truncatedCurrent = splitTrendsLogsByPeriod(
      [makeLog("curr", 118, 76, 68, "2026-12-19T00:00:00.000Z")],
      bounds7d,
      true,
    );
    assert.equal(truncatedCurrent.isCurrentTruncated, true);
    assert.equal(truncatedCurrent.isPreviousTruncated, true);
    assert.deepEqual(truncatedCurrent.previousLogs, []);
  });

  it("keeps all logs as current for all range", () => {
    const logs = [makeLog("1", 120, 80, 70, "2025-01-01T00:00:00.000Z")];
    const result = splitTrendsLogsByPeriod(
      logs,
      getTrendsRangeBounds("all", nowMs),
      true,
    );
    assert.equal(result.currentLogs.length, 1);
    assert.equal(result.previousLogs.length, 0);
    assert.equal(result.isCurrentTruncated, true);
    assert.equal(result.isPreviousTruncated, false);
  });
});

describe("computeBpSummary and computeBpDelta", () => {
  it("returns empty nulls and zeroed status counts for empty input", () => {
    assert.deepEqual(computeBpSummary([]), {
      count: 0,
      avgSystolic: null,
      avgDiastolic: null,
      avgPulse: null,
      pulseCount: 0,
      minSystolic: null,
      maxSystolic: null,
      minDiastolic: null,
      maxDiastolic: null,
      minPulse: null,
      maxPulse: null,
      statusCounts: {
        low: 0,
        normal: 0,
        elevated: 0,
        high: 0,
        crisis: 0,
      },
      avgStatus: null,
    });
  });

  it("computes rounded averages, min/max, null-safe pulse, and all 5 statuses", () => {
    const logs = [
      makeLog("1", 85, 55, null, "2026-12-18T00:00:00.000Z"), // low
      makeLog("2", 112, 74, 68, "2026-12-18T06:00:00.000Z"), // normal
      makeLog("3", 125, 82, 73, "2026-12-19T00:00:00.000Z"), // elevated
      makeLog("4", 145, 92, null, "2026-12-19T12:00:00.000Z"), // high
      makeLog("5", 182, 110, 90, "2026-12-20T00:00:00.000Z"), // crisis
    ];

    const summary = computeBpSummary(logs);
    assert.equal(summary.count, 5);
    assert.equal(summary.avgSystolic, 130); // (85+112+125+145+182)/5 = 129.8 -> 130
    assert.equal(summary.avgDiastolic, 83); // (55+74+82+92+110)/5 = 82.6 -> 83
    assert.equal(summary.avgPulse, 77); // (68+73+90)/3 = 77
    assert.equal(summary.pulseCount, 3);
    assert.equal(summary.minSystolic, 85);
    assert.equal(summary.maxSystolic, 182);
    assert.equal(summary.minDiastolic, 55);
    assert.equal(summary.maxDiastolic, 110);
    assert.equal(summary.minPulse, 68);
    assert.equal(summary.maxPulse, 90);
    assert.equal(summary.avgStatus, "elevated");
    assert.deepEqual(summary.statusCounts, {
      low: 1,
      normal: 1,
      elevated: 1,
      high: 1,
      crisis: 1,
    });
  });

  it("handles readings with no pulse values", () => {
    const summary = computeBpSummary([
      makeLog("1", 118, 76, null, "2026-12-20T00:00:00.000Z"),
    ]);
    assert.equal(summary.avgPulse, null);
    assert.equal(summary.minPulse, null);
    assert.equal(summary.maxPulse, null);
    assert.equal(summary.pulseCount, 0);
  });

  it("computes delta from rounded displayed averages and returns null when a period is empty", () => {
    const current = computeBpSummary([
      makeLog("1", 118, 76, 68, "2026-12-19T00:00:00.000Z"),
      makeLog("2", 121, 79, 72, "2026-12-20T00:00:00.000Z"),
    ]); // avg 120/78, pulse 70
    const previous = computeBpSummary([
      makeLog("3", 125, 81, null, "2026-12-10T00:00:00.000Z"),
      makeLog("4", 128, 84, null, "2026-12-11T00:00:00.000Z"),
    ]); // avg 127/83, pulse null

    assert.deepEqual(computeBpDelta(current, previous), {
      systolic: -7,
      diastolic: -5,
      pulse: null,
      previousCount: 2,
    });
    assert.equal(computeBpDelta(current, computeBpSummary([])), null);
    assert.equal(computeBpDelta(computeBpSummary([]), previous), null);
  });
});

describe("groupBpLogsByDay", () => {
  it("groups readings by local date using JS getTimezoneOffset minutes (e.g. -420 for UTC+7)", () => {
    const logs = [
      // 2026-12-19 00:30 +07:00
      makeLog("b", 120, 80, 70, "2026-12-18T17:30:00.000Z"),
      // 2026-12-19 09:00 +07:00
      makeLog("c", 130, 86, null, "2026-12-19T02:00:00.000Z"),
      // 2026-12-18 23:30 +07:00
      makeLog("a", 110, 70, 62, "2026-12-18T16:30:00.000Z"),
      // invalid timestamp should be skipped
      makeLog("bad", 100, 60, 60, "not-a-date"),
    ];

    const daily = groupBpLogsByDay(logs, -420);
    assert.equal(daily.length, 2);
    assert.deepEqual(daily[0], {
      dateKey: "2026-12-18",
      timestampMs: Date.parse("2026-12-17T17:00:00.000Z"),
      measured_at: "2026-12-17T17:00:00.000Z",
      count: 1,
      systolic: 110,
      diastolic: 70,
      pulse: 62,
      pulseCount: 1,
      minSystolic: 110,
      maxSystolic: 110,
      minDiastolic: 70,
      maxDiastolic: 70,
      minPulse: 62,
      maxPulse: 62,
      status: "normal",
    });
    assert.deepEqual(daily[1], {
      dateKey: "2026-12-19",
      timestampMs: Date.parse("2026-12-18T17:00:00.000Z"),
      measured_at: "2026-12-18T17:00:00.000Z",
      count: 2,
      systolic: 125,
      diastolic: 83,
      pulse: 70,
      pulseCount: 1,
      minSystolic: 120,
      maxSystolic: 130,
      minDiastolic: 80,
      maxDiastolic: 86,
      minPulse: 70,
      maxPulse: 70,
      status: "elevated",
    });
  });
});

describe("computeTimeOfDayStats and computeBpTrendsStats", () => {
  it("partitions all 24 local hours into Morning (04:00-11:59) and Evening (12:00-03:59)", () => {
    const logs = [
      // 03:59 +07:00 -> evening
      makeLog("1", 116, 74, 62, "2026-12-18T20:59:00.000Z"),
      // 04:00 +07:00 -> morning
      makeLog("2", 132, 84, 70, "2026-12-18T21:00:00.000Z"),
      // 11:59 +07:00 -> morning
      makeLog("3", 128, 82, 72, "2026-12-19T04:59:00.000Z"),
      // 12:00 +07:00 -> evening
      makeLog("4", 120, 78, 66, "2026-12-19T05:00:00.000Z"),
    ];

    const timeOfDay = computeTimeOfDayStats(logs, -420);
    assert.equal(timeOfDay.morning.count, 2);
    assert.equal(timeOfDay.morning.avgSystolic, 130);
    assert.equal(timeOfDay.morning.avgDiastolic, 83);
    assert.equal(timeOfDay.evening.count, 2);
    assert.equal(timeOfDay.evening.avgSystolic, 118);
    assert.equal(timeOfDay.evening.avgDiastolic, 76);

    const combined = computeBpTrendsStats(logs, [], -420);
    assert.equal(combined.summary.count, 4);
    assert.equal(combined.delta, null);
    assert.equal(combined.daily.length, 1);
    assert.equal(
      combined.timeOfDay.morning.count + combined.timeOfDay.evening.count,
      combined.summary.count,
    );
  });
});
