import { createHash } from "node:crypto";
import { appendFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import dotenv from "dotenv";

import { extractResumeText } from "../src/modules/resume/resume.service.js";
import {
  generateResumeAnalysis,
  getConfiguredAIModel,
} from "../src/services/ai/ai.service.js";
import {
  ANALYSIS_PROMPT_VERSION,
  ANALYSIS_RUBRIC_VERSION,
} from "../src/utils/analysisRubric.js";
import { normalizeForEvidence } from "../src/utils/evidence.js";

/**
 * Runs the real analysis code over a folder of PDFs and reports what each call
 * actually cost, how far scores move between runs of the same resume, and how
 * much model output the evidence check throws away.
 *
 * This makes paid API calls and writes nothing to the database. It lives outside
 * test/ so `npm test` and CI can never spend money. Reports quote resume text, so
 * the whole benchmarks/ folder is git-ignored and only totals should be shared.
 *
 * Usage: npm run benchmark:analysis -- --dir uploads/resumes --runs 5 --max-usd 0.25
 */

const DEFAULT_RESUME_DIR = "benchmarks/resumes";
const REPORT_DIR = "benchmarks/reports";

// USD per million tokens, taken from third-party price trackers on 2026-11-01.
// Check the provider's own pricing page before quoting a cost from this report.
const RATES_PER_MILLION = {
  "gpt-4.1-mini": { input: 0.4, cachedInput: 0.1, output: 1.6 },
  "gemini-2.5-flash": { input: 0.3, cachedInput: 0.03, output: 2.5 },
};

export const estimateCostUsd = (
  { inputTokens, cachedInputTokens, outputTokens },
  rates,
) =>
  ((inputTokens - cachedInputTokens) * rates.input +
    cachedInputTokens * rates.cachedInput +
    outputTokens * rates.output) /
  1_000_000;

const sum = (values) => values.reduce((total, value) => total + value, 0);

const average = (values) => (values.length ? sum(values) / values.length : null);

const largest = (values) => (values.length ? Math.max(...values) : null);

const getFindingEvidence = (run) =>
  new Set(
    [...run.strengthDetails, ...run.weaknessDetails].map((finding) =>
      normalizeForEvidence(finding.evidenceText),
    ),
  );

const getSetOverlap = (first, second) => {
  const union = new Set([...first, ...second]);

  if (!union.size) {
    return 1;
  }

  return [...first].filter((item) => second.has(item)).length / union.size;
};

const getAverageFindingOverlap = (runs) => {
  const evidenceSets = runs.map(getFindingEvidence);
  const overlaps = [];

  evidenceSets.forEach((evidence, index) => {
    evidenceSets.slice(index + 1).forEach((otherEvidence) => {
      overlaps.push(getSetOverlap(evidence, otherEvidence));
    });
  });

  return average(overlaps);
};

export const summarizeResumeRuns = (runs) => {
  const completedRuns = runs.filter((run) => run.ok);
  const scores = completedRuns.map((run) => run.overallScore);
  const dimensionKeys = Object.keys(completedRuns[0]?.levels ?? {});

  return {
    resumeId: runs[0].resumeId,
    runs: runs.length,
    failedRuns: runs.length - completedRuns.length,
    scores,
    scoreSpread: scores.length ? Math.max(...scores) - Math.min(...scores) : null,
    changedDimensions: dimensionKeys.filter(
      (key) => new Set(completedRuns.map((run) => run.levels[key])).size > 1,
    ),
    // 1 means every run cited exactly the same evidence, 0 means none in common.
    findingOverlap: getAverageFindingOverlap(completedRuns),
    averageRejectedItems: average(
      completedRuns.map((run) => run.rejectedFindings.length),
    ),
  };
};

export const summarizeBenchmark = (records) => {
  const billedRecords = records.filter((record) => record.usage);
  const costs = billedRecords.map((record) => record.costUsd);
  const uncachedCosts = billedRecords.map((record) => record.costWithoutCachingUsd);
  const usageOf = (field) => billedRecords.map((record) => record.usage[field]);
  const latencies = records.map((record) => record.latencyMs);
  const resumeIds = [...new Set(records.map((record) => record.resumeId))];

  return {
    calls: records.length,
    failedCalls: records.filter((record) => !record.ok).length,
    billedCalls: billedRecords.length,
    costUsd: {
      total: sum(costs),
      average: average(costs),
      max: largest(costs),
      averageWithoutCaching: average(uncachedCosts),
      maxWithoutCaching: largest(uncachedCosts),
    },
    tokens: {
      averageInput: average(usageOf("inputTokens")),
      averageCachedInput: average(usageOf("cachedInputTokens")),
      averageOutput: average(usageOf("outputTokens")),
      maxOutput: largest(usageOf("outputTokens")),
    },
    latencyMs: {
      average: average(latencies),
      max: largest(latencies),
    },
    resumes: resumeIds.map((resumeId) =>
      summarizeResumeRuns(records.filter((record) => record.resumeId === resumeId)),
    ),
  };
};

const parseOptions = () => {
  const { values } = parseArgs({
    options: {
      dir: { type: "string", default: DEFAULT_RESUME_DIR },
      runs: { type: "string", default: "3" },
      limit: { type: "string" },
      "max-usd": { type: "string", default: "1" },
    },
  });

  const runs = Number(values.runs);
  const limit = values.limit === undefined ? Infinity : Number(values.limit);
  const maxUsd = Number(values["max-usd"]);

  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error("--runs must be a positive integer");
  }

  if (limit !== Infinity && (!Number.isInteger(limit) || limit < 1)) {
    throw new Error("--limit must be a positive integer");
  }

  if (!(maxUsd > 0)) {
    throw new Error("--max-usd must be greater than 0");
  }

  return { dir: values.dir, runs, limit, maxUsd };
};

