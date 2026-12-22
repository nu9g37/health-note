"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { BpStatusBadge } from "@/components/bp/bp-status-badge";
import { formatDelta } from "@/components/trends/trends-utils";
import { getIntlLocale } from "@/i18n/config";
import type { TrendsRange } from "@/lib/bp/trends-query";
import { computeBpDelta, computeBpSummary } from "@/lib/bp/trends-stats";
import type { BpTrendLog } from "@/types";

interface TrendsSummaryProps {
  currentLogs: readonly BpTrendLog[];
  previousLogs: readonly BpTrendLog[];
  range: TrendsRange;
  totalCount: number;
  maxRecords: number;
  isCurrentTruncated: boolean;
  isPreviousTruncated: boolean;
}

/** KPI cards for average BP, pulse, min–max, and reading count. */
export function TrendsSummary({
  currentLogs,
  previousLogs,
  range,
  totalCount,
  maxRecords,
  isCurrentTruncated,
  isPreviousTruncated,
}: TrendsSummaryProps) {
  const t = useTranslations("trends.summary");
  const intlLocale = getIntlLocale(useLocale());

  const summary = useMemo(() => computeBpSummary(currentLogs), [currentLogs]);
  const previousSummary = useMemo(
    () => computeBpSummary(previousLogs),
    [previousLogs],
  );
  const delta = useMemo(
    () => computeBpDelta(summary, previousSummary),
    [summary, previousSummary],
  );

  const prevLabel = range === "all" ? null : t(`prevPeriod.${range}`);

  return (
    <div className="flex flex-col gap-4">
      {(isCurrentTruncated || isPreviousTruncated) && (
        <p
          role="note"
          className="rounded-lg border border-border bg-surface-subtle/70 px-3 py-2 text-xs text-muted"
        >
          {isCurrentTruncated
            ? t("truncatedCurrent", {
                shown: currentLogs.length.toLocaleString(intlLocale),
                total: totalCount.toLocaleString(intlLocale),
                max: maxRecords.toLocaleString(intlLocale),
              })
            : t("truncatedPrevious", {
                max: maxRecords.toLocaleString(intlLocale),
              })}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <span className="text-xs font-medium text-muted">
            {t("averageBp")}
          </span>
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
                  {t("vsPreviousBp", {
                    systolic: formatDelta(delta.systolic),
                    diastolic: formatDelta(delta.diastolic),
                    period: prevLabel,
                  })}
                </p>
              )}
            </>
          ) : (
            <span className="text-xl font-semibold text-muted">&mdash;</span>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <span className="text-xs font-medium text-muted">
            {t("averagePulse")}
          </span>
          {summary.avgPulse !== null ? (
            <>
              <div className="flex flex-wrap items-baseline gap-x-1">
                <span className="text-xl font-bold tabular-nums text-foreground">
                  {summary.avgPulse}
                </span>
                <span className="text-xs text-muted">bpm</span>
              </div>
              <p className="text-[11px] tabular-nums text-muted">
                {t("rangeBpm", {
                  min: summary.minPulse ?? 0,
                  max: summary.maxPulse ?? 0,
                })}
              </p>
              {delta && delta.pulse !== null && prevLabel && (
                <p className="text-[11px] tabular-nums text-muted">
                  {t("vsPreviousPulse", {
                    pulse: formatDelta(delta.pulse),
                    period: prevLabel,
                  })}
                </p>
              )}
            </>
          ) : (
            <>
              <span className="text-xl font-semibold text-muted">&mdash;</span>
              <p className="text-[11px] text-muted">{t("noPulseRecorded")}</p>
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <span className="text-xs font-medium text-muted">
            {t("bpMinMax")}
          </span>
          <div className="mt-0.5 flex flex-col gap-0.5 text-xs tabular-nums">
            <p className="text-foreground">
              <span className="text-muted">{t("sysLabel")} </span>
              <span className="font-semibold">
                {summary.minSystolic}&ndash;{summary.maxSystolic}
              </span>
              <span className="ml-1 text-[11px] text-muted">mmHg</span>
            </p>
            <p className="text-foreground">
              <span className="text-muted">{t("diaLabel")} </span>
              <span className="font-semibold">
                {summary.minDiastolic}&ndash;{summary.maxDiastolic}
              </span>
              <span className="ml-1 text-[11px] text-muted">mmHg</span>
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-surface p-3.5 shadow-sm">
          <span className="text-xs font-medium text-muted">
            {t("readings")}
          </span>
          <span className="text-xl font-bold tabular-nums text-foreground">
            {summary.count.toLocaleString(intlLocale)}
          </span>
          <p className="text-[11px] tabular-nums text-muted">
            {delta && prevLabel
              ? t("previousCount", {
                  period: prevLabel,
                  count: delta.previousCount.toLocaleString(intlLocale),
                })
              : range === "all"
                ? t("allRecordedTime")
                : t("selectedWindow")}
          </p>
        </div>
      </div>
    </div>
  );
}
