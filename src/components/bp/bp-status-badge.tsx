"use client";

import { useTranslations } from "next-intl";
import {
  BP_STATUS_CLASS,
  BP_STATUS_RANGE_VALUES,
  classifyBp,
} from "@/lib/bp/classify";

export function BpStatusBadge({
  systolic,
  diastolic,
}: {
  systolic: number;
  diastolic: number;
}) {
  const t = useTranslations("bpStatus");
  const status = classifyBp(systolic, diastolic);

  return (
    <span
      title={t(`ranges.${status}`, BP_STATUS_RANGE_VALUES)}
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs ${
        status === "crisis" ? "font-semibold" : "font-medium"
      } ${BP_STATUS_CLASS[status]}`}
    >
      {t(`labels.${status}`)}
    </span>
  );
}
