import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BP_STATUS_CLASS,
  BP_STATUS_LABEL,
  BP_STATUS_ORDER,
  BP_STATUS_RANGE,
  BP_THRESHOLDS,
  classifyBp,
} from "@/lib/bp/classify";

describe("classifyBp", () => {
  it("classifies low readings below 90/60", () => {
    assert.equal(classifyBp(89, 59), "low");
    assert.equal(classifyBp(89, 79), "low");
    assert.equal(classifyBp(119, 59), "low");
  });

  it("classifies normal readings between 90-119 / 60-79", () => {
    assert.equal(classifyBp(90, 60), "normal");
    assert.equal(classifyBp(110, 70), "normal");
    assert.equal(classifyBp(119, 79), "normal");
  });

  it("classifies elevated readings between 120-139 / 80-89", () => {
    assert.equal(classifyBp(120, 70), "elevated");
    assert.equal(classifyBp(115, 80), "elevated");
    assert.equal(classifyBp(139, 89), "elevated");
    // Elevated takes precedence over low diastolic/systolic.
    assert.equal(classifyBp(125, 55), "elevated");
  });

  it("classifies high readings between 140-179 / 90-119", () => {
    assert.equal(classifyBp(140, 80), "high");
    assert.equal(classifyBp(130, 90), "high");
    assert.equal(classifyBp(179, 119), "high");
    assert.equal(classifyBp(145, 55), "high");
  });

  it("classifies crisis readings at or above 180/120", () => {
    assert.equal(classifyBp(180, 90), "crisis");
    assert.equal(classifyBp(150, 120), "crisis");
    assert.equal(classifyBp(210, 130), "crisis");
  });

  it("defines labels, ranges, and classes for every ordered status", () => {
    assert.deepEqual(BP_STATUS_ORDER, [
      "low",
      "normal",
      "elevated",
      "high",
      "crisis",
    ]);
    for (const status of BP_STATUS_ORDER) {
      assert.ok(BP_STATUS_LABEL[status].length > 0);
      assert.ok(BP_STATUS_RANGE[status].length > 0);
      assert.ok(BP_STATUS_CLASS[status].length > 0);
    }
    assert.equal(BP_THRESHOLDS.high.systolic, 140);
    assert.equal(BP_THRESHOLDS.crisis.diastolic, 120);
  });
});
