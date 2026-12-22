"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import {
  buildChartSeries,
  formatAxisDateTick,
  formatTooltipHeading,
  getTimeAxisDomain,
  useEffectiveTzOffset,
  useIsMounted,
  type TrendChartDatum,
} from "@/components/trends/trends-utils";
import { getIntlLocale } from "@/i18n/config";
import type { TrendsMode } from "@/lib/bp/trends-query";
import type { BpTrendLog } from "@/types";

const CHART_HEIGHT_PX = 200;
const RESTING_PULSE_LOW = 60;
const RESTING_PULSE_HIGH = 100;

function PulseTooltipContent({
  active,
  payload,
  mode,
  intlLocale,
}: {
  active?: boolean;
  payload?: TooltipContentProps["payload"];
  mode: TrendsMode;
  intlLocale: string;
}) {
  const tCharts = useTranslations("trends.charts");
  const t = useTranslations("trends.charts.pulse");

  if (!active || !payload || payload.length === 0) return null;

  const datum = payload[0]?.payload as TrendChartDatum | undefined;
  if (!datum || datum.pulse === null) return null;

  return (
    <div className="rounded-lg border border-border bg-surface p-2.5 text-xs text-foreground shadow-lg">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-muted">
          {formatTooltipHeading(datum.measured_at, mode, intlLocale)}
        </span>
        {mode === "daily" && datum.pulseCount > 1 && (
          <span className="text-[11px] tabular-nums text-muted">
            {tCharts("readingCount", { count: datum.pulseCount })}
          </span>
        )}
      </div>

      <p className="text-sm font-semibold tabular-nums text-foreground">
        {datum.pulse}
        <span className="ml-1 text-[11px] font-normal text-muted">bpm</span>
      </p>

      {mode === "daily" &&
        datum.pulseCount > 1 &&
        datum.minPulse !== null &&
        datum.minPulse !== undefined &&
        datum.maxPulse !== null &&
        datum.maxPulse !== undefined && (
          <p className="mt-0.5 text-[11px] tabular-nums text-muted">
            {t("tooltipRange", {
              min: datum.minPulse,
              max: datum.maxPulse,
            })}
          </p>
        )}
    </div>
  );
}

interface PulseTrendChartProps {
  logs: readonly BpTrendLog[];
  mode: TrendsMode;
  tzOffsetMinutes?: number;
}

/** Interactive Pulse (heart rate) line chart rendered separately from BP for narrow screens. */
export function PulseTrendChart({
  logs,
  mode,
  tzOffsetMinutes,
}: PulseTrendChartProps) {
  const t = useTranslations("trends.charts.pulse");
  const intlLocale = getIntlLocale(useLocale());
  const isMounted = useIsMounted();
  const effectiveTz = useEffectiveTzOffset(tzOffsetMinutes);

  const data = useMemo(
    () =>
      buildChartSeries(logs, mode, effectiveTz).filter(
        (point) => point.pulse !== null,
      ),
    [logs, mode, effectiveTz],
  );

  const { domain: xDomain, spanDays } = useMemo(
    () => getTimeAxisDomain(data),
    [data],
  );

  const yDomain = useMemo<[number, number]>(() => {
    if (data.length === 0) return [50, 110];

    let minPulse = RESTING_PULSE_LOW;
    let maxPulse = RESTING_PULSE_HIGH;
    for (const point of data) {
      if (point.pulse === null) continue;
      if (point.pulse < minPulse) minPulse = point.pulse;
      if (point.pulse > maxPulse) maxPulse = point.pulse;
    }

    return [
      Math.max(30, Math.floor((minPulse - 5) / 10) * 10),
      Math.min(250, Math.ceil((maxPulse + 5) / 10) * 10),
    ];
  }, [data]);

  const pulseLogsCount = useMemo(
    () => logs.reduce((acc, log) => acc + (log.pulse !== null ? 1 : 0), 0),
    [logs],
  );

  if (data.length === 0) {
    return (
      <section
        aria-label={t("ariaLabel")}
        className="rounded-xl border border-border bg-surface p-4 shadow-sm"
      >
        <h3 className="text-sm font-semibold text-foreground">{t("title")}</h3>
        <p className="mt-1 text-xs text-muted">{t("noReadings")}</p>
      </section>
    );
  }

  const showRestingDots = data.length <= 40;

  return (
    <section
      aria-label={t("ariaLabel")}
      className="rounded-xl border border-border bg-surface p-4 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            {t("title")}
          </h3>
          <p className="text-[11px] text-muted">
            {mode === "daily" ? t("subtitleDaily") : t("subtitleRaw")}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-secondary-text"
          />
          <span>{t("legend")}</span>
        </span>
      </div>

      <div className="h-[200px] w-full min-w-0">
        {isMounted ? (
          <ResponsiveContainer
            width="100%"
            height={CHART_HEIGHT_PX}
            minWidth={0}
          >
            <LineChart
              data={data}
              margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
            >
              <CartesianGrid
                stroke="var(--border)"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="timestampMs"
                type="number"
                scale="time"
                domain={xDomain}
                tickFormatter={(value: number) =>
                  formatAxisDateTick(value, spanDays, intlLocale)
                }
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                minTickGap={36}
              />
              <YAxis
                domain={yDomain}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={46}
              />

              <ReferenceLine
                y={RESTING_PULSE_LOW}
                stroke="var(--muted)"
                strokeOpacity={0.35}
                strokeDasharray="4 4"
              />
              <ReferenceLine
                y={RESTING_PULSE_HIGH}
                stroke="var(--muted)"
                strokeOpacity={0.35}
                strokeDasharray="4 4"
              />

              <Tooltip
                cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }}
                content={({ active, payload }) => (
                  <PulseTooltipContent
                    active={active}
                    payload={payload}
                    mode={mode}
                    intlLocale={intlLocale}
                  />
                )}
              />

              <Line
                type="monotone"
                dataKey="pulse"
                name={t("title")}
                stroke="var(--secondary-text)"
                strokeWidth={2}
                dot={
                  showRestingDots
                    ? { r: 3.5, fill: "var(--secondary-text)", strokeWidth: 0 }
                    : false
                }
                activeDot={{
                  r: 5,
                  fill: "var(--secondary-text)",
                  stroke: "var(--surface)",
                  strokeWidth: 2,
                }}
                animationDuration={250}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div
            aria-hidden="true"
            className="h-full w-full rounded-lg bg-surface-subtle/60"
          />
        )}
      </div>

      <p className="mt-2 text-[11px] text-muted">
        {t("guides", { low: RESTING_PULSE_LOW, high: RESTING_PULSE_HIGH })}
      </p>

      {data.length === 1 && (
        <p className="mt-2 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted">
          {mode === "daily" && pulseLogsCount > 1
            ? t("singleDayHint", { count: pulseLogsCount })
            : t("singlePointHint")}
        </p>
      )}
    </section>
  );
}
