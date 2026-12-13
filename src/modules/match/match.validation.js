import mongoose from "mongoose";

import {
  MIN_RECOMMENDATION_QUOTE_WORDS,
  normalizeForEvidence,
  verifyEvidence,
} from "../../utils/evidence.js";

export const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

export const MAX_MATCH_RECOMMENDATIONS = 8;
const MAX_TEXT_LENGTH = 400;

const REQUIREMENT_ORDER = ["mustHave", "niceToHave"];

/**
 * Same treatment as analysis recommendations: the model's advice must name a
 * skill the code actually found missing, and any resume line it points at must
 * really be in the resume. Ordering is done here - must-haves first, then in the
 * order the job description listed them - so it is identical on every run.
 *
 * Unlike an analysis, a match whose advice is all discarded still succeeds: the
 * score and skill split are the product, the advice is a supplement.
 */
export const normalizeMatchRecommendationsPayload = (
  payload = {},
  { resumeText = "", requirementBreakdown } = {},
) => {
  const raw = Array.isArray(payload?.recommendations) ? payload.recommendations : [];
  const resumeTextNormalized = normalizeForEvidence(resumeText);
  const rejected = [];

  // skill (lowercase) -> { skill as the JD wrote it, requirement, position }
  const missing = new Map();

  for (const requirement of REQUIREMENT_ORDER) {
    (requirementBreakdown?.[requirement]?.missing ?? []).forEach((skill, index) => {
      const key = skill.trim().toLowerCase();

      if (!missing.has(key)) {
        missing.set(key, { skill, requirement, position: index });
      }
    });
  }

  const seen = new Set();
  const accepted = [];

  raw.forEach((item, index) => {
    const label = `recommendation[${index}]`;

    if (!item || typeof item !== "object" || Array.isArray(item)) {
      rejected.push(`${label}: not a structured recommendation`);
      return;
    }

    const key = String(item.skill ?? "").trim().toLowerCase();
    const target = missing.get(key);

    if (!target) {
      rejected.push(`${label}: "${item.skill}" is not one of the missing skills`);
      return;
    }

    if (seen.has(key)) {
      rejected.push(`${label}: repeats "${target.skill}"`);
      return;
    }

    const action = String(item.action ?? "").trim().slice(0, MAX_TEXT_LENGTH);

    if (!action) {
      rejected.push(`${label}: empty action`);
      return;
    }

    const anchorText = String(item.anchorText ?? "").trim();

    if (anchorText) {
      const verification = verifyEvidence({
        resumeTextNormalized,
        evidenceType: "quote",
        evidenceText: anchorText,
        minQuoteWords: MIN_RECOMMENDATION_QUOTE_WORDS,
      });

      // Pointing at a line that is not there is a fabrication, so the whole
      // recommendation goes, not just the anchor.
      if (!verification.ok) {
        rejected.push(`${label}: anchor ${verification.reason}`);
        return;
      }
    }

    seen.add(key);
    accepted.push({
      skill: target.skill,
      requirement: target.requirement,
      action,
      anchorText,
      rewrite: String(item.rewrite ?? "").trim().slice(0, MAX_TEXT_LENGTH),
      sort: [REQUIREMENT_ORDER.indexOf(target.requirement), target.position],
    });
  });

  accepted.sort((a, b) => a.sort[0] - b.sort[0] || a.sort[1] - b.sort[1]);

  const recommendationDetails = accepted
    .slice(0, MAX_MATCH_RECOMMENDATIONS)
    .map(({ sort, ...recommendation }) => recommendation);

  return {
    recommendationDetails,
    recommendations: recommendationDetails.map((item) => item.action),
    rejected,
  };
};

const serializeSplit = (split) => ({
  matched: [...(split?.matched ?? [])],
  missing: [...(split?.missing ?? [])],
});

export const serializeMatch = (match) => ({
  matchId: match._id,
  resumeId: match.resume,
  jobDescriptionId: match.jobDescription,
  status: match.status,
  matchScore: match.matchScore ?? null,
  matchedSkills: match.matchedSkills,
  missingSkills: match.missingSkills,
  // Null on matches created before the split was stored; clients fall back to
  // re-deriving it from the job description.
  requirementBreakdown: match.requirementBreakdown?.mustHave
    ? {
        mustHave: serializeSplit(match.requirementBreakdown.mustHave),
        niceToHave: serializeSplit(match.requirementBreakdown.niceToHave),
      }
    : null,
  recommendationDetails: (match.recommendationDetails ?? []).map((item) => ({
    skill: item.skill,
    requirement: item.requirement,
    action: item.action,
    anchorText: item.anchorText,
    rewrite: item.rewrite,
  })),
  recommendations: match.recommendations,
  aiModel: match.aiModel,
  errorMessage: match.errorMessage || null,
  createdAt: match.createdAt,
  updatedAt: match.updatedAt,
});

/** Row shape for account-wide lists, with the job title when populated. */
export const serializeMatchSummary = (match) => {
  const jobDescription =
    match.jobDescription && typeof match.jobDescription === "object" && "title" in match.jobDescription
      ? match.jobDescription
      : null;

  return {
    matchId: match._id,
    resumeId: match.resume,
    jobDescriptionId: jobDescription ? jobDescription._id : match.jobDescription,
    jobTitle: jobDescription ? jobDescription.title : null,
    status: match.status,
    matchScore: match.matchScore ?? null,
    createdAt: match.createdAt,
  };
};
