import rawDemoData from "./demoData.json";
import type { AnalysisRecord } from "../types/analysis";
import type { JobDescriptionDetail } from "../types/jobDescription";
import type { MatchRecord } from "../types/match";
import type { ResumeDetail } from "../types/resume";

interface RecordedFinding {
  evidenceType: string;
  evidenceText: string;
  observation: string;
}

interface RecordedModelOutput {
  dimensions: Record<string, { level: string; strength: RecordedFinding | null; weakness: RecordedFinding | null }>;
  recommendations: { dimension: string; action: string; evidenceText: string }[];
}

export interface DemoData {
  generatedBy: string;
  rubricVersion: string;
  promptVersion: string;
  resume: ResumeDetail;
  recordedModelOutput: RecordedModelOutput;
  analysis: AnalysisRecord;
  /** Verifier messages, e.g. "structure.weakness: quote not found in resume text". */
  rejectedFindings: string[];
  jobDescription: JobDescriptionDetail;
  match: MatchRecord;
}

// demoData.json is written by `npm run demo:fixture` (scripts/build-demo-fixture.js),
// which runs a recorded model answer through the backend's own serializers. JSON
// imports widen string unions to `string`, hence the cast.
export const demoData = rawDemoData as unknown as DemoData;

export interface DiscardedFinding {
  dimensionKey: string;
  findingType: string;
  reason: string;
  finding?: RecordedFinding;
}

/** Joins each verifier rejection back to the finding the model wrote. */
export function getDiscardedFindings(data: DemoData): DiscardedFinding[] {
  return data.rejectedFindings.flatMap((message) => {
    const match = /^(\w+)\.(strength|weakness): (.+)$/.exec(message);

    if (!match) {
      return [];
    }

    const [, dimensionKey, findingType, reason] = match;
    const dimension = data.recordedModelOutput.dimensions[dimensionKey];

    return [
      {
        dimensionKey,
        findingType,
        reason,
        finding: dimension?.[findingType as "strength" | "weakness"] ?? undefined,
      },
    ];
  });
}
