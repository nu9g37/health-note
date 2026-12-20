export const TRENDS_RANGE_OPTIONS = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
  { value: "all", label: "All" },
] as const;

export const TRENDS_MODE_OPTIONS = [
  { value: "raw", label: "All" },
  { value: "daily", label: "Daily" },
] as const;

export type TrendsRange = (typeof TRENDS_RANGE_OPTIONS)[number]["value"];
export type TrendsMode = (typeof TRENDS_MODE_OPTIONS)[number]["value"];

export interface ParsedTrendsQuery {
  range: TrendsRange;
  mode: TrendsMode;
  tzOffsetMinutes?: number;
}

export interface TrendsRangeBounds {
  range: TrendsRange;
  currentStartMs: number | null;
  currentStartIso: string | null;
  previousStartMs: number | null;
  previousStartIso: string | null;
  fetchFromIso: string | null;
}

export const DEFAULT_TRENDS_RANGE: TrendsRange = "30d";

export const TRENDS_RANGE_DAYS: Record<Exclude<TrendsRange, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

type SearchParamSource =
  | { get(name: string): string | null }
  | Record<string, string | string[] | undefined>;

const VALID_RANGES = new Set<string>(
  TRENDS_RANGE_OPTIONS.map((option) => option.value),
);
const VALID_MODES = new Set<string>(
  TRENDS_MODE_OPTIONS.map((option) => option.value),
);
const MAX_TZ_OFFSET_MINUTES = 840;
const MS_PER_DAY = 86_400_000;

function readSearchParam(
  source: SearchParamSource,
  key: string,
): string | undefined {
  if (typeof (source as { get?: unknown }).get === "function") {
    return (source as { get(name: string): string | null }).get(key) ?? undefined;
  }
  const value = (source as Record<string, string | string[] | undefined>)[key];
  return Array.isArray(value) ? value[0] : value;
}

function parseTzOffsetParam(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) return undefined;
  const parsed = Number(trimmed);
  if (
    !Number.isSafeInteger(parsed) ||
    parsed < -MAX_TZ_OFFSET_MINUTES ||
    parsed > MAX_TZ_OFFSET_MINUTES
  ) {
    return undefined;
  }
  return parsed;
}

/** Returns the default chart aggregation mode for a given range (`daily` for longer ranges). */
export function getDefaultTrendsMode(range: TrendsRange): TrendsMode {
  return range === "90d" || range === "all" ? "daily" : "raw";
}

/** Parses and validates all `/trends` URL query parameters. */
export function parseTrendsSearchParams(
  source: SearchParamSource,
): ParsedTrendsQuery {
  const rawRange = readSearchParam(source, "range")?.trim();
  const rawMode = readSearchParam(source, "mode")?.trim();
  const tzOffsetMinutes = parseTzOffsetParam(readSearchParam(source, "tz"));

  const range: TrendsRange =
    rawRange && VALID_RANGES.has(rawRange)
      ? (rawRange as TrendsRange)
      : DEFAULT_TRENDS_RANGE;

  const mode: TrendsMode =
    rawMode && VALID_MODES.has(rawMode)
      ? (rawMode as TrendsMode)
      : getDefaultTrendsMode(range);

  return {
    range,
    mode,
    ...(tzOffsetMinutes !== undefined ? { tzOffsetMinutes } : {}),
  };
}

/**
 * Computes timezone-independent rolling UTC boundaries for the selected range
 * and its equal-length previous comparison window.
 */
export function getTrendsRangeBounds(
  range: TrendsRange,
  nowMs = Date.now(),
): TrendsRangeBounds {
  if (range === "all") {
    return {
      range,
      currentStartMs: null,
      currentStartIso: null,
      previousStartMs: null,
      previousStartIso: null,
      fetchFromIso: null,
    };
  }

  const windowMs = TRENDS_RANGE_DAYS[range] * MS_PER_DAY;
  const currentStartMs = nowMs - windowMs;
  const previousStartMs = nowMs - windowMs * 2;
  const currentStartIso = new Date(currentStartMs).toISOString();
  const previousStartIso = new Date(previousStartMs).toISOString();

  return {
    range,
    currentStartMs,
    currentStartIso,
    previousStartMs,
    previousStartIso,
    fetchFromIso: previousStartIso,
  };
}

/** Builds a sparse record of non-default query parameters for `/trends` links. */
export function buildTrendsQueryRecord({
  range,
  mode,
  tzOffsetMinutes,
}: ParsedTrendsQuery): Record<string, string> {
  const record: Record<string, string> = {};

  if (range !== DEFAULT_TRENDS_RANGE) {
    record.range = range;
  }
  if (mode !== getDefaultTrendsMode(range)) {
    record.mode = mode;
  }
  if (
    tzOffsetMinutes !== undefined &&
    tzOffsetMinutes !== 0 &&
    Number.isSafeInteger(tzOffsetMinutes) &&
    tzOffsetMinutes >= -MAX_TZ_OFFSET_MINUTES &&
    tzOffsetMinutes <= MAX_TZ_OFFSET_MINUTES
  ) {
    record.tz = String(tzOffsetMinutes);
  }

  return record;
}

/** Builds a `/trends` href containing only non-default query parameters. */
export function buildTrendsHref(options: ParsedTrendsQuery): string {
  const params = new URLSearchParams(buildTrendsQueryRecord(options));
  const queryString = params.toString();
  return queryString ? `/trends?${queryString}` : "/trends";
}
