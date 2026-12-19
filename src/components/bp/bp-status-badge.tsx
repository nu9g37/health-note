import {
  BP_STATUS_CLASS,
  BP_STATUS_LABEL,
  BP_STATUS_RANGE,
  classifyBp,
} from "@/lib/bp/classify";

export function BpStatusBadge({
  systolic,
  diastolic,
}: {
  systolic: number;
  diastolic: number;
}) {
  const status = classifyBp(systolic, diastolic);
  return (
    <span
      title={BP_STATUS_RANGE[status]}
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs ${
        status === "crisis" ? "font-semibold" : "font-medium"
      } ${BP_STATUS_CLASS[status]}`}
    >
      {BP_STATUS_LABEL[status]}
    </span>
  );
}
