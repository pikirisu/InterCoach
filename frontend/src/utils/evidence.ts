// Locates verified evidence quotes inside the original resume text, so the
// analysis page can highlight the exact line each finding points at.
//
// The backend verifies a quote by normalising both strings (lowercase, every run
// of non-alphanumerics collapsed to one space) and checking `includes`
// (src/utils/evidence.js). This mirrors that normalisation but keeps a map from
// each normalised character back to its position in the original text, so a
// match can be turned back into a highlightable range.

export type EvidenceKind = "strength" | "weakness" | "recommendation";

export interface EvidenceQuote {
  kind: EvidenceKind;
  label: string;
  text: string;
}

export interface EvidenceSegment {
  text: string;
  /** Set on highlighted segments only. */
  anchorId?: string;
  kinds?: EvidenceKind[];
  labels?: string[];
}

const isWordChar = (character: string) => /[a-z0-9]/.test(character);

export const normalizeEvidence = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const normalizeWithMap = (text: string) => {
  let normalized = "";
  const sourceIndex: number[] = [];
  let pendingSpace = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index].toLowerCase();

    if (!isWordChar(character)) {
      pendingSpace = true;
      continue;
    }

    if (pendingSpace && normalized) {
      normalized += " ";
      sourceIndex.push(index);
    }

    pendingSpace = false;
    normalized += character;
    sourceIndex.push(index);
  }

  return { normalized, sourceIndex };
};

interface Range {
  start: number;
  end: number;
  kinds: Set<EvidenceKind>;
  labels: Set<string>;
  keys: Set<string>;
}

/**
 * Splits `text` into plain and highlighted segments, and returns which anchor id
 * each quote resolved to. Overlapping quotes merge into one highlight.
 */
export function buildEvidenceSegments(text: string, quotes: EvidenceQuote[]) {
  const { normalized, sourceIndex } = normalizeWithMap(text);
  const ranges: Range[] = [];

  for (const quote of quotes) {
    const key = normalizeEvidence(quote.text);
    const position = key ? normalized.indexOf(key) : -1;

    if (position < 0) {
      continue;
    }

    ranges.push({
      start: sourceIndex[position],
      end: sourceIndex[position + key.length - 1] + 1,
      kinds: new Set([quote.kind]),
      labels: new Set([quote.label]),
      keys: new Set([key]),
    });
  }

  ranges.sort((a, b) => a.start - b.start);

  const merged: Range[] = [];

  for (const range of ranges) {
    const previous = merged.at(-1);

    if (previous && range.start < previous.end) {
      previous.end = Math.max(previous.end, range.end);
      range.kinds.forEach((kind) => previous.kinds.add(kind));
      range.labels.forEach((label) => previous.labels.add(label));
      range.keys.forEach((key) => previous.keys.add(key));
    } else {
      merged.push(range);
    }
  }

  const anchorByKey = new Map<string, string>();
  const segments: EvidenceSegment[] = [];
  let cursor = 0;

  merged.forEach((range, index) => {
    const anchorId = `evidence-${index}`;
    range.keys.forEach((key) => anchorByKey.set(key, anchorId));

    if (range.start > cursor) {
      segments.push({ text: text.slice(cursor, range.start) });
    }

    segments.push({
      text: text.slice(range.start, range.end),
      anchorId,
      kinds: [...range.kinds],
      labels: [...range.labels],
    });
    cursor = range.end;
  });

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return { segments, anchorByKey };
}

export function scrollToEvidence(anchorId: string) {
  const element = document.getElementById(anchorId);

  if (!element) {
    return;
  }

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" });
  element.classList.remove("evidence-flash");
  // Force a reflow so the animation restarts on repeated clicks.
  void element.offsetWidth;
  element.classList.add("evidence-flash");
}
