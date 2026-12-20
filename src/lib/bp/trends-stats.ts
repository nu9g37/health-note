import {
  BP_STATUS_ORDER,
  classifyBp,
  type BpStatus,
} from "@/lib/bp/classify";
import type { TrendsRangeBounds } from "@/lib/bp/trends-query";
import type { BpTrendLog } from "@/types";

export const MORNING_START_HOUR = 4;
export const MORNING_END_HOUR_EXCLUSIVE = 12;

const MS_PER_MINUTE = 60_000;
const MAX_TZ_OFFSET_MINUTES = 840;

export interface BpPeriodSummary {
  count: number;
  avgSystolic: number | null;
  avgDiastolic: number | null;
  avgPulse: number | null;
  pulseCount: number;
  minSystolic: number | null;
  maxSystolic: number | null;
  minDiastolic: number | null;
  maxDiastolic: number | null;
  minPulse: number | null;
  maxPulse: number | null;
  statusCounts: Record<BpStatus, number>;
  avgStatus: BpStatus | null;
}

export interface BpPeriodDelta {
  systolic: number;
  diastolic: number;
  pulse: number | null;
  previousCount: number;
}

export interface BpDailyPoint {
  dateKey: string;
  timestampMs: number;
  measured_at: string;
  count: number;
  systolic: number;
  diastolic: number;
  pulse: number | null;
  pulseCount: number;
  minSystolic: number;
  maxSystolic: number;
  minDiastolic: number;
  maxDiastolic: number;
  minPulse: number | null;
  maxPulse: number | null;
  status: BpStatus;
}

export interface BpTimeOfDayStats {
  morning: BpPeriodSummary;
  evening: BpPeriodSummary;
}

export interface BpTrendsPeriodSplit {
  currentLogs: BpTrendLog[];
  previousLogs: BpTrendLog[];
  isCurrentTruncated: boolean;
  isPreviousTruncated: boolean;
}

export interface BpTrendsStats {
  summary: BpPeriodSummary;
  previousSummary: BpPeriodSummary;
  delta: BpPeriodDelta | null;
  daily: BpDailyPoint[];
  timeOfDay: BpTimeOfDayStats;
}

function createEmptyStatusCounts(): Record<BpStatus, number> {
  const counts = {} as Record<BpStatus, number>;
  for (const status of BP_STATUS_ORDER) {
    counts[status] = 0;
  }
  return counts;
}

function normalizeTzOffsetMinutes(tzOffsetMinutes = 0): number {
  if (
    !Number.isFinite(tzOffsetMinutes) ||
    tzOffsetMinutes < -MAX_TZ_OFFSET_MINUTES ||
    tzOffsetMinutes > MAX_TZ_OFFSET_MINUTES
  ) {
    return 0;
  }
  return Math.trunc(tzOffsetMinutes);
}

function getLocalDateParts(
  timestampMs: number,
  tzOffsetMinutes: number,
): { dateKey: string; year: number; month: number; day: number; hour: number } {
  // JS getTimezoneOffset() is (UTC - local) in minutes, so local = UTC - offset.
  const shifted = new Date(timestampMs - tzOffsetMinutes * MS_PER_MINUTE);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return {
    dateKey,
    year,
    month,
    day,
    hour: shifted.getUTCHours(),
  };
}

/**
 * Splits ascending-ordered BP trend logs into current and previous comparison windows.
 * Clears `previousLogs` when the window is truncated so deltas are never computed from partial history.
 */
export function splitTrendsLogsByPeriod(
  ascendingLogs: readonly BpTrendLog[],
  bounds: Pick<TrendsRangeBounds, "range" | "currentStartMs" | "previousStartMs">,
  isTruncated = false,
): BpTrendsPeriodSplit {
  if (bounds.range === "all" || bounds.currentStartMs === null) {
    return {
      currentLogs: [...ascendingLogs],
      previousLogs: [],
      isCurrentTruncated: isTruncated,
      isPreviousTruncated: false,
    };
  }

  const currentStartMs = bounds.currentStartMs;
  const previousStartMs = bounds.previousStartMs;
  const currentLogs: BpTrendLog[] = [];
  const previousLogs: BpTrendLog[] = [];
  let oldestKeptMs: number | null = null;

  for (const log of ascendingLogs) {
    const measuredMs = Date.parse(log.measured_at);
    if (!Number.isFinite(measuredMs)) continue;

    if (oldestKeptMs === null || measuredMs < oldestKeptMs) {
      oldestKeptMs = measuredMs;
    }

    if (measuredMs >= currentStartMs) {
      currentLogs.push(log);
    } else if (previousStartMs === null || measuredMs >= previousStartMs) {
      previousLogs.push(log);
    }
  }

  const isCurrentTruncated =
    isTruncated && (oldestKeptMs === null || oldestKeptMs >= currentStartMs);
  const isPreviousTruncated = isTruncated;

  return {
    currentLogs,
    previousLogs: isPreviousTruncated ? [] : previousLogs,
    isCurrentTruncated,
    isPreviousTruncated,
  };
}

