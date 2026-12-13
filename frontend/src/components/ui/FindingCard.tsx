import type { LucideIcon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { EvidenceQuote } from "./EvidenceQuote";
import type { AnalysisFinding } from "../../types/analysis";

interface FindingCardProps {
  fallbackItems: string[];
  findings?: AnalysisFinding[];
  /** Resolves a quote to its highlight in the resume preview. */
  getAnchorId?: (evidenceText: string) => string | undefined;
  icon: LucideIcon;
  title: string;
  tone: string;
}

export function FindingCard({ fallbackItems, findings, getAnchorId, icon: Icon, title, tone }: FindingCardProps) {
  const hasFindings = Boolean(findings?.length);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className={`flex size-10 items-center justify-center rounded-2xl border ${tone}`}>
            <Icon aria-hidden="true" size={18} />
          </div>
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {hasFindings ? (
          <ul className="space-y-3 text-sm text-slate-300">
            {findings?.map((finding) => (
              <li
                className="rounded-2xl border border-slate-800 bg-slate-800/60 px-4 py-3 leading-6"
                key={`${finding.dimension}-${finding.observation}`}
              >
                <p className="text-xs font-semibold text-slate-500">{finding.dimensionLabel}</p>
                <p className="mt-1">{finding.observation}</p>
                <EvidenceQuote
                  absenceLabel="Not in resume"
                  anchorId={getAnchorId?.(finding.evidenceText)}
                  evidenceText={finding.evidenceText}
                  evidenceType={finding.evidenceType}
                />
                {finding.impact ? <p className="mt-2 text-xs leading-5 text-slate-500">{finding.impact}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}

        {!hasFindings && fallbackItems.length ? (
          <ul className="space-y-3 text-sm text-slate-300">
            {fallbackItems.map((item) => (
              <li className="rounded-2xl border border-slate-800 bg-slate-800/60 px-4 py-3 leading-6" key={item}>
                {item}
              </li>
            ))}
          </ul>
        ) : null}

        {!hasFindings && !fallbackItems.length ? (
          <p className="rounded-2xl border border-dashed border-slate-700 bg-slate-800/60 px-4 py-8 text-center text-sm text-slate-500">
            Nothing in this section passed the evidence check.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
