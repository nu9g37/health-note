"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import {
  buildTrendsHref,
  getDefaultTrendsMode,
  parseTrendsSearchParams,
  TRENDS_MODE_OPTIONS,
  TRENDS_RANGE_OPTIONS,
  type TrendsMode,
  type TrendsRange,
} from "@/lib/bp/trends-query";

interface OptionItem<T extends string> {
  value: T;
  label: string;
}

function SegmentedGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
  columnsClass,
}: {
  legend: string;
  options: readonly OptionItem<T>[];
  value: T;
  onChange: (next: T) => void;
  columnsClass: string;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="text-xs font-medium text-muted">{legend}</legend>
      <div className={`grid gap-1.5 ${columnsClass}`}>
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(option.value)}
              className={`cursor-pointer rounded-lg border px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background text-foreground hover:bg-surface-subtle"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Inline range and aggregation controls synchronized with `/trends` URL query params. */
export function TrendsControls() {
  const t = useTranslations("trends.controls");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const urlQuery = parseTrendsSearchParams(searchParams);
  const [optimisticQuery, setOptimisticQuery] = useOptimistic(
    { range: urlQuery.range, mode: urlQuery.mode },
    (_current, next: { range: TrendsRange; mode: TrendsMode }) => next,
  );

  const rangeOptions: readonly OptionItem<TrendsRange>[] =
    TRENDS_RANGE_OPTIONS.map((option) => ({
      value: option.value,
      label: t(`rangeOptions.${option.value}`),
    }));

  const modeOptions: readonly OptionItem<TrendsMode>[] =
    TRENDS_MODE_OPTIONS.map((option) => ({
      value: option.value,
      label: t(`modeOptions.${option.value}`),
    }));

  function navigate(nextRange: TrendsRange, nextMode: TrendsMode) {
    const href = buildTrendsHref({
      range: nextRange,
      mode: nextMode,
      tzOffsetMinutes: new Date().getTimezoneOffset(),
    });
    startTransition(() => {
      setOptimisticQuery({ range: nextRange, mode: nextMode });
      router.push(href, { scroll: false });
    });
  }

  function handleRangeChange(nextRange: TrendsRange) {
    if (nextRange === optimisticQuery.range) return;
    navigate(nextRange, getDefaultTrendsMode(nextRange));
  }

  function handleModeChange(nextMode: TrendsMode) {
    if (nextMode === optimisticQuery.mode) return;
    navigate(optimisticQuery.range, nextMode);
  }

  return (
    <div
      aria-busy={isPending || undefined}
      className="rounded-xl border border-border bg-surface p-3.5 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-3 min-[460px]:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] min-[460px]:items-end">
        <SegmentedGroup
          legend={t("rangeLegend")}
          options={rangeOptions}
          value={optimisticQuery.range}
          onChange={handleRangeChange}
          columnsClass="grid-cols-4"
        />
        <SegmentedGroup
          legend={t("viewLegend")}
          options={modeOptions}
          value={optimisticQuery.mode}
          onChange={handleModeChange}
          columnsClass="grid-cols-2"
        />
      </div>
      {isPending && (
        <p role="status" className="mt-2 text-right text-[11px] text-muted">
          {t("updating")}
        </p>
      )}
    </div>
  );
}

/** Static fallback matching `TrendsControls` dimensions while search params resolve. */
export function TrendsControlsFallback() {
  return (
    <div
      aria-hidden="true"
      className="rounded-xl border border-border bg-surface p-3.5 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-3 min-[460px]:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-1.5">
          <div className="h-4 w-10 rounded bg-surface-subtle" />
          <div className="h-[34px] rounded-lg bg-surface-subtle" />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="h-4 w-8 rounded bg-surface-subtle" />
          <div className="h-[34px] rounded-lg bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}
