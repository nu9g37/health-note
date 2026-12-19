export const BP_THRESHOLDS = {
  low: { systolic: 90, diastolic: 60 },
  elevated: { systolic: 120, diastolic: 80 },
  high: { systolic: 140, diastolic: 90 },
  crisis: { systolic: 180, diastolic: 120 },
} as const;

export const BP_STATUS_ORDER = [
  "low",
  "normal",
  "elevated",
  "high",
  "crisis",
] as const;

export type BpStatus = (typeof BP_STATUS_ORDER)[number];

/** Classifies a reading into BP status categories using shared thresholds (Thai/ESC-style 140/90 hypertension). */
export function classifyBp(systolic: number, diastolic: number): BpStatus {
  if (
    systolic >= BP_THRESHOLDS.crisis.systolic ||
    diastolic >= BP_THRESHOLDS.crisis.diastolic
  ) {
    return "crisis";
  }
  if (
    systolic >= BP_THRESHOLDS.high.systolic ||
    diastolic >= BP_THRESHOLDS.high.diastolic
  ) {
    return "high";
  }
  if (
    systolic >= BP_THRESHOLDS.elevated.systolic ||
    diastolic >= BP_THRESHOLDS.elevated.diastolic
  ) {
    return "elevated";
  }
  if (
    systolic < BP_THRESHOLDS.low.systolic ||
    diastolic < BP_THRESHOLDS.low.diastolic
  ) {
    return "low";
  }
  return "normal";
}

export const BP_STATUS_LABEL: Record<BpStatus, string> = {
  low: "Low",
  normal: "Normal",
  elevated: "Elevated",
  high: "High",
  crisis: "Crisis",
};

export const BP_STATUS_RANGE: Record<BpStatus, string> = {
  low: `Low (SYS <${BP_THRESHOLDS.low.systolic} or DIA <${BP_THRESHOLDS.low.diastolic} mmHg)`,
  normal: `Normal (${BP_THRESHOLDS.low.systolic}\u2013${BP_THRESHOLDS.elevated.systolic - 1}/${BP_THRESHOLDS.low.diastolic}\u2013${BP_THRESHOLDS.elevated.diastolic - 1} mmHg)`,
  elevated: `Elevated (${BP_THRESHOLDS.elevated.systolic}\u2013${BP_THRESHOLDS.high.systolic - 1}/${BP_THRESHOLDS.elevated.diastolic}\u2013${BP_THRESHOLDS.high.diastolic - 1} mmHg)`,
  high: `High (${BP_THRESHOLDS.high.systolic}\u2013${BP_THRESHOLDS.crisis.systolic - 1}/${BP_THRESHOLDS.high.diastolic}\u2013${BP_THRESHOLDS.crisis.diastolic - 1} mmHg)`,
  crisis: `Hypertensive crisis (SYS \u2265${BP_THRESHOLDS.crisis.systolic} or DIA \u2265${BP_THRESHOLDS.crisis.diastolic} mmHg)`,
};

export const BP_STATUS_CLASS: Record<BpStatus, string> = {
  low: "border border-sky-500/45 bg-sky-100 text-sky-800 dark:border-sky-400/40 dark:bg-sky-400/15 dark:text-sky-300",
  normal:
    "border border-secondary/60 bg-secondary/20 text-secondary-text dark:border-secondary/45 dark:bg-secondary/15 dark:text-secondary",
  elevated:
    "border border-amber-400/60 bg-amber-100 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300",
  high: "border border-accent/45 bg-accent/15 text-accent-text dark:border-accent/45 dark:bg-accent/15 dark:text-accent",
  crisis:
    "border border-red-800/70 bg-red-700 text-white dark:border-red-400/60 dark:bg-red-600 dark:text-white",
};
