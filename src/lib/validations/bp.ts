import { z } from "zod";
import {
  BP_IMAGE_MAX_BYTES,
  isAllowedBpImageFile,
  isUploadedFile,
} from "@/lib/bp/image";
import {
  BP_MEASURED_AT_ERROR_KEYS,
  getMeasuredAtRangeError,
} from "@/lib/bp/measured-at";

export const BP_VALIDATION_ERROR_KEYS = {
  invalidNumber: "invalidNumber",
  mustBeInteger: "mustBeInteger",
  systolicMin: "systolicMin",
  systolicMax: "systolicMax",
  diastolicMin: "diastolicMin",
  diastolicMax: "diastolicMax",
  pulseMin: "pulseMin",
  pulseMax: "pulseMax",
  systolicGreaterThanDiastolic: "systolicGreaterThanDiastolic",
  ...BP_MEASURED_AT_ERROR_KEYS,
  imageInvalid: "imageInvalid",
  imageTooLarge: "imageTooLarge",
  imageInvalidType: "imageInvalidType",
} as const;

export type BpValidationErrorKey =
  (typeof BP_VALIDATION_ERROR_KEYS)[keyof typeof BP_VALIDATION_ERROR_KEYS];

const BP_VALIDATION_ERROR_KEY_SET = new Set<string>(
  Object.values(BP_VALIDATION_ERROR_KEYS),
);

export function isBpValidationErrorKey(
  value: string,
): value is BpValidationErrorKey {
  return BP_VALIDATION_ERROR_KEY_SET.has(value);
}

export const bpFormSchema = z
  .object({
    systolic: z.coerce
      .number(BP_VALIDATION_ERROR_KEYS.invalidNumber)
      .int(BP_VALIDATION_ERROR_KEYS.mustBeInteger)
      .min(50, BP_VALIDATION_ERROR_KEYS.systolicMin)
      .max(300, BP_VALIDATION_ERROR_KEYS.systolicMax),
    diastolic: z.coerce
      .number(BP_VALIDATION_ERROR_KEYS.invalidNumber)
      .int(BP_VALIDATION_ERROR_KEYS.mustBeInteger)
      .min(30, BP_VALIDATION_ERROR_KEYS.diastolicMin)
      .max(200, BP_VALIDATION_ERROR_KEYS.diastolicMax),
    pulse: z.preprocess(
      (v) => (v === "" || v === null ? undefined : v),
      z.coerce
        .number(BP_VALIDATION_ERROR_KEYS.invalidNumber)
        .int(BP_VALIDATION_ERROR_KEYS.mustBeInteger)
        .min(30, BP_VALIDATION_ERROR_KEYS.pulseMin)
        .max(250, BP_VALIDATION_ERROR_KEYS.pulseMax)
        .optional(),
    ),
    measuredAt: z.preprocess(
      (v) => {
        if (v == null) return undefined;
        if (typeof v === "string" && v.trim() === "") return undefined;
        return typeof v === "string" ? v.trim() : v;
      },
      z.iso
        .datetime({ offset: true, error: BP_MEASURED_AT_ERROR_KEYS.invalid })
        .superRefine((value, ctx) => {
          const error = getMeasuredAtRangeError(Date.parse(value));
          if (error) {
            ctx.addIssue({ code: "custom", message: error });
          }
        })
        .optional(),
    ),
    image: z.preprocess(
      (v) => {
        if (v == null || v === "") return undefined;
        if (isUploadedFile(v) && v.size === 0) return undefined;
        return v;
      },
      z
        .custom<File>(isUploadedFile, BP_VALIDATION_ERROR_KEYS.imageInvalid)
        .refine((file) => file.size <= BP_IMAGE_MAX_BYTES, {
          message: BP_VALIDATION_ERROR_KEYS.imageTooLarge,
        })
        .refine((file) => isAllowedBpImageFile(file), {
          message: BP_VALIDATION_ERROR_KEYS.imageInvalidType,
        })
        .optional(),
    ),
    removeImage: z
      .preprocess((v) => v === "true" || v === true, z.boolean())
      .optional(),
  })
  .refine((data) => data.systolic > data.diastolic, {
    message: BP_VALIDATION_ERROR_KEYS.systolicGreaterThanDiastolic,
    path: ["systolic"],
  });

export type BpFormValues = z.infer<typeof bpFormSchema>;
