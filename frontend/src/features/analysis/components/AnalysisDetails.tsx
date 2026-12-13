import { AlertTriangle, Bot, CheckCircle2, FileText, Lightbulb, Ruler, Target } from "lucide-react";
import { useCallback, useMemo } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DimensionBreakdown,
  FindingCard,
  MetricTile,
  RecommendationCard,
  ScoreCircle,
  StatusBadge,
} from "../../../components/ui";
import type { AnalysisRecord } from "../../../types/analysis";
import type { ResumeDetail } from "../../../types/resume";
import { buildEvidenceSegments, normalizeEvidence, type EvidenceQuote } from "../../../utils/evidence";
import { formatDate } from "../../../utils/format";
import { HighlightedResume, HighlightLegend } from "./HighlightedResume";

interface AnalysisDetailsProps {
  analysis: AnalysisRecord;
  resume?: ResumeDetail | null;
}

function getScore(analysis: AnalysisRecord) {
  return typeof analysis.overallScore === "number" ? analysis.overallScore : 0;
}

function collectQuotes(analysis: AnalysisRecord): EvidenceQuote[] {
  const quotes: EvidenceQuote[] = [];

  for (const finding of analysis.strengthDetails ?? []) {
    if (finding.evidenceType === "quote") {
      quotes.push({ kind: "strength", label: `Strength: ${finding.dimensionLabel}`, text: finding.evidenceText });
    }
  }

  for (const finding of analysis.weaknessDetails ?? []) {
    if (finding.evidenceType === "quote") {
      quotes.push({ kind: "weakness", label: `Weakness: ${finding.dimensionLabel}`, text: finding.evidenceText });
    }
  }

  for (const recommendation of analysis.recommendationDetails ?? []) {
    if (recommendation.evidenceType === "quote") {
      quotes.push({
        kind: "recommendation",
        label: `Rewrite: ${recommendation.dimensionLabel}`,
        text: recommendation.evidenceText,
      });
    }
  }

  return quotes;
}

function formatVersions(analysis: AnalysisRecord) {
  if (!analysis.rubricVersion && !analysis.promptVersion) {
    return "Not recorded";
  }

  return `Rubric ${analysis.rubricVersion ?? "?"}, prompt ${analysis.promptVersion ?? "?"}`;
}

export function AnalysisDetails({ analysis, resume }: AnalysisDetailsProps) {
  const overallScore = getScore(analysis);
  const resumeText = resume?.extractedText?.trim() ?? "";
  const dimensions = analysis.dimensions ?? [];
  const strengthCount = analysis.strengthDetails?.length ?? analysis.strengths.length;
  const weaknessCount = analysis.weaknessDetails?.length ?? analysis.weaknesses.length;

  const { segments, anchorByKey } = useMemo(
    () => buildEvidenceSegments(resumeText, collectQuotes(analysis)),
    [analysis, resumeText],
  );

  const getAnchorId = useCallback(
    (evidenceText: string) => anchorByKey.get(normalizeEvidence(evidenceText)),
    [anchorByKey],
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Analysis overview</CardTitle>
              <CardDescription>
                Created {formatDate(analysis.createdAt)} with {analysis.aiModel || "the configured AI model"}.
              </CardDescription>
            </div>
            <StatusBadge status={analysis.status} />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
            <ScoreCircle label={analysis.scoreBand ? `Overall score: ${analysis.scoreBand}` : "Overall score"} score={overallScore} />
            <div className="grid gap-4 sm:grid-cols-2">
              <MetricTile icon={Bot} label="Rated by" value={analysis.aiModel || "Not available"} />
              <MetricTile icon={Ruler} label="Scoring version" value={formatVersions(analysis)} />
              <MetricTile icon={Target} label="Strengths" value={String(strengthCount)} />
              <MetricTile icon={AlertTriangle} label="Weaknesses" value={String(weaknessCount)} />
            </div>
          </div>

          {analysis.reusedFrom ? (
            <p className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm leading-6 text-slate-400">
              This resume&rsquo;s text was already analysed under the same scoring version, so that result was reused
              instead of asking the model again. Same text, same score.
            </p>
          ) : null}

          {analysis.errorMessage ? (
            <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-400" role="alert">
              {analysis.errorMessage}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {dimensions.length ? <DimensionBreakdown dimensions={dimensions} overallScore={analysis.overallScore} signals={analysis.signals} /> : null}

      <div className="grid gap-6 xl:grid-cols-3">
        <FindingCard
          fallbackItems={analysis.strengths}
          findings={analysis.strengthDetails}
          getAnchorId={getAnchorId}
          icon={CheckCircle2}
          title="Strengths"
          tone="border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
        />
        <FindingCard
          fallbackItems={analysis.weaknesses}
          findings={analysis.weaknessDetails}
          getAnchorId={getAnchorId}
          icon={AlertTriangle}
          title="Weaknesses"
          tone="border-red-500/20 bg-red-500/10 text-red-400"
        />
        <RecommendationCard
          fallbackItems={analysis.recommendations}
          getAnchorId={getAnchorId}
          icon={Lightbulb}
          recommendations={analysis.recommendationDetails}
          title="What to fix first"
          tone="border-amber-500/20 bg-amber-500/10 text-amber-400"
        />
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-2xl border border-slate-800 bg-slate-800/60 text-slate-300">
                <FileText aria-hidden="true" size={18} />
              </div>
              <div>
                <CardTitle>Your resume, with the evidence marked</CardTitle>
                <CardDescription>{resume?.fileName ?? `Resume ${analysis.resumeId}`}</CardDescription>
              </div>
            </div>
            {resumeText ? <HighlightLegend /> : null}
          </div>
        </CardHeader>
        <CardContent>
          <div className="max-h-[680px] overflow-auto rounded-2xl border border-slate-800 bg-slate-950/60 p-5 shadow-inner">
            {resumeText ? (
              <HighlightedResume segments={segments} />
            ) : (
              <p className="text-sm leading-7 text-slate-400">
                The resume text could not be loaded. Open the resume from your library once extraction has finished.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