const loadResumes = async (dir, limit) => {
  const fileNames = (await readdir(dir))
    .filter((fileName) => fileName.toLowerCase().endsWith(".pdf"))
    .sort();

  // Identified by content hash, so duplicates only run once and resume file
  // names, which often contain a person's name, never reach the report.
  const filePathsById = new Map();

  for (const fileName of fileNames) {
    const filePath = path.join(dir, fileName);
    const id = createHash("sha256")
      .update(await readFile(filePath))
      .digest("hex")
      .slice(0, 8);

    if (!filePathsById.has(id)) {
      filePathsById.set(id, filePath);
    }
  }

  const resumes = [];
  let unreadableCount = 0;

  for (const [id, filePath] of filePathsById) {
    if (resumes.length >= limit) {
      break;
    }

    const text = await extractResumeText(filePath).catch(() => "");

    if (text) {
      resumes.push({ id, text });
    } else {
      unreadableCount += 1;
    }
  }

  return {
    resumes,
    fileCount: fileNames.length,
    distinctCount: filePathsById.size,
    unreadableCount,
  };
};

const runAnalysis = async ({ resume, run, rates }) => {
  const record = { resumeId: resume.id, run, ok: false };
  const startedAt = performance.now();
  let usage = null;

  try {
    const analysis = await generateResumeAnalysis(resume.text, {
      // One seed per resume, matching a re-analysis of the same stored resume.
      seedSource: resume.id,
      onUsage: (reportedUsage) => {
        usage = reportedUsage;
      },
    });

    Object.assign(record, {
      ok: true,
      overallScore: analysis.overallScore,
      scoreBand: analysis.scoreBand,
      levels: Object.fromEntries(
        analysis.dimensions.map((dimension) => [dimension.key, dimension.level]),
      ),
      strengthDetails: analysis.strengthDetails,
      weaknessDetails: analysis.weaknessDetails,
      recommendationDetails: analysis.recommendationDetails,
      rejectedFindings: analysis.rejectedFindings,
    });
  } catch (error) {
    record.error = error.message;
  }

  return {
    ...record,
    latencyMs: Math.round(performance.now() - startedAt),
    usage,
    costUsd: usage ? estimateCostUsd(usage, rates) : 0,
    costWithoutCachingUsd: usage
      ? estimateCostUsd({ ...usage, cachedInputTokens: 0 }, rates)
      : 0,
  };
};

const formatUsd = (value) => (value === null ? "n/a" : `$${value.toFixed(4)}`);

