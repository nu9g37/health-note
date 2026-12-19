"use client";

import { useSyncExternalStore } from "react";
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

const FORMATTERS: Record<MeasuredTimeFormat, (iso: string) => string> = {
  date: formatMeasuredDate,
  time: formatMeasuredTime,
  datetime: formatMeasuredDateTime,
};

/**
 * Renders a measured-at timestamp in the browser's locale and timezone only
 * after hydration, preventing a UTC-to-local flash on SSR HTML.
 */
export function MeasuredTime({
  value,
  format = "datetime",
  className,
}: MeasuredTimeProps) {
  const isClient = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  return (
    <time dateTime={value} className={className}>
      {isClient ? FORMATTERS[format](value) : "\u00A0"}
    </time>
  );
}
