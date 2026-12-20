import { getAuthSession } from "@/lib/auth/server";
import { BP_THRESHOLDS } from "@/lib/bp/classify";
import {
  DEFAULT_HISTORY_FILTERS,
  DEFAULT_HISTORY_SORT,
  dateOnlyToUtcRangeBounds,
  type HistoryFilters,
  type HistorySort,
} from "@/lib/bp/history-query";
import {
  DEFAULT_TRENDS_RANGE,
  getTrendsRangeBounds,
  type TrendsRange,
} from "@/lib/bp/trends-query";
import { splitTrendsLogsByPeriod } from "@/lib/bp/trends-stats";
import { createSignedImageUrlMap } from "@/lib/bp/storage";
import type { BpLog, BpLogWithImageUrl, BpTrendLog } from "@/types";

export const BP_LOGS_PAGE_SIZE = 10;
export const TRENDS_MAX_RECORDS = 1000;

export interface TrendsBpLogsResult {
  currentLogs: BpTrendLog[];
  previousLogs: BpTrendLog[];
  totalCount: number;
  isTruncated: boolean;
  isCurrentTruncated: boolean;
  isPreviousTruncated: boolean;
  range: TrendsRange;
  currentStartIso: string | null;
  previousStartIso: string | null;
}

export interface GetBpLogsForTrendsOptions {
  range?: TrendsRange;
  maxRecords?: number;
  nowMs?: number;
}

