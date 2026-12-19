import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildHistoryHref,
  buildHistoryQueryRecord,
  countActiveHistoryFilters,
  dateOnlyToUtcRangeBounds,
  DEFAULT_HISTORY_FILTERS,
  DEFAULT_HISTORY_SORT,
  hasActiveHistoryFilters,
  hasNonDefaultHistorySort,
  HISTORY_STATUS_OPTIONS,
  parseHistorySearchParams,
  parsePageParam,
} from "@/lib/bp/history-query";

describe("parsePageParam", () => {
  it("parses valid positive integers", () => {
    assert.equal(parsePageParam("1"), 1);
    assert.equal(parsePageParam(" 42 "), 42);
    assert.equal(parsePageParam(["3", "9"]), 3);
  });

  it("defaults invalid values to 1", () => {
    assert.equal(parsePageParam(undefined), 1);
    assert.equal(parsePageParam(""), 1);
    assert.equal(parsePageParam("0"), 1);
    assert.equal(parsePageParam("-2"), 1);
    assert.equal(parsePageParam("1.5"), 1);
    assert.equal(parsePageParam("abc"), 1);
  });

  it("clamps unsafe integers to MAX_SAFE_INTEGER", () => {
    assert.equal(
      parsePageParam("99999999999999999999999"),
      Number.MAX_SAFE_INTEGER,
    );
  });
});

describe("parseHistorySearchParams", () => {
  it("returns defaults for empty params", () => {
    assert.deepEqual(parseHistorySearchParams({}), {
      page: 1,
      filters: DEFAULT_HISTORY_FILTERS,
      sort: DEFAULT_HISTORY_SORT,
    });
  });

  it("supports all statuses including low and crisis", () => {
    const values = HISTORY_STATUS_OPTIONS.map((option) => option.value);
    assert.deepEqual(values, [
      "all",
      "low",
      "normal",
      "elevated",
      "high",
      "crisis",
    ]);
    assert.equal(
      parseHistorySearchParams({ status: "low" }).filters.status,
      "low",
    );
    assert.equal(
      parseHistorySearchParams({ status: "crisis" }).filters.status,
      "crisis",
    );
  });

  it("accepts URLSearchParams and normalizes reversed date ranges", () => {
    const params = new URLSearchParams({
      page: "2",
      status: "high",
      from: "2026-12-20",
      to: "2026-12-10",
      tz: "-420",
      image: "with",
      sort: "bp",
      dir: "asc",
    });

    assert.deepEqual(parseHistorySearchParams(params), {
      page: 2,
      filters: {
        status: "high",
        from: "2026-12-10",
        to: "2026-12-20",
        image: "with",
        tzOffsetMinutes: -420,
      },
      sort: {
        sort: "bp",
        dir: "asc",
      },
    });
  });

  it("rejects invalid calendar dates, out-of-range tz offsets, and unknown enums", () => {
    const parsed = parseHistorySearchParams({
      status: "unknown",
      image: "invalid",
      sort: "pulse-extra",
      dir: "sideways",
      from: "2026-02-30",
      to: "2026-12-10",
      tz: "999",
    });

    assert.deepEqual(parsed, {
      page: 1,
      filters: {
        status: "all",
        from: "",
        to: "2026-12-10",
        image: "all",
      },
      sort: DEFAULT_HISTORY_SORT,
    });
  });

  it("ignores tz when no date range is provided", () => {
    const parsed = parseHistorySearchParams({ tz: "-420" });
    assert.equal(parsed.filters.tzOffsetMinutes, undefined);
  });
});

describe("dateOnlyToUtcRangeBounds", () => {
  it("computes UTC bounds without offset", () => {
    assert.deepEqual(dateOnlyToUtcRangeBounds("2026-12-19"), {
      startIso: "2026-12-19T00:00:00.000Z",
      endExclusiveIso: "2026-12-20T00:00:00.000Z",
    });
  });

  it("applies JavaScript getTimezoneOffset minutes (e.g. -420 for UTC+7)", () => {
    assert.deepEqual(dateOnlyToUtcRangeBounds("2026-12-19", -420), {
      startIso: "2026-12-18T17:00:00.000Z",
      endExclusiveIso: "2026-12-19T17:00:00.000Z",
    });
  });
});

describe("filter/sort helpers and href builders", () => {
  it("detects and counts active filter groups", () => {
    assert.equal(hasActiveHistoryFilters(DEFAULT_HISTORY_FILTERS), false);
    assert.equal(countActiveHistoryFilters(DEFAULT_HISTORY_FILTERS), 0);

    const active = {
      status: "elevated" as const,
      from: "2026-12-01",
      to: "2026-12-19",
      image: "without" as const,
      tzOffsetMinutes: -420,
    };
    assert.equal(hasActiveHistoryFilters(active), true);
    assert.equal(countActiveHistoryFilters(active), 3);

    const dateOnly = { ...DEFAULT_HISTORY_FILTERS, from: "2026-12-01" };
    assert.equal(countActiveHistoryFilters(dateOnly), 1);
  });

  it("detects non-default sort", () => {
    assert.equal(hasNonDefaultHistorySort(DEFAULT_HISTORY_SORT), false);
    assert.equal(hasNonDefaultHistorySort({ sort: "bp", dir: "desc" }), true);
    assert.equal(hasNonDefaultHistorySort({ sort: "date", dir: "asc" }), true);
  });

  it("builds sparse query records and hrefs", () => {
    assert.deepEqual(
      buildHistoryQueryRecord({
        page: 1,
        filters: DEFAULT_HISTORY_FILTERS,
        sort: DEFAULT_HISTORY_SORT,
      }),
      {},
    );
    assert.equal(
      buildHistoryHref({
        page: 1,
        filters: DEFAULT_HISTORY_FILTERS,
        sort: DEFAULT_HISTORY_SORT,
      }),
      "/history",
    );

    const href = buildHistoryHref({
      page: 3,
      filters: {
        status: "high",
        from: "2026-12-01",
        to: "",
        image: "with",
        tzOffsetMinutes: -420,
      },
      sort: { sort: "pulse", dir: "asc" },
    });
    assert.equal(
      href,
      "/history?status=high&from=2026-12-01&tz=-420&image=with&sort=pulse&dir=asc&page=3",
    );
  });
});
