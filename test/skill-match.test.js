import assert from "node:assert/strict";
import test from "node:test";

import { computeMatchScore, resumeContainsSkill } from "../src/utils/skillMatch.js";

const RESUME = `Skills: C++, C#, Node.js, PostgreSQL, k8s, .NET Core.
I like to go hiking on weekends.
Used Express and REST APIs to build event-driven workers.`;

test("symbol-heavy skills match even though \\b cannot", () => {
  assert.equal(resumeContainsSkill(RESUME, "C++"), true);
  assert.equal(resumeContainsSkill(RESUME, "C#"), true);
  assert.equal(resumeContainsSkill(RESUME, ".NET"), true);
});

test("a short skill does not match inside a longer one", () => {
  assert.equal(resumeContainsSkill(RESUME, "C"), false, "C must not match C++ or C#");
  assert.equal(resumeContainsSkill(RESUME, "JS"), false, "JS must not match Node.js");
  assert.equal(resumeContainsSkill("javascript developer", "Java"), false);
});

test("aliases match in both directions", () => {
  assert.equal(resumeContainsSkill(RESUME, "NodeJS"), true);
  assert.equal(resumeContainsSkill(RESUME, "Postgres"), true);
  assert.equal(resumeContainsSkill(RESUME, "Kubernetes"), true);
  assert.equal(resumeContainsSkill("Wrote services in Golang", "Go"), true);
});

test("common English words only count with technology casing", () => {
  assert.equal(resumeContainsSkill(RESUME, "Go"), false, "'go hiking' is not Go");
  assert.equal(resumeContainsSkill("Backend in Go and Rust", "Go"), true);
  assert.equal(resumeContainsSkill(RESUME, "Express"), true);
  assert.equal(resumeContainsSkill("express interest in roles", "Express"), false);
  assert.equal(resumeContainsSkill("Languages: C, Python", "C"), true);
});

test("multi-word skills tolerate hyphens and spacing", () => {
  assert.equal(resumeContainsSkill(RESUME, "event driven"), true);
  assert.equal(resumeContainsSkill(RESUME, "React Native"), false);
});

test("match score weights must-haves 70 and nice-to-haves 30", () => {
  const result = computeMatchScore({
    mustHaveSkills: ["C++", "Node.js", "Rust", "Postgres"],
    niceToHaveSkills: ["Kubernetes", "Go"],
    resumeText: RESUME,
  });

  // Kubernetes matches via "k8s"; Go does not ("go hiking").
  // 3/4 * 70 + 1/2 * 30 = 67.5 -> 68
  assert.equal(result.matchScore, 68);
  assert.deepEqual(result.requirementBreakdown.mustHave, {
    matched: ["C++", "Node.js", "Postgres"],
    missing: ["Rust"],
  });
  assert.deepEqual(result.missingSkills, ["Rust", "Go"]);
});

test("duplicate requirements count once", () => {
  const result = computeMatchScore({
    mustHaveSkills: ["Node.js", "NodeJS", "node.js"],
    resumeText: RESUME,
  });

  assert.deepEqual(result.matchedSkills, ["Node.js"]);
  assert.equal(result.matchScore, 100);
});