const printSummary = (summary) => {
  const { costUsd, tokens, latencyMs } = summary;

  console.log(`\nCalls: ${summary.calls} (${summary.failedCalls} failed)`);
  console.log(
    `Cost per call: average ${formatUsd(costUsd.average)}, max ${formatUsd(costUsd.max)}, total ${formatUsd(costUsd.total)}`,
  );
  console.log(
    `Cost per call without prompt caching: average ${formatUsd(costUsd.averageWithoutCaching)}, max ${formatUsd(costUsd.maxWithoutCaching)}`,
  );
  console.log(
    `Tokens per call: ${Math.round(tokens.averageInput ?? 0)} input (${Math.round(tokens.averageCachedInput ?? 0)} cached), ${Math.round(tokens.averageOutput ?? 0)} output, max output ${tokens.maxOutput ?? 0}`,
  );
  console.log(
    `Time per call: average ${((latencyMs.average ?? 0) / 1000).toFixed(1)}s, max ${((latencyMs.max ?? 0) / 1000).toFixed(1)}s`,
  );

  console.log("\nPer resume:");

  for (const resume of summary.resumes) {
    console.log(
      `${resume.resumeId}: scores [${resume.scores.join(", ")}], spread ${resume.scoreSpread ?? "n/a"}, ` +
        `levels changed in [${resume.changedDimensions.join(", ")}], ` +
        `finding overlap ${resume.findingOverlap === null ? "n/a" : `${Math.round(resume.findingOverlap * 100)}%`}, ` +
        `rejected items per run ${resume.averageRejectedItems?.toFixed(1) ?? "n/a"}, failed runs ${resume.failedRuns}`,
    );
  }
};

const main = async () => {
  dotenv.config({ path: "./.env", quiet: true });

  const { dir, runs, limit, maxUsd } = parseOptions();
  const model = getConfiguredAIModel();
  const rates = RATES_PER_MILLION[model];

  // Without rates the spending limit below could not be enforced.
  if (!rates) {
    throw new Error(`No rates for model "${model}". Add them to RATES_PER_MILLION.`);
  }

  const { resumes, fileCount, distinctCount, unreadableCount } = await loadResumes(dir, limit);

  if (!resumes.length) {
    throw new Error(`No readable PDF resumes found in ${dir}`);
  }

  const plannedRuns = resumes.flatMap((resume) =>
    Array.from({ length: runs }, (_, index) => ({ resume, run: index + 1 })),
  );

  console.log(
    `${fileCount} PDFs, ${distinctCount} distinct, ${unreadableCount} unreadable. ` +
      `Running ${resumes.length} resumes x ${runs} runs = ${plannedRuns.length} calls on ${model}, ` +
      `stopping at ${formatUsd(maxUsd)}.`,
  );

  await mkdir(REPORT_DIR, { recursive: true });

  const startedAt = new Date().toISOString();
  const reportBase = path.join(
    REPORT_DIR,
    `analysis-${startedAt.replace(/[:.]/g, "-")}`,
  );
  const records = [];
  let spentUsd = 0;
  let stoppedAtLimit = false;

  for (const { resume, run } of plannedRuns) {
    if (spentUsd >= maxUsd) {
      stoppedAtLimit = true;
      break;
    }

    const record = await runAnalysis({ resume, run, rates });

    records.push(record);
    spentUsd += record.costUsd;

    // Written per call so an interrupted run still keeps what it paid for.
    await appendFile(`${reportBase}.jsonl`, `${JSON.stringify(record)}\n`);

    console.log(
      `[${records.length}/${plannedRuns.length}] ${resume.id} run ${run}: ` +
        (record.ok ? `score ${record.overallScore}` : `failed: ${record.error.slice(0, 120)}`) +
        `, ${formatUsd(record.costUsd)}, ${(record.latencyMs / 1000).toFixed(1)}s`,
    );
  }

  const summary = summarizeBenchmark(records);

  await writeFile(
    `${reportBase}.summary.json`,
    JSON.stringify(
      {
        startedAt,
        model,
        promptVersion: ANALYSIS_PROMPT_VERSION,
        rubricVersion: ANALYSIS_RUBRIC_VERSION,
        ratesPerMillion: rates,
        runsPerResume: runs,
        stoppedAtLimit,
        ...summary,
      },
      null,
      2,
    ),
  );

  printSummary(summary);

  if (stoppedAtLimit) {
    console.log(`\nStopped early: reached the ${formatUsd(maxUsd)} limit.`);
  }

  console.log(`\nReport: ${reportBase}.summary.json`);

  if (summary.failedCalls === summary.calls) {
    process.exitCode = 1;
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
