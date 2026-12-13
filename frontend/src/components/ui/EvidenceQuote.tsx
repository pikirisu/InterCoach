import { Search } from "lucide-react";

import type { EvidenceType } from "../../types/analysis";
import { scrollToEvidence } from "../../utils/evidence";

interface EvidenceQuoteProps {
  evidenceType: EvidenceType;
  evidenceText: string;
  /** Label for an absence, e.g. "Not in resume". */
  absenceLabel: string;
  /** Anchor of this quote's highlight in the resume preview, when one exists. */
  anchorId?: string;
}

export function EvidenceQuote({ absenceLabel, anchorId, evidenceText, evidenceType }: EvidenceQuoteProps) {
  if (evidenceType === "absence") {
    return (
      <p className="mt-2 text-xs leading-5 text-slate-400">
        <span className="font-semibold text-slate-500">{absenceLabel}: </span>
        {evidenceText}
      </p>
    );
  }

  const quote = <>&ldquo;{evidenceText}&rdquo;</>;

  if (!anchorId) {
    return <blockquote className="mt-2 border-l-2 border-slate-700 pl-3 text-xs italic leading-5 text-slate-400">{quote}</blockquote>;
  }

  return (
    <button
      className="group mt-2 flex w-full items-start gap-2 rounded-md border-l-2 border-slate-600 py-0.5 pl-3 text-left text-xs italic leading-5 text-slate-400 transition-colors hover:border-sky-400 hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50"
      onClick={() => scrollToEvidence(anchorId)}
      title="Show this line in the resume"
      type="button"
    >
      <span className="flex-1">{quote}</span>
      <Search aria-hidden="true" className="mt-0.5 shrink-0 not-italic text-slate-600 group-hover:text-sky-400" size={13} />
      <span className="sr-only">Show this line in the resume</span>
    </button>
  );
}
