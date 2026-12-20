"use client";

import { useMemo } from "react";
import { BpStatusBadge } from "@/components/bp/bp-status-badge";
import {
  formatDelta,
  useEffectiveTzOffset,
} from "@/components/trends/trends-utils";
import {
  BP_STATUS_LABEL,
  BP_STATUS_ORDER,
  BP_STATUS_RANGE,
  type BpStatus,
} from "@/lib/bp/classify";
import type { TrendsRange } from "@/lib/bp/trends-query";
import {
  computeBpDelta,
  computeBpSummary,
  computeTimeOfDayStats,
  MORNING_END_HOUR_EXCLUSIVE,
  MORNING_START_HOUR,
  type BpPeriodSummary,
} from "@/lib/bp/trends-stats";
import type { BpTrendLog } from "@/types";

const STATUS_BAR_CLASS: Record<BpStatus, string> = {
  low: "bg-sky-500 dark:bg-sky-400",
  normal: "bg-secondary",
  elevated: "bg-amber-400",
  high: "bg-accent",
  crisis: "bg-red-700 dark:bg-red-500",
};

const PREVIOUS_PERIOD_LABEL: Partial<Record<TrendsRange, string>> = {
  "7d": "prev 7D",
  "30d": "prev 30D",
  "90d": "prev 90D",
};

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function formatEndHour(exclusiveHour: number): string {
  const prevHour = (exclusiveHour + 23) % 24;
  return `${String(prevHour).padStart(2, "0")}:59`;
}

function formatPercent(count: number, total: number): string {
  if (total <= 0 || count <= 0) return "0%";
  const pct = Math.round((count / total) * 100);
  return pct === 0 ? "<1%" : `${pct}%`;
}

function TimeOfDayCard({
  label,
  windowLabel,
  summary,
}: {
  label: string;
  windowLabel: string;
  summary: BpPeriodSummary;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        <span className="text-[11px] tabular-nums text-muted">
          {windowLabel}
        </span>
      </div>

      {summary.count > 0 &&
      summary.avgSystolic !== null &&
      summary.avgDiastolic !== null ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-lg font-semibold tabular-nums text-foreground">
              {summary.avgSystolic}/{summary.avgDiastolic}
              <span className="ml-1 text-xs font-normal text-muted">mmHg</span>
            </span>
            <BpStatusBadge
              systolic={summary.avgSystolic}
              diastolic={summary.avgDiastolic}
            />
          </div>
          <p className="text-[11px] tabular-nums text-muted">
            {summary.avgPulse !== null ? `Pulse ${summary.avgPulse} bpm · ` : ""}
            {summary.count} {summary.count === 1 ? "reading" : "readings"}
          </p>
        </>
      ) : (
        <p className="py-1 text-xs text-muted">No readings in this window</p>
      )}
    </div>
  );
}

interface TrendsSummaryProps {
  currentLogs: readonly BpTrendLog[];
  previousLogs: readonly BpTrendLog[];
  range: TrendsRange;
  tzOffsetMinutes?: number;
  totalCount: number;
  maxRecords: number;
  isCurrentTruncated: boolean;
  isPreviousTruncated: boolean;
}

