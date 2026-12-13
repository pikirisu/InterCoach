import { createHash } from "node:crypto";

import { Resume } from "../resume/resume.model.js";
import { Analysis } from "./analysis.model.js";
import {
  isValidObjectId,
  serializeAnalysis,
  serializeAnalysisSummary,
} from "./analysis.validation.js";
import {
  generateResumeAnalysis,
  getConfiguredAIModel,
} from "../../services/ai/ai.service.js";
import { AnalysisStatusEnum } from "../../utils/constants.js";
import {
  ANALYSIS_PROMPT_VERSION,
  ANALYSIS_RUBRIC_VERSION,
} from "../../utils/analysisRubric.js";
import { ApiError } from "../../utils/api-error.js";

const RESULT_FIELDS = [
  "overallScore",
  "scoreBand",
  "dimensions",
  "signals",
  "strengthDetails",
  "weaknessDetails",
  "strengths",
  "weaknesses",
  "recommendationDetails",
  "recommendations",
  "rubricVersion",
];

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

/**
 * Everything that determines what the model is asked. If two analyses share
 * this key, the second would send a byte-identical request, so it reuses the
 * first result instead: same resume text gives the same score, at no cost.
 * Changing the rubric, prompt or model changes the key, so tuning any of them
 * naturally invalidates old results.
 */
export const buildAnalysisCacheKey = ({ resumeText, model }) =>
  sha256(
    JSON.stringify({
      text: sha256(resumeText),
      rubric: ANALYSIS_RUBRIC_VERSION,
      prompt: ANALYSIS_PROMPT_VERSION,
      model,
    }),
  );

const assertValidObjectId = (value, entityName) => {
  if (!isValidObjectId(value)) {
    throw new ApiError(400, `Invalid ${entityName} id`);
  }
};

const assertResumeOwnership = (resume, userId) => {
  if (String(resume.user) !== String(userId)) {
    throw new ApiError(403, "Not authorized");
  }
};

const assertAnalysisOwnership = (analysis, userId) => {
  if (String(analysis.user) !== String(userId)) {
    throw new ApiError(403, "Not authorized");
  }
};

/**
 * @returns {Promise<{ analysis: object, reused: false | "same" | "copied" }>}
 *   "same": the cached analysis already belongs to this resume and is returned.
 *   "copied": identical text under another of the user's resumes (a re-upload);
 *   the result is copied so this resume gets its own history entry.
 */
export const createAnalysisForResume = async ({ resumeId, userId }) => {
  assertValidObjectId(resumeId, "resume");

  const resume = await Resume.findById(resumeId).select(
    "_id user extractedText",
  );

  if (!resume) {
    throw new ApiError(404, "Resume not found");
  }

  assertResumeOwnership(resume, userId);

  if (!resume.extractedText?.trim()) {
    throw new ApiError(400, "Resume content unavailable");
  }

  const model = getConfiguredAIModel();
  const cacheKey = buildAnalysisCacheKey({ resumeText: resume.extractedText, model });

  // Scoped to the user: results are never shared across accounts, even for
  // identical text.
  const cached = await Analysis.findOne({
    user: userId,
    cacheKey,
    status: AnalysisStatusEnum.COMPLETED,
  }).sort({ createdAt: -1 });

  if (cached) {
    if (String(cached.resume) === String(resume._id)) {
      return { analysis: cached, reused: "same" };
    }

    const source = cached.toObject();
    const copy = await Analysis.create({
      user: userId,
      resume: resume._id,
      status: AnalysisStatusEnum.COMPLETED,
      aiModel: cached.aiModel,
      promptVersion: cached.promptVersion,
      cacheKey,
      reusedFrom: cached._id,
      ...Object.fromEntries(RESULT_FIELDS.map((field) => [field, source[field]])),
    });

    return { analysis: copy, reused: "copied" };
  }

  const analysis = await Analysis.create({
    user: userId,
    resume: resume._id,
    status: AnalysisStatusEnum.PROCESSING,
    aiModel: model,
    promptVersion: ANALYSIS_PROMPT_VERSION,
    cacheKey,
  });

  try {
    const analysisPayload = await generateResumeAnalysis(resume.extractedText, {
      // Seeded by content, not by document id, so a re-upload of the same PDF
      // follows the same decoding path even before the cache is warm.
      seedSource: sha256(resume.extractedText),
    });

    for (const field of RESULT_FIELDS) {
      analysis[field] = analysisPayload[field];
    }

    analysis.status = AnalysisStatusEnum.COMPLETED;
    analysis.errorMessage = "";

    await analysis.save();

    return { analysis, reused: false };
  } catch (error) {
    analysis.status = AnalysisStatusEnum.FAILED;
    analysis.errorMessage = error.message || "Analysis generation failed";
    await analysis.save();

    throw new ApiError(500, "Failed to generate analysis", [], "", {
      analysis: serializeAnalysis(analysis),
    });
  }
};

export const getAnalysisForUser = async ({ analysisId, userId }) => {
  assertValidObjectId(analysisId, "analysis");

  const analysis = await Analysis.findById(analysisId);

  if (!analysis) {
    throw new ApiError(404, "Analysis not found");
  }

  assertAnalysisOwnership(analysis, userId);

  return analysis;
};

export const getResumeAnalysesForUser = async ({ resumeId, userId }) => {
  assertValidObjectId(resumeId, "resume");

  const resume = await Resume.findById(resumeId).select("_id user");

  if (!resume) {
    throw new ApiError(404, "Resume not found");
  }

  assertResumeOwnership(resume, userId);

  const analyses = await Analysis.find({
    resume: resume._id,
    user: userId,
  }).sort({ createdAt: -1 });

  return analyses;
};

/** Every analysis the user owns, newest first, in one query. */
export const getAnalysesForUser = async ({ userId }) =>
  Analysis.find({ user: userId })
    .sort({ createdAt: -1 })
    .select("_id resume status overallScore scoreBand rubricVersion createdAt updatedAt")
    .populate("resume", "_id originalFileName")
    .lean();

export const serializeAnalysisRecord = (analysis) =>
  serializeAnalysis(analysis);

export const serializeAnalysisSummaryRecord = (analysis) =>
  serializeAnalysisSummary(analysis);