/** Computes aggregate BP/pulse averages, ranges, and status distribution for a list of readings. */
export function computeBpSummary(
  logs: readonly BpTrendLog[],
): BpPeriodSummary {
  const statusCounts = createEmptyStatusCounts();

  if (logs.length === 0) {
    return {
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
      statusCounts,
      avgStatus: null,
    };
  }

  let sumSystolic = 0;
  let sumDiastolic = 0;
  let minSystolic = Infinity;
  let maxSystolic = -Infinity;
  let minDiastolic = Infinity;
  let maxDiastolic = -Infinity;

  let pulseCount = 0;
  let sumPulse = 0;
  let minPulse = Infinity;
  let maxPulse = -Infinity;

  for (const log of logs) {
    sumSystolic += log.systolic;
    sumDiastolic += log.diastolic;
    if (log.systolic < minSystolic) minSystolic = log.systolic;
    if (log.systolic > maxSystolic) maxSystolic = log.systolic;
    if (log.diastolic < minDiastolic) minDiastolic = log.diastolic;
    if (log.diastolic > maxDiastolic) maxDiastolic = log.diastolic;

    if (log.pulse !== null) {
      pulseCount += 1;
      sumPulse += log.pulse;
      if (log.pulse < minPulse) minPulse = log.pulse;
      if (log.pulse > maxPulse) maxPulse = log.pulse;
    }

    statusCounts[classifyBp(log.systolic, log.diastolic)] += 1;
  }

  const count = logs.length;
  const avgSystolic = Math.round(sumSystolic / count);
  const avgDiastolic = Math.round(sumDiastolic / count);

  return {
    count,
    avgSystolic,
    avgDiastolic,
    avgPulse: pulseCount > 0 ? Math.round(sumPulse / pulseCount) : null,
    pulseCount,
    minSystolic,
    maxSystolic,
    minDiastolic,
    maxDiastolic,
    minPulse: pulseCount > 0 ? minPulse : null,
    maxPulse: pulseCount > 0 ? maxPulse : null,
    statusCounts,
    avgStatus: classifyBp(avgSystolic, avgDiastolic),
  };
}

/**
 * Computes average differences (`current - previous`) from rounded display averages
 * so deltas always match the values shown in summary cards.
 */
export function computeBpDelta(
  current: BpPeriodSummary,
  previous: BpPeriodSummary,
): BpPeriodDelta | null {
  if (
    current.count === 0 ||
    previous.count === 0 ||
    current.avgSystolic === null ||
    current.avgDiastolic === null ||
    previous.avgSystolic === null ||
    previous.avgDiastolic === null
  ) {
    return null;
  }

  return {
    systolic: current.avgSystolic - previous.avgSystolic,
    diastolic: current.avgDiastolic - previous.avgDiastolic,
    pulse:
      current.avgPulse !== null && previous.avgPulse !== null
        ? current.avgPulse - previous.avgPulse
        : null,
    previousCount: previous.count,
  };
}

