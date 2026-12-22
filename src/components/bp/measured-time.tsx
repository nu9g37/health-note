"use client";

import { useLocale } from "next-intl";
import { useSyncExternalStore } from "react";
import { getIntlLocale } from "@/i18n/config";
import {
  formatMeasuredDate,
  formatMeasuredDateTime,
  formatMeasuredTime,
} from "@/lib/bp/measured-at";

export type MeasuredTimeFormat = "date" | "time" | "datetime";

interface MeasuredTimeProps {
  value: string;
  format?: MeasuredTimeFormat;
  className?: string;
}

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const FORMATTERS: Record<
  MeasuredTimeFormat,
  (iso: string, locale: string) => string
> = {
  date: formatMeasuredDate,
  time: formatMeasuredTime,
  datetime: formatMeasuredDateTime,
};

/**
 * Renders a measured-at timestamp in the active app locale and browser timezone
 * only after hydration, preventing a UTC-to-local flash on SSR HTML.
 */
export function MeasuredTime({
  value,
  format = "datetime",
  className,
}: MeasuredTimeProps) {
  const intlLocale = getIntlLocale(useLocale());
  const isClient = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  return (
    <time dateTime={value} className={className}>
      {isClient ? FORMATTERS[format](value, intlLocale) : "\u00A0"}
    </time>
  );
}
