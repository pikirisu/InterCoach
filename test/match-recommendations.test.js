import assert from "node:assert/strict";
import test from "node:test";

import { buildAnalysisCacheKey } from "../src/modules/analysis/analysis.service.js";
import { normalizeMatchRecommendationsPayload } from "../src/modules/match/match.validation.js";

const RESUME = `EXPERIENCE
- Built REST services in Node.js and Express for shipment tracking
- Migrated nightly batch jobs to event-driven workers`;

const BREAKDOWN = {
  mustHave: { matched: ["Node.js"], missing: ["System Design", "Kafka"] },
  niceToHave: { matched: [], missing: ["gRPC"] },
};

const normalize = (recommendations) =>
  normalizeMatchRecommendationsPayload({ recommendations }, { resumeText: RESUME, requirementBreakdown: BREAKDOWN });

test("match advice is ranked must-have first, in job-description order", () => {
  const result = normalize([
    { skill: "gRPC", action: "Name gRPC if used.", anchorText: "Built REST services in Node.js", rewrite: "" },
    { skill: "kafka", action: "Say what the workers consumed.", anchorText: "event-driven workers", rewrite: "" },
    { skill: "System Design", action: "Add a design bullet.", anchorText: "", rewrite: "Designed [X]." },
  ]);

  assert.deepEqual(
    result.recommendationDetails.map((item) => [item.skill, item.requirement]),
    [
      ["System Design", "mustHave"],
      ["Kafka", "mustHave"],
      ["gRPC", "niceToHave"],
    ],
  );
  // The skill is reported as the job description spelled it, not as the model did.
  assert.equal(result.recommendationDetails[1].skill, "Kafka");
  assert.deepEqual(result.recommendations, result.recommendationDetails.map((item) => item.action));
});

test("advice for a skill that is not missing is discarded", () => {
  const result = normalize([{ skill: "Node.js", action: "Mention Node.js more.", anchorText: "" }]);

  assert.equal(result.recommendationDetails.length, 0);
  assert.match(result.rejected[0], /not one of the missing skills/);
});

test("advice anchored to a line that is not in the resume is discarded", () => {
  const result = normalize([{ skill: "Kafka", action: "Extend it.", anchorText: "Led the Kafka migration team" }]);

  assert.equal(result.recommendationDetails.length, 0);
  assert.match(result.rejected[0], /anchor quote not found/);
});

test("free-text strings and repeats are discarded", () => {
  const result = normalize([
    "Add Kafka to your resume",
    { skill: "Kafka", action: "First.", anchorText: "" },
    { skill: "KAFKA", action: "Second.", anchorText: "" },
  ]);

  assert.deepEqual(result.recommendationDetails.map((item) => item.action), ["First."]);
  assert.equal(result.rejected.length, 2);
});

test("cache key is stable for identical input and changes with text or model", () => {
  const base = buildAnalysisCacheKey({ resumeText: "Same text", model: "gpt-4.1-mini" });

  assert.equal(buildAnalysisCacheKey({ resumeText: "Same text", model: "gpt-4.1-mini" }), base);
  assert.notEqual(buildAnalysisCacheKey({ resumeText: "Same text.", model: "gpt-4.1-mini" }), base);
  assert.notEqual(buildAnalysisCacheKey({ resumeText: "Same text", model: "gemini-2.5-flash" }), base);
  assert.match(base, /^[0-9a-f]{64}$/);
});
