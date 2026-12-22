export const BP_MEASURED_AT_MIN_INPUT = "1900-01-01T00:00";
export const BP_MEASURED_AT_MIN_MS = Date.UTC(1900, 0, 1);

export const BP_MEASURED_AT_ERROR_KEYS = {
  invalid: "measuredAtInvalid",
  tooOld: "measuredAtTooOld",
  future: "measuredAtFuture",
} as const;

export type MeasuredAtErrorKey =
  (typeof BP_MEASURED_AT_ERROR_KEYS)[keyof typeof BP_MEASURED_AT_ERROR_KEYS];

/** Validates a measured-at epoch timestamp (ms) against `[1900-01-01 UTC, now]`. */
export function getMeasuredAtRangeError(
  timestampMs: number,
  nowMs = Date.now(),
): MeasuredAtErrorKey | null {
  if (!Number.isFinite(timestampMs)) {
    return BP_MEASURED_AT_ERROR_KEYS.invalid;
  }
  if (timestampMs < BP_MEASURED_AT_MIN_MS) {
    return BP_MEASURED_AT_ERROR_KEYS.tooOld;
  }
  if (timestampMs > nowMs) {
    return BP_MEASURED_AT_ERROR_KEYS.future;
  }
  return null;
}

function parseMeasuredDate(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Formats an ISO timestamp as a short local date (e.g. `Dec 19, 2026`). */
export function formatMeasuredDate(iso: string, locale?: string): string {
  const date = parseMeasuredDate(iso);
  if (!date) return iso;
  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Formats an ISO timestamp as a short local time without seconds (e.g. `12:30 AM`). */
export function formatMeasuredTime(iso: string, locale?: string): string {
  const date = parseMeasuredDate(iso);
  if (!date) return "";
  return date.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Formats an ISO timestamp as a short local date and time without seconds. */
export function formatMeasuredDateTime(iso: string, locale?: string): string {
  const date = parseMeasuredDate(iso);
  if (!date) return iso;
  return date.toLocaleString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
