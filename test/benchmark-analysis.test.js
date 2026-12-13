import assert from "node:assert/strict";
import test from "node:test";

import {
  estimateCostUsd,
  summarizeBenchmark,
  summarizeResumeRuns,
} from "../scripts/benchmark-analysis.js";
import { generateResumeAnalysis } from "../src/services/ai/ai.service.js";

const RATES = { input: 0.4, cachedInput: 0.1, output: 1.6 };

const completedRun = ({ score = 70, impact = "strong", evidence = ["cut latency by half"] } = {}) => ({
  resumeId: "resume-a",
  ok: true,
  overallScore: score,
  levels: { impact, structure: "adequate" },
  strengthDetails: evidence.map((evidenceText) => ({ evidenceText })),
  weaknessDetails: [],
  rejectedFindings: [],
});

const stubProvider = (t, { provider, body, status = 200 }) => {
  const originalEnv = {
    AI_PROVIDER: process.env.AI_PROVIDER,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  };

  process.env.AI_PROVIDER = provider;
  process.env.OPENAI_API_KEY = "test-key";
  process.env.GEMINI_API_KEY = "test-key";

  t.after(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify(body), { status }),
  );
};

test("cost charges cached input at the cached rate", () => {
  const cost = estimateCostUsd(
    { inputTokens: 1_000_000, cachedInputTokens: 250_000, outputTokens: 500_000 },
    RATES,
  );

  assert.equal(cost.toFixed(4), "1.1250");
});

test("cost with no cached input charges all input at the full rate", () => {
  const cost = estimateCostUsd(
    { inputTokens: 2_000, cachedInputTokens: 0, outputTokens: 1_000 },
    RATES,
  );

  assert.equal(cost.toFixed(4), "0.0024");
});

test("resume summary reports score spread and the dimensions that moved", () => {
  const summary = summarizeResumeRuns([
    completedRun({ score: 70, impact: "strong" }),
    completedRun({ score: 64, impact: "adequate" }),
    completedRun({ score: 70, impact: "strong" }),
  ]);

  assert.deepEqual(summary.scores, [70, 64, 70]);
  assert.equal(summary.scoreSpread, 6);
  assert.deepEqual(summary.changedDimensions, ["impact"]);
});

test("resume summary measures how much evidence repeats between runs", () => {
  const identical = summarizeResumeRuns([completedRun(), completedRun()]);
  const partial = summarizeResumeRuns([
    completedRun({ evidence: ["cut latency by half", "led a team of four"] }),
    completedRun({ evidence: ["cut latency by half", "shipped three services"] }),
  ]);

  assert.equal(identical.findingOverlap, 1);
  assert.equal(partial.findingOverlap.toFixed(2), "0.33");
});

test("resume summary leaves failed runs out of the score spread", () => {
  const summary = summarizeResumeRuns([
    completedRun({ score: 70 }),
    { resumeId: "resume-a", ok: false, error: "provider failed" },
  ]);

  assert.deepEqual(summary.scores, [70]);
  assert.equal(summary.scoreSpread, 0);
  assert.equal(summary.failedRuns, 1);
});

test("benchmark summary counts a billed failure as spend, and an unbilled one as none", () => {
  const usage = { inputTokens: 100, cachedInputTokens: 0, outputTokens: 50 };
  const summary = summarizeBenchmark([
    { ...completedRun(), usage, costUsd: 0.002, costWithoutCachingUsd: 0.003, latencyMs: 1000 },
    { resumeId: "resume-a", ok: false, usage, costUsd: 0.001, costWithoutCachingUsd: 0.001, latencyMs: 2000 },
    { resumeId: "resume-a", ok: false, usage: null, costUsd: 0, costWithoutCachingUsd: 0, latencyMs: 500 },
  ]);

  assert.equal(summary.calls, 3);
  assert.equal(summary.failedCalls, 2);
  assert.equal(summary.billedCalls, 2);
  assert.equal(summary.costUsd.total.toFixed(4), "0.0030");
  assert.equal(summary.costUsd.average.toFixed(4), "0.0015");
  assert.equal(summary.costUsd.maxWithoutCaching, 0.003);
  assert.equal(summary.latencyMs.max, 2000);
});

test("OpenAI usage is reported even when the response then fails validation", async (t) => {
  stubProvider(t, {
    provider: "openai",
    body: {
      model: "gpt-4.1-mini-snapshot",
      usage: {
        prompt_tokens: 2400,
        prompt_tokens_details: { cached_tokens: 1536 },
        completion_tokens: 900,
      },
      choices: [{ message: { content: "{}" } }],
    },
  });

  let usage = null;

  await assert.rejects(
    generateResumeAnalysis("Resume text", {
      onUsage: (reportedUsage) => {
        usage = reportedUsage;
      },
    }),
    /dimensions must be an object/,
  );

  assert.deepEqual(usage, {
    model: "gpt-4.1-mini-snapshot",
    inputTokens: 2400,
    cachedInputTokens: 1536,
    outputTokens: 900,
  });
});

test("Gemini usage counts thinking tokens as output", async (t) => {
  stubProvider(t, {
    provider: "gemini",
    body: {
      usageMetadata: {
        promptTokenCount: 2400,
        cachedContentTokenCount: 1000,
        candidatesTokenCount: 900,
        thoughtsTokenCount: 300,
      },
      candidates: [{ content: { parts: [{ text: "{}" }] } }],
    },
  });

  let usage = null;

  await assert.rejects(
    generateResumeAnalysis("Resume text", {
      onUsage: (reportedUsage) => {
        usage = reportedUsage;
      },
    }),
    /dimensions must be an object/,
  );

  assert.equal(usage.inputTokens, 2400);
  assert.equal(usage.cachedInputTokens, 1000);
  assert.equal(usage.outputTokens, 1200);
});

test("a rejected provider request reports no usage", async (t) => {
  stubProvider(t, {
    provider: "openai",
    status: 401,
    body: { error: { message: "Incorrect API key" } },
  });

  let usage = null;

  await assert.rejects(
    generateResumeAnalysis("Resume text", {
      onUsage: (reportedUsage) => {
        usage = reportedUsage;
      },
    }),
    /Incorrect API key/,
  );

  assert.equal(usage, null);
});