/** KPI cards, BP status distribution bar, and Morning vs Evening comparison. */
export function TrendsSummary({
  currentLogs,
  previousLogs,
  range,
  tzOffsetMinutes,
  totalCount,
  maxRecords,
  isCurrentTruncated,
  isPreviousTruncated,
}: TrendsSummaryProps) {
  const effectiveTz = useEffectiveTzOffset(tzOffsetMinutes);

  const summary = useMemo(() => computeBpSummary(currentLogs), [currentLogs]);
  const previousSummary = useMemo(
    () => computeBpSummary(previousLogs),
    [previousLogs],
  );
  const delta = useMemo(
    () => computeBpDelta(summary, previousSummary),
    [summary, previousSummary],
  );
  const timeOfDay = useMemo(
    () => computeTimeOfDayStats(currentLogs, effectiveTz),
    [currentLogs, effectiveTz],
  );

  const activeStatuses = BP_STATUS_ORDER.filter(
    (status) => summary.statusCounts[status] > 0,
  );
  const prevLabel = PREVIOUS_PERIOD_LABEL[range];

  return (
    <div className="flex flex-col gap-4">
      {(isCurrentTruncated || isPreviousTruncated) && (
        <p
          role="note"
          className="rounded-lg border border-border bg-surface-subtle/70 px-3 py-2 text-xs text-muted"
        >
          {isCurrentTruncated
            ? `Showing the latest ${currentLogs.length.toLocaleString()} of ${totalCount.toLocaleString()} readings (limit ${maxRecords.toLocaleString()}).`
            : `Comparison with the previous period is hidden because the combined window exceeds ${maxRecords.toLocaleString()} readings.`}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <span className="text-xs font-medium text-muted">Average BP</span>
          {summary.avgSystolic !== null && summary.avgDiastolic !== null ? (
            <>
              <div className="flex flex-wrap items-baseline gap-x-1">
                <span className="text-xl font-bold tabular-nums text-foreground">
                  {summary.avgSystolic}/{summary.avgDiastolic}
                </span>
                <span className="text-xs text-muted">mmHg</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <BpStatusBadge
                  systolic={summary.avgSystolic}
                  diastolic={summary.avgDiastolic}
                />
              </div>
              {delta && prevLabel && (
                <p className="text-[11px] tabular-nums text-muted">
                  {formatDelta(delta.systolic)} / {formatDelta(delta.diastolic)}{" "}
                  vs {prevLabel}
                </p>
              )}
            </>
          ) : (
            <span className="text-xl font-semibold text-muted">&mdash;</span>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <span className="text-xs font-medium text-muted">Average Pulse</span>
          {summary.avgPulse !== null ? (
            <>
              <div className="flex flex-wrap items-baseline gap-x-1">
                <span className="text-xl font-bold tabular-nums text-foreground">
                  {summary.avgPulse}
                </span>
                <span className="text-xs text-muted">bpm</span>
              </div>
              <p className="text-[11px] tabular-nums text-muted">
                Range {summary.minPulse}&ndash;{summary.maxPulse} bpm
              </p>
              {delta && delta.pulse !== null && prevLabel && (
                <p className="text-[11px] tabular-nums text-muted">
                  {formatDelta(delta.pulse)} bpm vs {prevLabel}
                </p>
              )}
            </>
          ) : (
            <>
              <span className="text-xl font-semibold text-muted">&mdash;</span>
              <p className="text-[11px] text-muted">No pulse recorded</p>
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <span className="text-xs font-medium text-muted">BP Min&ndash;Max</span>
          <div className="mt-0.5 flex flex-col gap-0.5 text-xs tabular-nums">
            <p className="text-foreground">
              <span className="text-muted">SYS </span>
              <span className="font-semibold">
                {summary.minSystolic}&ndash;{summary.maxSystolic}
              </span>
              <span className="ml-1 text-[11px] text-muted">mmHg</span>
            </p>
            <p className="text-foreground">
              <span className="text-muted">DIA </span>
              <span className="font-semibold">
                {summary.minDiastolic}&ndash;{summary.maxDiastolic}
              </span>
              <span className="ml-1 text-[11px] text-muted">mmHg</span>
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <span className="text-xs font-medium text-muted">Readings</span>
          <span className="text-xl font-bold tabular-nums text-foreground">
            {summary.count.toLocaleString()}
          </span>
          <p className="text-[11px] tabular-nums text-muted">
            {delta && prevLabel
              ? `${prevLabel}: ${delta.previousCount.toLocaleString()}`
              : range === "all"
                ? "All recorded time"
                : "Selected window"}
          </p>
        </div>
      </div>

      <section
        aria-label="Status breakdown"
        className="rounded-xl border border-border bg-surface p-4 shadow-sm"
      >
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Status Breakdown
          </h3>
          <span className="text-xs tabular-nums text-muted">
            {summary.count} {summary.count === 1 ? "reading" : "readings"}
          </span>
        </div>

        <div
          role="img"
          aria-label={activeStatuses
            .map(
              (status) =>
                `${BP_STATUS_LABEL[status]}: ${summary.statusCounts[status]} (${formatPercent(summary.statusCounts[status], summary.count)})`,
            )
            .join(", ")}
          className="flex h-3 w-full overflow-hidden rounded-full bg-surface-subtle"
        >
          {activeStatuses.map((status) => {
            const count = summary.statusCounts[status];
            const widthPct = (count / summary.count) * 100;
            return (
              <div
                key={status}
                style={{ width: `${widthPct}%` }}
                title={`${BP_STATUS_LABEL[status]}: ${count} (${formatPercent(count, summary.count)})`}
                className={`${STATUS_BAR_CLASS[status]} h-full transition-all`}
              />
            );
          })}
        </div>

        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
          {activeStatuses.map((status) => {
            const count = summary.statusCounts[status];
            return (
              <li
                key={status}
                title={BP_STATUS_RANGE[status]}
                className="inline-flex items-center gap-1.5 text-foreground"
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_BAR_CLASS[status]}`}
                />
                <span>{BP_STATUS_LABEL[status]}</span>
                <span className="tabular-nums text-muted">
                  {count} ({formatPercent(count, summary.count)})
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section
        aria-label="Morning vs evening average"
        className="rounded-xl border border-border bg-surface p-4 shadow-sm"
      >
        <h3 className="mb-2.5 text-sm font-semibold text-foreground">
          Morning vs Evening
        </h3>
        <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2">
          <TimeOfDayCard
            label="Morning"
            windowLabel={`${formatHour(MORNING_START_HOUR)}\u2013${formatEndHour(MORNING_END_HOUR_EXCLUSIVE)}`}
            summary={timeOfDay.morning}
          />
          <TimeOfDayCard
            label="Afternoon / Evening"
            windowLabel={`${formatHour(MORNING_END_HOUR_EXCLUSIVE)}\u2013${formatEndHour(MORNING_START_HOUR)}`}
            summary={timeOfDay.evening}
          />
        </div>
      </section>
    </div>
  );
}