/** Groups readings into chronological local-date daily averages with min/max bounds. */
export function groupBpLogsByDay(
  logs: readonly BpTrendLog[],
  tzOffsetMinutes = 0,
): BpDailyPoint[] {
  const safeOffset = normalizeTzOffsetMinutes(tzOffsetMinutes);

  interface DayAccumulator {
    dateKey: string;
    year: number;
    month: number;
    day: number;
    count: number;
    sumSystolic: number;
    sumDiastolic: number;
    minSystolic: number;
    maxSystolic: number;
    minDiastolic: number;
    maxDiastolic: number;
    pulseCount: number;
    sumPulse: number;
    minPulse: number;
    maxPulse: number;
  }

  const buckets = new Map<string, DayAccumulator>();

  for (const log of logs) {
    const measuredMs = Date.parse(log.measured_at);
    if (!Number.isFinite(measuredMs)) continue;

    const { dateKey, year, month, day } = getLocalDateParts(
      measuredMs,
      safeOffset,
    );

    let bucket = buckets.get(dateKey);
    if (!bucket) {
      bucket = {
        dateKey,
        year,
        month,
        day,
        count: 0,
        sumSystolic: 0,
        sumDiastolic: 0,
        minSystolic: log.systolic,
        maxSystolic: log.systolic,
        minDiastolic: log.diastolic,
        maxDiastolic: log.diastolic,
        pulseCount: 0,
        sumPulse: 0,
        minPulse: Infinity,
        maxPulse: -Infinity,
      };
      buckets.set(dateKey, bucket);
    }

    bucket.count += 1;
    bucket.sumSystolic += log.systolic;
    bucket.sumDiastolic += log.diastolic;
    if (log.systolic < bucket.minSystolic) bucket.minSystolic = log.systolic;
    if (log.systolic > bucket.maxSystolic) bucket.maxSystolic = log.systolic;
    if (log.diastolic < bucket.minDiastolic) bucket.minDiastolic = log.diastolic;
    if (log.diastolic > bucket.maxDiastolic) bucket.maxDiastolic = log.diastolic;

    if (log.pulse !== null) {
      bucket.pulseCount += 1;
      bucket.sumPulse += log.pulse;
      if (log.pulse < bucket.minPulse) bucket.minPulse = log.pulse;
      if (log.pulse > bucket.maxPulse) bucket.maxPulse = log.pulse;
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map((bucket) => {
      const avgSystolic = Math.round(bucket.sumSystolic / bucket.count);
      const avgDiastolic = Math.round(bucket.sumDiastolic / bucket.count);
      const localMidnightUtcMs =
        Date.UTC(bucket.year, bucket.month - 1, bucket.day, 0, 0, 0, 0) +
        safeOffset * MS_PER_MINUTE;

      return {
        dateKey: bucket.dateKey,
        timestampMs: localMidnightUtcMs,
        measured_at: new Date(localMidnightUtcMs).toISOString(),
        count: bucket.count,
        systolic: avgSystolic,
        diastolic: avgDiastolic,
        pulse:
          bucket.pulseCount > 0
            ? Math.round(bucket.sumPulse / bucket.pulseCount)
            : null,
        pulseCount: bucket.pulseCount,
        minSystolic: bucket.minSystolic,
        maxSystolic: bucket.maxSystolic,
        minDiastolic: bucket.minDiastolic,
        maxDiastolic: bucket.maxDiastolic,
        minPulse: bucket.pulseCount > 0 ? bucket.minPulse : null,
        maxPulse: bucket.pulseCount > 0 ? bucket.maxPulse : null,
        status: classifyBp(avgSystolic, avgDiastolic),
      };
    });
}

/**
 * Splits readings into Morning (`04:00–11:59` local) and Evening/Other (`12:00–03:59` local)
 * so every reading belongs to exactly one bucket.
 */
export function computeTimeOfDayStats(
  logs: readonly BpTrendLog[],
  tzOffsetMinutes = 0,
): BpTimeOfDayStats {
  const safeOffset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  const morningLogs: BpTrendLog[] = [];
  const eveningLogs: BpTrendLog[] = [];

  for (const log of logs) {
    const measuredMs = Date.parse(log.measured_at);
    if (!Number.isFinite(measuredMs)) continue;

    const { hour } = getLocalDateParts(measuredMs, safeOffset);
    if (hour >= MORNING_START_HOUR && hour < MORNING_END_HOUR_EXCLUSIVE) {
      morningLogs.push(log);
    } else {
      eveningLogs.push(log);
    }
  }

  return {
    morning: computeBpSummary(morningLogs),
    evening: computeBpSummary(eveningLogs),
  };
}

/** Computes all `/trends` summary metrics, period delta, daily series, and morning/evening breakdown. */
export function computeBpTrendsStats(
  currentLogs: readonly BpTrendLog[],
  previousLogs: readonly BpTrendLog[],
  tzOffsetMinutes = 0,
): BpTrendsStats {
  const summary = computeBpSummary(currentLogs);
  const previousSummary = computeBpSummary(previousLogs);

  return {
    summary,
    previousSummary,
    delta: computeBpDelta(summary, previousSummary),
    daily: groupBpLogsByDay(currentLogs, tzOffsetMinutes),
    timeOfDay: computeTimeOfDayStats(currentLogs, tzOffsetMinutes),
  };
}
