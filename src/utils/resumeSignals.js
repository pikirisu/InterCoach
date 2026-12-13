// Facts about a resume that code can measure exactly, so the model does not have
// to estimate them. They do two jobs:
//   1. They go into the prompt as given facts, so the model reasons from the
//      same numbers on every run instead of recounting.
//   2. They cap ratings the numbers contradict (see `applySignalCaps`). The model
//      still judges quality; code only stops it rating "Impact" strong when most
//      bullets carry no numbers at all.
//
// Caps only ever lower a rating. Raising one from a count would reward resumes
// that sprinkle numbers without meaning, which is a judgement code cannot make.

const BULLET_PREFIX = /^\s*(?:[-*•●▪◦‣–—]|\d{1,2}[.)])\s+/;
const MIN_BULLET_WORDS = 4;

// Below this many bullets the ratio is too noisy to act on (and PDF extraction
// sometimes drops bullet glyphs entirely).
export const MIN_BULLETS_FOR_CAPS = 4;

// A number that is not just a year, or a %, $, or multiplier.
const QUANTIFIED = /(?:\d+(?:[.,]\d+)?\s?(?:%|x\b|k\b|m\b|ms\b|hrs?\b|hours?\b|minutes?\b|days?\b|weeks?\b))|[$€£₹]\s?\d|\b(?!(?:19|20)\d{2}\b)\d+(?:[.,]\d+)?\b/i;

export const CLICHE_PHRASES = [
  "team player",
  "hard worker",
  "hardworking",
  "hard-working",
  "detail-oriented",
  "detail oriented",
  "self-starter",
  "self starter",
  "go-getter",
  "results-driven",
  "results driven",
  "results-oriented",
  "passionate about",
  "think outside the box",
  "fast learner",
  "quick learner",
  "excellent communication skills",
  "strong work ethic",
  "highly motivated",
  "synergy",
  "dynamic individual",
  "proven track record",
];

const countWords = (line) => line.trim().split(/\s+/).filter(Boolean).length;

export const computeResumeSignals = (resumeText = "") => {
  const lines = String(resumeText).split(/\r?\n/);
  const bullets = lines
    .filter((line) => BULLET_PREFIX.test(line))
    .map((line) => line.replace(BULLET_PREFIX, "").trim())
    .filter((line) => countWords(line) >= MIN_BULLET_WORDS);

  const quantifiedBullets = bullets.filter((line) => QUANTIFIED.test(line));
  const lowerText = String(resumeText).toLowerCase();

  // "hardworking" and "hard-working" are the same cliche; report it once.
  const clichesFound = [];

  for (const phrase of CLICHE_PHRASES) {
    const canonical = phrase.replace(/-/g, " ").replace("hardworking", "hard working");

    if (lowerText.includes(phrase) && !clichesFound.some((found) => found.canonical === canonical)) {
      clichesFound.push({ phrase, canonical });
    }
  }

  return {
    bulletCount: bullets.length,
    quantifiedBulletCount: quantifiedBullets.length,
    clichesFound: clichesFound.map((item) => item.phrase),
  };
};

const LEVEL_ORDER = ["weak", "adequate", "strong", "exceptional"];

const capLevel = (level, maxLevel) =>
  LEVEL_ORDER.indexOf(level) > LEVEL_ORDER.indexOf(maxLevel) ? maxLevel : level;

const percent = (part, whole) => Math.round((part / whole) * 100);

/**
 * The ceiling each measured signal puts on a dimension, with the reason in words
 * a user can check against their own resume. Returns null when no cap applies.
 */
const getCaps = (signals) => {
  const caps = {};
  const { bulletCount, quantifiedBulletCount, clichesFound } = signals;

  if (bulletCount >= MIN_BULLETS_FOR_CAPS) {
    const ratio = quantifiedBulletCount / bulletCount;
    const measured = `${quantifiedBulletCount} of ${bulletCount} bullets (${percent(quantifiedBulletCount, bulletCount)}%) contain a number`;

    if (ratio < 0.25) {
      caps.impact = { maxLevel: "adequate", reason: `${measured}; strong needs at least a quarter` };
    } else if (ratio < 0.5) {
      caps.impact = { maxLevel: "strong", reason: `${measured}; exceptional needs at least half` };
    }
  }

  if (clichesFound.length >= 3) {
    caps.signalQuality = {
      maxLevel: "adequate",
      reason: `${clichesFound.length} stock phrases found (${clichesFound.join(", ")}); strong allows at most two`,
    };
  } else if (clichesFound.length >= 1) {
    caps.signalQuality = {
      maxLevel: "strong",
      reason: `Stock phrase found (${clichesFound.join(", ")}); exceptional allows none`,
    };
  }

  return caps;
};

/**
 * @param {Record<string, string>} levelsByDimension model levels, keyed by dimension
 * @returns {{ levels: Record<string, string>, adjustments: Record<string, {from: string, to: string, reason: string}> }}
 */
export const applySignalCaps = (levelsByDimension, signals) => {
  const caps = getCaps(signals);
  const levels = { ...levelsByDimension };
  const adjustments = {};

  for (const [dimensionKey, cap] of Object.entries(caps)) {
    const original = levels[dimensionKey];

    if (!original) {
      continue;
    }

    const capped = capLevel(original, cap.maxLevel);

    if (capped !== original) {
      levels[dimensionKey] = capped;
      adjustments[dimensionKey] = { from: original, to: capped, reason: cap.reason };
    }
  }

  return { levels, adjustments };
};

/** Prompt section stating the measured facts. */
export const describeSignalsForPrompt = (signals) => {
  const lines = [
    `- Bullet points found: ${signals.bulletCount}`,
    `- Bullet points containing a number: ${signals.quantifiedBulletCount}`,
    `- Stock phrases found: ${signals.clichesFound.length ? signals.clichesFound.join(", ") : "none"}`,
  ];

  return lines.join("\n");
};
