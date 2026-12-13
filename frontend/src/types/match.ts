export type MatchStatus = "processing" | "completed" | "failed";

export interface SkillSplit {
  matched: string[];
  missing: string[];
}

export type RequirementKind = "mustHave" | "niceToHave";

export interface MatchRecommendation {
  /** One of the missing skills, spelled as the job description spells it. */
  skill: string;
  requirement: RequirementKind;
  action: string;
  /** Verbatim resume line to extend; empty when a new line is needed. */
  anchorText: string;
  rewrite: string;
}

export interface MatchRecord {
  matchId: string;
  resumeId: string;
  jobDescriptionId: string;
  status: MatchStatus;
  matchScore?: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  /** Null on matches created before the split was stored. */
  requirementBreakdown?: { mustHave: SkillSplit; niceToHave: SkillSplit } | null;
  recommendationDetails?: MatchRecommendation[];
  /** Flat copy of recommendationDetails[].action; the only field on older matches. */
  recommendations: string[];
  aiModel: string;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Row in an account-wide list (GET /matches). */
export interface MatchSummary {
  matchId: string;
  resumeId: string;
  jobDescriptionId: string;
  jobTitle: string | null;
  status: MatchStatus;
  matchScore: number | null;
  createdAt: string;
}