export interface PaginatedBpLogs {
  logs: BpLogWithImageUrl[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface PaginatedBpLogsOptions {
  filters?: HistoryFilters;
  sort?: HistorySort;
}

type ServerSupabaseClient = Awaited<
  ReturnType<typeof getAuthSession>
>["supabase"];

const MAX_SAFE_OFFSET = 1_000_000_000;

function emptyPaginatedResult(pageSize: number): PaginatedBpLogs {
  return {
    logs: [],
    page: 1,
    pageSize,
    totalCount: 0,
    totalPages: 0,
  };
}

async function attachSignedImageUrls(
  supabase: ServerSupabaseClient,
  logs: BpLog[],
): Promise<BpLogWithImageUrl[]> {
  if (logs.length === 0) return [];

  const imagePaths = logs
    .map((log) => log.image)
    .filter((path): path is string => Boolean(path));
  const signedUrls = await createSignedImageUrlMap(supabase, imagePaths);

  return logs.map((log) => ({
    ...log,
    imageUrl: log.image ? (signedUrls.get(log.image) ?? null) : null,
  }));
}

interface BpFilterableQuery<T> {
  lt(column: string, value: number | string): T;
  gte(column: string, value: number | string): T;
  or(filters: string): T;
  is(column: string, value: null): T;
  not(column: string, operator: string, value: null): T;
}

function applyBpStatusFilter<T extends BpFilterableQuery<T>>(
  query: T,
  status: HistoryFilters["status"],
): T {
  const { low, elevated, high, crisis } = BP_THRESHOLDS;

  // Keep precedence identical to `classifyBp`: crisis -> high -> elevated -> low -> normal.
  switch (status) {
    case "all":
      return query;
    case "crisis":
      return query.or(
        `systolic.gte.${crisis.systolic},diastolic.gte.${crisis.diastolic}`,
      );
    case "high":
      return query
        .lt("systolic", crisis.systolic)
        .lt("diastolic", crisis.diastolic)
        .or(`systolic.gte.${high.systolic},diastolic.gte.${high.diastolic}`);
    case "elevated":
      return query
        .lt("systolic", high.systolic)
        .lt("diastolic", high.diastolic)
        .or(
          `systolic.gte.${elevated.systolic},diastolic.gte.${elevated.diastolic}`,
        );
    case "low":
      return query
        .lt("systolic", elevated.systolic)
        .lt("diastolic", elevated.diastolic)
        .or(`systolic.lt.${low.systolic},diastolic.lt.${low.diastolic}`);
    case "normal":
      return query
        .gte("systolic", low.systolic)
        .gte("diastolic", low.diastolic)
        .lt("systolic", elevated.systolic)
        .lt("diastolic", elevated.diastolic);
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

function applyBpLogFilters<T extends BpFilterableQuery<T>>(
  query: T,
  filters: HistoryFilters,
): T {
  let next = applyBpStatusFilter(query, filters.status);

  const tzOffset = filters.tzOffsetMinutes ?? 0;
  if (filters.from) {
    next = next.gte(
      "measured_at",
      dateOnlyToUtcRangeBounds(filters.from, tzOffset).startIso,
    );
  }
  if (filters.to) {
    next = next.lt(
      "measured_at",
      dateOnlyToUtcRangeBounds(filters.to, tzOffset).endExclusiveIso,
    );
  }

  if (filters.image === "with") {
    next = next.not("image", "is", null);
  } else if (filters.image === "without") {
    next = next.is("image", null);
  }

  return next;
}

function buildFilteredBpLogsQuery(
  supabase: ServerSupabaseClient,
  filters: HistoryFilters,
  sort: HistorySort,
) {
  const baseQuery = applyBpLogFilters(
    supabase.from("blood_pressure_logs").select("*", { count: "exact" }),
    filters,
  );
  const ascending = sort.dir === "asc";

  if (sort.sort === "bp") {
    return baseQuery
      .order("systolic", { ascending })
      .order("diastolic", { ascending })
      .order("measured_at", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  }

  if (sort.sort === "pulse") {
    return baseQuery
      .order("pulse", { ascending, nullsFirst: false })
      .order("measured_at", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  }

  return baseQuery
    .order("measured_at", { ascending })
    .order("created_at", { ascending })
    .order("id", { ascending });
}

async function queryBpLogsRange(
  supabase: ServerSupabaseClient,
  from: number,
  to: number,
  filters: HistoryFilters,
  sort: HistorySort,
) {
  return buildFilteredBpLogsQuery(supabase, filters, sort).range(from, to);
}

async function queryBpLogsCount(
  supabase: ServerSupabaseClient,
  filters: HistoryFilters,
): Promise<number> {
  const { count, error } = await applyBpLogFilters(
    supabase
      .from("blood_pressure_logs")
      .select("*", { count: "exact", head: true }),
    filters,
  );

  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function fetchLastValidPage(
  supabase: ServerSupabaseClient,
  pageSize: number,
  totalCount: number,
  filters: HistoryFilters,
  sort: HistorySort,
): Promise<PaginatedBpLogs> {
  if (totalCount <= 0) {
    return emptyPaginatedResult(pageSize);
  }

  const totalPages = Math.ceil(totalCount / pageSize);
  const from = (totalPages - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data, error } = await queryBpLogsRange(
    supabase,
    from,
    to,
    filters,
    sort,
  );

  if (error) throw new Error(error.message);

  return {
    logs: await attachSignedImageUrls(supabase, (data ?? []) as BpLog[]),
    page: totalPages,
    pageSize,
    totalCount,
    totalPages,
  };
}

/** Fetches the latest blood pressure logs with short-lived signed image URLs. */
export async function getBpLogs(limit = 50): Promise<BpLogWithImageUrl[]> {
  const session = await getAuthSession();
  if (session.kind !== "authenticated") return [];

  const { data, error } = await session.supabase
    .from("blood_pressure_logs")
    .select("*")
    .order("measured_at", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);

  return attachSignedImageUrls(session.supabase, (data ?? []) as BpLog[]);
}

/** Fetches a single page of filtered and sorted blood pressure logs with total count and signed image URLs. */
export async function getPaginatedBpLogs(
  page = 1,
  pageSize = BP_LOGS_PAGE_SIZE,
  options: PaginatedBpLogsOptions = {},
): Promise<PaginatedBpLogs> {
  const safePageSize =
    Number.isInteger(pageSize) && pageSize > 0 ? pageSize : BP_LOGS_PAGE_SIZE;
  const requestedPage = Number.isInteger(page) && page >= 1 ? page : 1;
  const filters = options.filters ?? DEFAULT_HISTORY_FILTERS;
  const sort = options.sort ?? DEFAULT_HISTORY_SORT;

  const session = await getAuthSession();
  if (session.kind !== "authenticated") {
    return emptyPaginatedResult(safePageSize);
  }

  const from = (requestedPage - 1) * safePageSize;
  const to = from + safePageSize - 1;

  if (from > MAX_SAFE_OFFSET || to > MAX_SAFE_OFFSET) {
    const totalCount = await queryBpLogsCount(session.supabase, filters);
    return fetchLastValidPage(
      session.supabase,
      safePageSize,
      totalCount,
      filters,
      sort,
    );
  }

  const { data, count, error } = await queryBpLogsRange(
    session.supabase,
    from,
    to,
    filters,
    sort,
  );

  if (error) {
    // PostgREST returns PGRST103 (HTTP 416) when the requested range starts past the final row.
    if (error.code === "PGRST103" && requestedPage > 1) {
      const totalCount = await queryBpLogsCount(session.supabase, filters);
      return fetchLastValidPage(
        session.supabase,
        safePageSize,
        totalCount,
        filters,
        sort,
      );
    }
    throw new Error(error.message);
  }

  const totalCount = count ?? 0;
  if (totalCount === 0) {
    return emptyPaginatedResult(safePageSize);
  }

  const totalPages = Math.ceil(totalCount / safePageSize);
  if (requestedPage > totalPages) {
    return fetchLastValidPage(
      session.supabase,
      safePageSize,
      totalCount,
      filters,
      sort,
    );
  }

  return {
    logs: await attachSignedImageUrls(
      session.supabase,
      (data ?? []) as BpLog[],
    ),
    page: requestedPage,
    pageSize: safePageSize,
    totalCount,
    totalPages,
  };
}

/**
 * Fetches lightweight BP readings (no images or signed URLs) for `/trends` in a single query,
 * pulling twice the selected window for `7d`/`30d`/`90d` so previous-period deltas need no extra round-trip.
 */
export async function getBpLogsForTrends(
  options: GetBpLogsForTrendsOptions = {},
): Promise<TrendsBpLogsResult> {
  const range = options.range ?? DEFAULT_TRENDS_RANGE;
  const safeMaxRecords =
    Number.isInteger(options.maxRecords) && (options.maxRecords as number) > 0
      ? Math.min(options.maxRecords as number, TRENDS_MAX_RECORDS)
      : TRENDS_MAX_RECORDS;
  const bounds = getTrendsRangeBounds(range, options.nowMs);

  const session = await getAuthSession();
  if (session.kind !== "authenticated") {
    return {
      currentLogs: [],
      previousLogs: [],
      totalCount: 0,
      isTruncated: false,
      isCurrentTruncated: false,
      isPreviousTruncated: false,
      range,
      currentStartIso: bounds.currentStartIso,
      previousStartIso: bounds.previousStartIso,
    };
  }

  let query = session.supabase
    .from("blood_pressure_logs")
    .select("id, systolic, diastolic, pulse, measured_at", { count: "exact" });

  if (bounds.fetchFromIso) {
    query = query.gte("measured_at", bounds.fetchFromIso);
  }

  // Fetch newest-first before reversing so truncation always preserves the latest readings.
  const { data, count, error } = await query
    .order("measured_at", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(safeMaxRecords);

  if (error) throw new Error(error.message);

  const descRows = (data ?? []) as BpTrendLog[];
  const totalCount = count ?? descRows.length;
  const isTruncated = totalCount > descRows.length;
  const ascendingRows = [...descRows].reverse();

  const split = splitTrendsLogsByPeriod(ascendingRows, bounds, isTruncated);

  return {
    ...split,
    totalCount,
    isTruncated,
    range,
    currentStartIso: bounds.currentStartIso,
    previousStartIso: bounds.previousStartIso,
  };
}
