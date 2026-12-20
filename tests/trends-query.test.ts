import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildTrendsHref,
  buildTrendsQueryRecord,
  DEFAULT_TRENDS_RANGE,
  getDefaultTrendsMode,
  getTrendsRangeBounds,
  parseTrendsSearchParams,
} from "@/lib/bp/trends-query";

describe("getDefaultTrendsMode", () => {
  it("uses raw readings for 7d/30d and daily averages for 90d/all", () => {
    assert.equal(getDefaultTrendsMode("7d"), "raw");
    assert.equal(getDefaultTrendsMode("30d"), "raw");
    assert.equal(getDefaultTrendsMode("90d"), "daily");
    assert.equal(getDefaultTrendsMode("all"), "daily");
  });
});

describe("parseTrendsSearchParams", () => {
  it("returns defaults for empty params", () => {
    assert.deepEqual(parseTrendsSearchParams({}), {
      range: DEFAULT_TRENDS_RANGE,
      mode: "raw",
    });
  });

  it("applies range-aware default mode when mode is omitted", () => {
    assert.deepEqual(parseTrendsSearchParams({ range: "90d" }), {
      range: "90d",
      mode: "daily",
    });
    assert.deepEqual(parseTrendsSearchParams({ range: "all", tz: "-420" }), {
      range: "all",
      mode: "daily",
      tzOffsetMinutes: -420,
    });
  });

  it("accepts URLSearchParams and preserves explicit mode overrides", () => {
    const params = new URLSearchParams({
      range: "90d",
      mode: "raw",
      tz: "-420",
    });
    assert.deepEqual(parseTrendsSearchParams(params), {
      range: "90d",
      mode: "raw",
      tzOffsetMinutes: -420,
    });
  });

  it("falls back cleanly on invalid range, mode, and tz values", () => {
    assert.deepEqual(
      parseTrendsSearchParams({
        range: "365d",
        mode: "weekly",
        tz: "999",
      }),
      {
        range: "30d",
        mode: "raw",
      },
    );
    assert.deepEqual(
      parseTrendsSearchParams({
        range: ["7d", "90d"],
        mode: ["daily", "raw"],
        tz: "abc",
      }),
      {
        range: "7d",
        mode: "daily",
      },
    );
  });
});

describe("getTrendsRangeBounds", () => {
  const fixedNowMs = Date.parse("2026-12-20T12:00:00.000Z");

  it("returns null bounds for all range", () => {
    assert.deepEqual(getTrendsRangeBounds("all", fixedNowMs), {
      range: "all",
      currentStartMs: null,
      currentStartIso: null,
      previousStartMs: null,
      previousStartIso: null,
      fetchFromIso: null,
    });
  });

  it("computes equal-length current and previous rolling windows", () => {
    const bounds = getTrendsRangeBounds("7d", fixedNowMs);
    assert.equal(bounds.currentStartIso, "2026-12-13T12:00:00.000Z");
    assert.equal(bounds.previousStartIso, "2026-12-06T12:00:00.000Z");
    assert.equal(bounds.fetchFromIso, "2026-12-06T12:00:00.000Z");
    assert.equal(
      fixedNowMs - (bounds.currentStartMs as number),
      (bounds.currentStartMs as number) - (bounds.previousStartMs as number),
    );
  });
});

describe("buildTrendsQueryRecord and buildTrendsHref", () => {
  it("omits default range, default mode for that range, and zero/missing tz", () => {
    assert.deepEqual(
      buildTrendsQueryRecord({ range: "30d", mode: "raw" }),
      {},
    );
    assert.equal(buildTrendsHref({ range: "30d", mode: "raw" }), "/trends");
    assert.equal(
      buildTrendsHref({ range: "30d", mode: "raw", tzOffsetMinutes: 0 }),
      "/trends",
    );
    assert.equal(
      buildTrendsHref({ range: "90d", mode: "daily" }),
      "/trends?range=90d",
    );
  });

  it("includes non-default mode and valid timezone offset", () => {
    assert.equal(
      buildTrendsHref({ range: "90d", mode: "raw", tzOffsetMinutes: -420 }),
      "/trends?range=90d&mode=raw&tz=-420",
    );
    assert.equal(
      buildTrendsHref({ range: "30d", mode: "daily" }),
      "/trends?mode=daily",
    );
    assert.deepEqual(
      buildTrendsQueryRecord({
        range: "7d",
        mode: "raw",
        tzOffsetMinutes: 999,
      }),
      { range: "7d" },
    );
  });
});
