import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BP_IMAGE_MAX_BYTES } from "@/lib/bp/image";
import {
  BP_MEASURED_AT_ERROR_KEYS,
  BP_MEASURED_AT_MIN_MS,
  getMeasuredAtRangeError,
} from "@/lib/bp/measured-at";
import { BP_VALIDATION_ERROR_KEYS, bpFormSchema } from "@/lib/validations/bp";

describe("getMeasuredAtRangeError", () => {
  const fixedNow = Date.UTC(2026, 11, 19, 12, 0, 0);

  it("accepts timestamps within [1900-01-01 UTC, now]", () => {
    assert.equal(getMeasuredAtRangeError(BP_MEASURED_AT_MIN_MS, fixedNow), null);
    assert.equal(getMeasuredAtRangeError(fixedNow, fixedNow), null);
  });

  it("rejects non-finite, too-old, and future timestamps", () => {
    assert.equal(
      getMeasuredAtRangeError(Number.NaN, fixedNow),
      BP_MEASURED_AT_ERROR_KEYS.invalid,
    );
    assert.equal(
      getMeasuredAtRangeError(BP_MEASURED_AT_MIN_MS - 1, fixedNow),
      BP_MEASURED_AT_ERROR_KEYS.tooOld,
    );
    assert.equal(
      getMeasuredAtRangeError(fixedNow + 1, fixedNow),
      BP_MEASURED_AT_ERROR_KEYS.future,
    );
  });
});

describe("bpFormSchema", () => {
  it("accepts and coerces valid string inputs with optional pulse omitted", () => {
    const result = bpFormSchema.safeParse({
      systolic: "120",
      diastolic: "80",
      pulse: "",
      measuredAt: "  ",
      removeImage: "false",
    });

    assert.equal(result.success, true);
    if (!result.success) return;
    assert.equal(result.data.systolic, 120);
    assert.equal(result.data.diastolic, 80);
    assert.equal(result.data.pulse, undefined);
    assert.equal(result.data.measuredAt, undefined);
    assert.equal(result.data.removeImage, false);
  });

  it("accepts valid pulse, ISO measuredAt with offset, and removeImage=true", () => {
    const result = bpFormSchema.safeParse({
      systolic: 118,
      diastolic: 76,
      pulse: "68",
      measuredAt: "2025-05-01T08:30:00+07:00",
      removeImage: "true",
    });

    assert.equal(result.success, true);
    if (!result.success) return;
    assert.equal(result.data.pulse, 68);
    assert.equal(result.data.measuredAt, "2025-05-01T08:30:00+07:00");
    assert.equal(result.data.removeImage, true);
  });

  it("rejects systolic <= diastolic", () => {
    const equal = bpFormSchema.safeParse({ systolic: 100, diastolic: 100 });
    assert.equal(equal.success, false);
    if (!equal.success) {
      assert.equal(
        equal.error.issues[0].message,
        BP_VALIDATION_ERROR_KEYS.systolicGreaterThanDiastolic,
      );
    }

    const lower = bpFormSchema.safeParse({ systolic: 80, diastolic: 120 });
    assert.equal(lower.success, false);
  });

  it("rejects out-of-range and non-integer readings", () => {
    assert.equal(
      bpFormSchema.safeParse({ systolic: 49, diastolic: 40 }).success,
      false,
    );
    assert.equal(
      bpFormSchema.safeParse({ systolic: 301, diastolic: 80 }).success,
      false,
    );
    assert.equal(
      bpFormSchema.safeParse({ systolic: 120, diastolic: 29 }).success,
      false,
    );
    assert.equal(
      bpFormSchema.safeParse({ systolic: 120.5, diastolic: 80 }).success,
      false,
    );
    assert.equal(
      bpFormSchema.safeParse({ systolic: 120, diastolic: 80, pulse: 29 })
        .success,
      false,
    );
    assert.equal(
      bpFormSchema.safeParse({ systolic: 120, diastolic: 80, pulse: 251 })
        .success,
      false,
    );
  });

  it("rejects invalid, too-old, and future measuredAt values", () => {
    assert.equal(
      bpFormSchema.safeParse({
        systolic: 120,
        diastolic: 80,
        measuredAt: "2025-05-01T08:30",
      }).success,
      false,
    );
    assert.equal(
      bpFormSchema.safeParse({
        systolic: 120,
        diastolic: 80,
        measuredAt: "1899-12-31T23:59:59.000Z",
      }).success,
      false,
    );

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    assert.equal(
      bpFormSchema.safeParse({
        systolic: 120,
        diastolic: 80,
        measuredAt: tomorrow,
      }).success,
      false,
    );
  });

  it("validates uploaded image files", () => {
    const validJpeg = new File([new Uint8Array([1, 2, 3])], "bp.jpg", {
      type: "image/jpeg",
    });
    assert.equal(
      bpFormSchema.safeParse({
        systolic: 120,
        diastolic: 80,
        image: validJpeg,
      }).success,
      true,
    );

    const emptyFile = new File([], "empty.jpg", { type: "image/jpeg" });
    const emptyResult = bpFormSchema.safeParse({
      systolic: 120,
      diastolic: 80,
      image: emptyFile,
    });
    assert.equal(emptyResult.success, true);
    if (emptyResult.success) {
      assert.equal(emptyResult.data.image, undefined);
    }

    const tooLarge = new File(
      [new Uint8Array(BP_IMAGE_MAX_BYTES + 1)],
      "big.png",
      { type: "image/png" },
    );
    assert.equal(
      bpFormSchema.safeParse({
        systolic: 120,
        diastolic: 80,
        image: tooLarge,
      }).success,
      false,
    );

    const badType = new File([new Uint8Array([1])], "doc.pdf", {
      type: "application/pdf",
    });
    assert.equal(
      bpFormSchema.safeParse({
        systolic: 120,
        diastolic: 80,
        image: badType,
      }).success,
      false,
    );

    const heicByExt = new File([new Uint8Array([1])], "photo.heic", {
      type: "",
    });
    assert.equal(
      bpFormSchema.safeParse({
        systolic: 120,
        diastolic: 80,
        image: heicByExt,
      }).success,
      true,
    );
  });
});
