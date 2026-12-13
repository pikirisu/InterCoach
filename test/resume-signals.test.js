import assert from "node:assert/strict";
import test from "node:test";

import { normalizeAnalysisPayload } from "../src/modules/analysis/analysis.validation.js";
import { ANALYSIS_DIMENSIONS } from "../src/utils/analysisRubric.js";
import { applySignalCaps, computeResumeSignals } from "../src/utils/resumeSignals.js";

const DUTY_RESUME = `Sam Example
SUMMARY
Hardworking team player and fast learner passionate about technology.

EXPERIENCE
Software Engineer (2020 - 2024)
- Worked on backend APIs for the payments team
- Responsible for maintaining the MongoDB database
- Helped the team with various release tasks
- Participated in code reviews and sprint planning
- Cut report generation time from 40 minutes to 6 minutes
`;

test("signals count bullets, numbered bullets and stock phrases", () => {
  const signals = computeResumeSignals(DUTY_RESUME);

  assert.equal(signals.bulletCount, 5);
  // Years in a heading are not a quantified bullet; "40 minutes" is.
  assert.equal(signals.quantifiedBulletCount, 1);
  assert.deepEqual(signals.clichesFound, ["team player", "hardworking", "passionate about", "fast learner"]);
});

test("caps only lower a level, and explain why", () => {
  const signals = { bulletCount: 10, quantifiedBulletCount: 1, clichesFound: [] };

  const lowered = applySignalCaps({ impact: "exceptional" }, signals);
  assert.equal(lowered.levels.impact, "adequate");
  assert.match(lowered.adjustments.impact.reason, /1 of 10 bullets \(10%\)/);

  const untouched = applySignalCaps({ impact: "weak" }, signals);
  assert.equal(untouched.levels.impact, "weak");
  assert.deepEqual(untouched.adjustments, {});
});

test("too few bullets means no impact cap", () => {
  const signals = { bulletCount: 3, quantifiedBulletCount: 0, clichesFound: [] };
  assert.deepEqual(applySignalCaps({ impact: "exceptional" }, signals).adjustments, {});
});

test("one stock phrase blocks exceptional, three block strong", () => {
  assert.equal(
    applySignalCaps({ signalQuality: "exceptional" }, { bulletCount: 0, quantifiedBulletCount: 0, clichesFound: ["synergy"] })
      .levels.signalQuality,
    "strong",
  );
  assert.equal(
    applySignalCaps(
      { signalQuality: "strong" },
      { bulletCount: 0, quantifiedBulletCount: 0, clichesFound: ["a", "b", "c"] },
    ).levels.signalQuality,
    "adequate",
  );
});

test("a capped level changes the computed score and is recorded on the dimension", () => {
  const strength = {
    observation: "Has one measured result.",
    evidenceType: "quote",
    evidenceText: "Cut report generation time from 40 minutes",
    impact: "Shows a real outcome.",
  };
  const dimensions = Object.fromEntries(
    ANALYSIS_DIMENSIONS.map((dimension) => [dimension.key, { level: "strong", strength, weakness: null }]),
  );

  const result = normalizeAnalysisPayload({ dimensions, recommendations: [] }, { resumeText: DUTY_RESUME });
  const impact = result.dimensions.find((dimension) => dimension.key === "impact");
  const signalQuality = result.dimensions.find((dimension) => dimension.key === "signalQuality");

  assert.equal(impact.level, "adequate");
  assert.deepEqual(
    { from: impact.adjustment.from, to: impact.adjustment.to },
    { from: "strong", to: "adequate" },
  );
  assert.equal(signalQuality.level, "adequate");

  // All strong would be 67; impact and signal quality each drop one step:
  // 67 - 25/3 - 10/3 = 55.
  assert.equal(result.overallScore, 55);
  assert.equal(result.signals.bulletCount, 5);
  // A cap is a code decision, not a model failure, so nothing is rejected for it.
  assert.equal(result.rejectedFindings.some((message) => message.includes("no usable weakness")), false);
});
