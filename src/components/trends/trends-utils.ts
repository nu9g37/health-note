"use client";

import { useSyncExternalStore } from "react";
import { classifyBp, type BpStatus } from "@/lib/bp/classify";
import { formatMeasuredDate, formatMeasuredDateTime } from "@/lib/bp/measured-at";
import type { TrendsMode } from "@/lib/bp/trends-query";
import { groupBpLogsByDay } from "@/lib/bp/trends-stats";
import type { BpTrendLog } from "@/types";

export const MS_PER_HOUR = 3_600_000;
export const MS_PER_DAY = 86_400_000;

export interface TrendChartDatum {
  key: string;
  timestampMs: number;
  measured_at: string;
  systolic: number;
  diastolic: number;
  pulse: number | null;
  status: BpStatus;
  count: number;
  pulseCount: number;
  minSystolic?: number;
  maxSystolic?: number;
  minDiastolic?: number;
  maxDiastolic?: number;
  minPulse?: number | null;
  maxPulse?: number | null;
}

const emptySubscribe = () => () => {};

/** Returns `true` only after client hydration completes (avoids Recharts SSR size warnings). */
export function useIsMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

/**
 * Resolves the timezone offset in JS `getTimezoneOffset()` minutes without hydration mismatches.
 * Falls back to UTC on SSR when `urlTzOffset` is absent, then adopts the browser offset on client.
 */
export function useEffectiveTzOffset(urlTzOffset?: number): number {
  return useSyncExternalStore(
    emptySubscribe,
    () => urlTzOffset ?? new Date().getTimezoneOffset(),
    () => urlTzOffset ?? 0,
  );
}

/** Converts trend logs into chronological chart points for either raw readings or local daily averages. */
export function buildChartSeries(
  logs: readonly BpTrendLog[],
  mode: TrendsMode,
  tzOffsetMinutes: number,
): TrendChartDatum[] {
  if (mode === "daily") {
    return groupBpLogsByDay(logs, tzOffsetMinutes).map((day) => ({
      key: day.dateKey,
      timestampMs: day.timestampMs,
      measured_at: day.measured_at,
      systolic: day.systolic,
      diastolic: day.diastolic,
      pulse: day.pulse,
      status: day.status,
      count: day.count,
      pulseCount: day.pulseCount,
      minSystolic: day.minSystolic,
      maxSystolic: day.maxSystolic,
      minDiastolic: day.minDiastolic,
      maxDiastolic: day.maxDiastolic,
      minPulse: day.minPulse,
      maxPulse: day.maxPulse,
    }));
  }

  const points: TrendChartDatum[] = [];
  for (const log of logs) {
    const timestampMs = Date.parse(log.measured_at);
    if (!Number.isFinite(timestampMs)) continue;

    points.push({
      key: log.id,
      timestampMs,
      measured_at: log.measured_at,
      systolic: log.systolic,
      diastolic: log.diastolic,
      pulse: log.pulse,
      status: classifyBp(log.systolic, log.diastolic),
      count: 1,
      pulseCount: log.pulse !== null ? 1 : 0,
    });
  }

  return points.sort((a, b) => a.timestampMs - b.timestampMs);
}

/** Computes a padded numeric time-axis domain `[minMs, maxMs]` that stays centered for a single point. */
export function getTimeAxisDomain(
  points: readonly { timestampMs: number }[],
): { domain: [number, number]; spanDays: number } {
  if (points.length === 0) {
    const now = Date.now();
    return { domain: [now - MS_PER_DAY, now], spanDays: 1 };
  }

  const minMs = points[0].timestampMs;
  const maxMs = points[points.length - 1].timestampMs;
  if (minMs === maxMs) {
    return {
      domain: [minMs - 12 * MS_PER_HOUR, maxMs + 12 * MS_PER_HOUR],
      spanDays: 1,
    };
  }

  const spanMs = maxMs - minMs;
  return {
    domain: [minMs, maxMs],
    spanDays: spanMs / MS_PER_DAY,
  };
}

/** Formats X-axis epoch ticks compactly so labels stay legible on narrow mobile screens. */
export function formatAxisDateTick(
  timestampMs: number,
  spanDays: number,
  locale?: string,
): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "";

  if (spanDays > 365) {
    return date.toLocaleDateString(locale, {
      month: "short",
      year: "2-digit",
    });
  }

  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
  });
}

/** Formats tooltip heading based on whether points represent individual readings or daily averages. */
export function formatTooltipHeading(
  iso: string,
  mode: TrendsMode,
  locale?: string,
): string {
  return mode === "daily"
    ? formatMeasuredDate(iso, locale)
    : formatMeasuredDateTime(iso, locale);
}

/** Formats a signed numeric delta with neutral directional arrows. */
export function formatDelta(value: number): string {
  if (value > 0) return `\u2191${value}`;
  if (value < 0) return `\u2193${Math.abs(value)}`;
  return "0";
}
