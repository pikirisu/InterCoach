export type AnalysisStatus = "processing" | "completed" | "failed";

export type AnalysisLevel = "weak" | "adequate" | "strong" | "exceptional";

export type EvidenceType = "quote" | "absence";

export interface AnalysisFinding {
  dimension: string;
  dimensionLabel: string;
  observation: string;
  evidenceType: EvidenceType;
  evidenceText: string;
  impact: string;
}

export type RecommendationPriority = "high" | "medium" | "low";

export interface AnalysisRecommendation {
  dimension: string;
  dimensionLabel: string;
  action: string;
  /** Paste-ready replacement line. Empty for structural advice. */
  rewrite: string;
  evidenceType: EvidenceType;
  evidenceText: string;
  /** Score points recoverable in this recommendation's dimension. */
  scoreUpside: number;
  priority: RecommendationPriority;
}

export interface LevelAdjustment {
  from: AnalysisLevel;
  to: AnalysisLevel;
  reason: string;
}

export interface AnalysisDimension {
  key: string;
  label: string;
  weight: number;
  /** Final level, after any cap from measured signals. */
  level: AnalysisLevel;
  evidenceVerified: boolean;
  /** Set when a measured signal lowered the model's level. */
  adjustment?: LevelAdjustment | null;
}

/** Counted in code from the resume text, not estimated by the model. */
export interface ResumeSignals {
  bulletCount: number;
  quantifiedBulletCount: number;
  clichesFound: string[];
}

export interface AnalysisRecord {
  analysisId: string;
  resumeId: string;
  status: AnalysisStatus;
  overallScore?: number;
  scoreBand?: string | null;
  dimensions?: AnalysisDimension[];
  strengths: string[];
  weaknesses: string[];
  // Evidence-backed findings. Optional so analyses created before the rubric
  // rollout still render from the flat arrays above.
  strengthDetails?: AnalysisFinding[];
  weaknessDetails?: AnalysisFinding[];
  recommendations: string[];
  // Ranked, evidence-backed suggestions. Optional for the same reason as the
  // findings above: older analyses only have the flat array.
  recommendationDetails?: AnalysisRecommendation[];
  signals?: ResumeSignals | null;
  aiModel: string;
  /** Id of the earlier analysis this result was copied from, if any. */
  reusedFrom?: string | null;
  rubricVersion?: string | null;
  promptVersion?: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Row in an account-wide list (GET /analysis). */
export interface AnalysisSummary {
  analysisId: string;
  resumeId: string;
  resumeFileName: string | null;
  status: AnalysisStatus;
  overallScore: number | null;
  scoreBand: string | null;
  rubricVersion: string | null;
  createdAt: string;
  updatedAt: string;
}
