"use client";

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
import { BpStatusBadge } from "@/components/bp/bp-status-badge";
import {
  buildChartSeries,
  formatAxisDateTick,
  formatTooltipHeading,
  getTimeAxisDomain,
  useEffectiveTzOffset,
  useIsMounted,
  type TrendChartDatum,
} from "@/components/trends/trends-utils";
import { BP_THRESHOLDS } from "@/lib/bp/classify";
import type { TrendsMode } from "@/lib/bp/trends-query";
import type { BpTrendLog } from "@/types";

const CHART_HEIGHT_PX = 260;

function BpTooltipContent({
  active,
  payload,
  mode,
}: {
  active?: boolean;
  payload?: TooltipContentProps["payload"];
  mode: TrendsMode;
}) {
  if (!active || !payload || payload.length === 0) return null;

  const datum = payload[0]?.payload as TrendChartDatum | undefined;
  if (!datum) return null;

  return (
    <div className="rounded-lg border border-border bg-surface p-2.5 text-xs text-foreground shadow-lg">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-muted">
          {formatTooltipHeading(datum.measured_at, mode)}
        </span>
        {mode === "daily" && datum.count > 1 && (
          <span className="text-[11px] tabular-nums text-muted">
            {datum.count} readings
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {datum.systolic}/{datum.diastolic}
          <span className="ml-1 text-[11px] font-normal text-muted">mmHg</span>
        </span>
        <BpStatusBadge systolic={datum.systolic} diastolic={datum.diastolic} />
      </div>

      {mode === "daily" &&
        datum.count > 1 &&
        datum.minSystolic !== undefined &&
        datum.maxSystolic !== undefined &&
        datum.minDiastolic !== undefined &&
        datum.maxDiastolic !== undefined && (
          <p className="mt-1 text-[11px] tabular-nums text-muted">
            SYS {datum.minSystolic}&ndash;{datum.maxSystolic} &middot; DIA{" "}
            {datum.minDiastolic}&ndash;{datum.maxDiastolic}
          </p>
        )}

      {datum.pulse !== null && (
        <p className="mt-1 text-[11px] tabular-nums text-muted">
          Pulse {datum.pulse} bpm
          {mode === "daily" &&
          datum.pulseCount > 1 &&
          datum.minPulse !== null &&
          datum.minPulse !== undefined &&
          datum.maxPulse !== null &&
          datum.maxPulse !== undefined
            ? ` (${datum.minPulse}\u2013${datum.maxPulse})`
            : ""}
        </p>
      )}
    </div>
  );
}

interface BpTrendChartProps {
  logs: readonly BpTrendLog[];
  mode: TrendsMode;
  tzOffsetMinutes?: number;
}

/** Interactive Systolic/Diastolic line chart with BP threshold guides and custom tooltip. */
export function BpTrendChart({
  logs,
  mode,
  tzOffsetMinutes,
}: BpTrendChartProps) {
  const isMounted = useIsMounted();
  const effectiveTz = useEffectiveTzOffset(tzOffsetMinutes);

  const data = useMemo(
    () => buildChartSeries(logs, mode, effectiveTz),
    [logs, mode, effectiveTz],
  );

  const { domain: xDomain, spanDays } = useMemo(
    () => getTimeAxisDomain(data),
    [data],
  );

  const yDomain = useMemo<[number, number]>(() => {
    if (data.length === 0) return [60, 160];

    let minDia = BP_THRESHOLDS.elevated.diastolic - 10;
    let maxSys = BP_THRESHOLDS.high.systolic + 10;
    for (const point of data) {
      if (point.diastolic < minDia) minDia = point.diastolic;
      if (point.systolic > maxSys) maxSys = point.systolic;
    }

    return [
      Math.max(30, Math.floor((minDia - 10) / 10) * 10),
      Math.min(310, Math.ceil((maxSys + 10) / 10) * 10),
    ];
  }, [data]);

  const showRestingDots = data.length <= 40;
  const showCrisisLine = yDomain[1] >= BP_THRESHOLDS.crisis.systolic;

  if (data.length === 0) return null;

  return (
    <section
      aria-label="Blood pressure trend chart"
      className="rounded-xl border border-border bg-surface p-4 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Blood Pressure
          </h3>
          <p className="text-[11px] text-muted">
            {mode === "daily" ? "Daily average (mmHg)" : "All readings (mmHg)"}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-accent"
            />
            <span>Systolic</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-primary"
            />
            <span>Diastolic</span>
          </span>
        </div>
      </div>

      <div className="h-[260px] w-full min-w-0">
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
                  formatAxisDateTick(value, spanDays)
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
                y={BP_THRESHOLDS.elevated.diastolic}
                stroke="var(--primary)"
                strokeOpacity={0.4}
                strokeDasharray="4 4"
              />
              <ReferenceLine
                y={BP_THRESHOLDS.high.diastolic}
                stroke="var(--accent)"
                strokeOpacity={0.28}
                strokeDasharray="4 4"
              />
              <ReferenceLine
                y={BP_THRESHOLDS.elevated.systolic}
                stroke="#f59e0b"
                strokeOpacity={0.55}
                strokeDasharray="4 4"
              />
              <ReferenceLine
                y={BP_THRESHOLDS.high.systolic}
                stroke="var(--accent)"
                strokeOpacity={0.5}
                strokeDasharray="4 4"
              />
              {showCrisisLine && (
                <ReferenceLine
                  y={BP_THRESHOLDS.crisis.systolic}
                  stroke="#dc2626"
                  strokeOpacity={0.55}
                  strokeDasharray="3 3"
                />
              )}

              <Tooltip
                cursor={{ stroke: "var(--border)", strokeDasharray: "3 3" }}
                content={({ active, payload }) => (
                  <BpTooltipContent
                    active={active}
                    payload={payload}
                    mode={mode}
                  />
                )}
              />

              <Line
                type="monotone"
                dataKey="systolic"
                name="Systolic"
                stroke="var(--accent)"
                strokeWidth={2}
                dot={
                  showRestingDots
                    ? { r: 3.5, fill: "var(--accent)", strokeWidth: 0 }
                    : false
                }
                activeDot={{
                  r: 5,
                  fill: "var(--accent)",
                  stroke: "var(--surface)",
                  strokeWidth: 2,
                }}
                animationDuration={250}
              />
              <Line
                type="monotone"
                dataKey="diastolic"
                name="Diastolic"
                stroke="var(--primary)"
                strokeWidth={2}
                dot={
                  showRestingDots
                    ? { r: 3.5, fill: "var(--primary)", strokeWidth: 0 }
                    : false
                }
                activeDot={{
                  r: 5,
                  fill: "var(--primary)",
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
        Dashed guides: {BP_THRESHOLDS.elevated.systolic}/
        {BP_THRESHOLDS.elevated.diastolic} Elevated &middot;{" "}
        {BP_THRESHOLDS.high.systolic}/{BP_THRESHOLDS.high.diastolic} High
        {showCrisisLine ? ` \u00b7 ${BP_THRESHOLDS.crisis.systolic}+ Crisis` : ""}
      </p>

      {data.length === 1 && (
        <p className="mt-2 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted">
          {mode === "daily" && logs.length > 1
            ? `All ${logs.length} readings are on the same day. Switch View to All to inspect each reading.`
            : "Only 1 reading in this range. Add more readings to draw a trend line."}
        </p>
      )}
    </section>
  );
}
