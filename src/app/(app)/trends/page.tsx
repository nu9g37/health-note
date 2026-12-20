import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BpTrendChart } from "@/components/trends/bp-trend-chart";
import { PulseTrendChart } from "@/components/trends/pulse-trend-chart";
import {
  TrendsControls,
  TrendsControlsFallback,
} from "@/components/trends/trends-controls";
import { TrendsSkeleton } from "@/components/trends/trends-skeleton";
import { TrendsSummary } from "@/components/trends/trends-summary";
import { requireAuthenticatedSession } from "@/lib/auth/server";
import {
  buildTrendsHref,
  getDefaultTrendsMode,
  parseTrendsSearchParams,
  TRENDS_RANGE_DAYS,
  type TrendsRange,
} from "@/lib/bp/trends-query";
import {
  getBpLogsForTrends,
  TRENDS_MAX_RECORDS,
} from "@/lib/queries/bp-logs";

const FOCUS_RING_CLASS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50";

function TrendLineIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      className="h-5 w-5 shrink-0 text-muted"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 14.5 7.25 10l3.25 3 6.5-7.5"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13.5 5.5H17V9"
      />
    </svg>
  );
}

function TrendsEmptyState({
  range,
  tzOffsetMinutes,
}: {
  range: TrendsRange;
  tzOffsetMinutes?: number;
}) {
  const isAllRange = range === "all";
  const allTimeHref = buildTrendsHref({
    range: "all",
    mode: getDefaultTrendsMode("all"),
    tzOffsetMinutes,
  });

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface px-4 py-10 text-center shadow-sm">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background">
        <TrendLineIcon />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">
          {isAllRange
            ? "No records yet."
            : `No readings in the last ${TRENDS_RANGE_DAYS[range]} days.`}
        </p>
        <p className="text-xs text-muted">
          {isAllRange
            ? "Add a blood pressure reading to start tracking your trends."
            : "Try switching to a wider range or add a new reading."}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        {!isAllRange && (
          <Link
            href={allTimeHref}
            className={`rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-subtle ${FOCUS_RING_CLASS}`}
          >
            View all time
          </Link>
        )}
        <Link
          href="/dashboard"
          className={`rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover ${FOCUS_RING_CLASS}`}
        >
          {isAllRange ? "Add first reading" : "New record"}
        </Link>
      </div>
    </div>
  );
}

export default function TrendsPage({ searchParams }: PageProps<"/trends">) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Trends</h2>
      <Suspense fallback={<TrendsControlsFallback />}>
        <TrendsControls />
      </Suspense>
      <Suspense fallback={<TrendsSkeleton />}>
        <TrendsContent searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function TrendsContent({
  searchParams,
}: Pick<PageProps<"/trends">, "searchParams">) {
  await connection();
  await requireAuthenticatedSession();

  const resolvedSearchParams = await searchParams;
  const { range, mode, tzOffsetMinutes } =
    parseTrendsSearchParams(resolvedSearchParams);

  const {
    currentLogs,
    previousLogs,
    totalCount,
    isCurrentTruncated,
    isPreviousTruncated,
  } = await getBpLogsForTrends({ range });

  if (currentLogs.length === 0) {
    return <TrendsEmptyState range={range} tzOffsetMinutes={tzOffsetMinutes} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <TrendsSummary
        currentLogs={currentLogs}
        previousLogs={previousLogs}
        range={range}
        tzOffsetMinutes={tzOffsetMinutes}
        totalCount={totalCount}
        maxRecords={TRENDS_MAX_RECORDS}
        isCurrentTruncated={isCurrentTruncated}
        isPreviousTruncated={isPreviousTruncated}
      />
      <BpTrendChart
        logs={currentLogs}
        mode={mode}
        tzOffsetMinutes={tzOffsetMinutes}
      />
      <PulseTrendChart
        logs={currentLogs}
        mode={mode}
        tzOffsetMinutes={tzOffsetMinutes}
      />
    </div>
  );
}
