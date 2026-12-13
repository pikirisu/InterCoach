import type { EvidenceKind, EvidenceSegment } from "../../../utils/evidence";
import { cn } from "../../../utils/cn";

interface HighlightedResumeProps {
  segments: EvidenceSegment[];
}

const KIND_CLASS: Record<EvidenceKind, string> = {
  strength: "evidence-mark evidence-strength",
  weakness: "evidence-mark evidence-weakness",
  recommendation: "evidence-mark evidence-recommendation",
};

// A line flagged as both a weakness and a fix target reads as a weakness.
const KIND_PRIORITY: EvidenceKind[] = ["weakness", "recommendation", "strength"];

const pickKind = (kinds: EvidenceKind[]) => KIND_PRIORITY.find((kind) => kinds.includes(kind)) ?? "strength";

export function HighlightedResume({ segments }: HighlightedResumeProps) {
  return (
    <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-300">
      {segments.map((segment, index) =>
        segment.anchorId ? (
          <mark
            className={cn(KIND_CLASS[pickKind(segment.kinds ?? [])])}
            id={segment.anchorId}
            key={segment.anchorId}
            title={segment.labels?.join(", ")}
          >
            {segment.text}
          </mark>
        ) : (
          <span key={`text-${index}`}>{segment.text}</span>
        ),
      )}
    </pre>
  );
}

export function HighlightLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
      <li className="flex items-center gap-1.5">
        <span className="evidence-mark evidence-strength inline-block size-3 rounded-sm" /> Strength
      </li>
      <li className="flex items-center gap-1.5">
        <span className="evidence-mark evidence-weakness inline-block size-3 rounded-sm" /> Weakness
      </li>
      <li className="flex items-center gap-1.5">
        <span className="evidence-mark evidence-recommendation inline-block size-3 rounded-sm" /> Line to rewrite
      </li>
    </ul>
  );
}
