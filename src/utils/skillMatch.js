// Deterministic skill matching between a job description's requirement lists and
// the resume text. The model extracts the requirement lists; everything here is
// plain code, so the same lists and the same resume always give the same score.

const MUST_HAVE_WEIGHT = 70;
const NICE_TO_HAVE_WEIGHT = 30;

export const MATCH_WEIGHTS = {
  mustHave: MUST_HAVE_WEIGHT,
  niceToHave: NICE_TO_HAVE_WEIGHT,
};

// Spellings that mean the same skill. A requirement matches if the resume
// contains ANY spelling in its group, so "NodeJS" in a job post finds "Node.js"
// in a resume. Keep entries lowercase; the first one is the canonical name.
const SKILL_ALIAS_GROUPS = [
  ["node.js", "nodejs", "node js"],
  ["javascript", "ecmascript"],
  ["typescript"],
  ["react", "react.js", "reactjs"],
  ["react native"],
  ["next.js", "nextjs"],
  ["vue", "vue.js", "vuejs"],
  ["angular", "angularjs", "angular.js"],
  ["express", "express.js", "expressjs"],
  ["nestjs", "nest.js"],
  ["postgresql", "postgres", "psql"],
  ["mongodb", "mongo"],
  ["mysql"],
  ["redis"],
  ["kubernetes", "k8s"],
  ["docker"],
  ["aws", "amazon web services"],
  ["gcp", "google cloud", "google cloud platform"],
  ["azure", "microsoft azure"],
  ["c++", "cpp"],
  ["c#", "csharp", "c sharp"],
  [".net", "dotnet", "asp.net", ".net core"],
  ["go", "golang"],
  ["python"],
  ["java"],
  ["kotlin"],
  ["rust"],
  ["ci/cd", "cicd", "ci cd", "continuous integration"],
  ["rest", "rest api", "restful", "rest apis", "restful apis"],
  ["graphql"],
  ["grpc"],
  ["kafka", "apache kafka"],
  ["machine learning", "ml"],
  ["terraform"],
  ["git"],
  ["sql"],
];

// Short or common-English names. Matching them case-insensitively turns "go
// hiking" into a Go skill, so these only count when written with the casing a
// resume would use for the technology. Lowercase aliases in the same group
// ("golang") still match case-insensitively.
const CASE_SENSITIVE_TERMS = new Map([
  ["go", "Go"],
  ["r", "R"],
  ["c", "C"],
  ["swift", "Swift"],
  ["spring", "Spring"],
  ["express", "Express"],
  ["rest", "REST"],
  ["dart", "Dart"],
  ["elm", "Elm"],
]);

const ALIASES_BY_TERM = new Map();

for (const group of SKILL_ALIAS_GROUPS) {
  for (const alias of group) {
    ALIASES_BY_TERM.set(alias, group);
  }
}

export const normalizeSkillTerm = (term) => String(term ?? "").trim();

const toLookupKey = (term) => normalizeSkillTerm(term).toLowerCase().replace(/\s+/g, " ");

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * `\b` only works between word and non-word characters, so it can never match
 * around "C++", "C#" or ".NET". Instead a term must not be glued to another
 * word-ish character on either side. "+", "#" and "." count as word-ish, so
 * "C" does not match inside "C++" and "JS" does not match inside "Node.js".
 */
const buildTermPattern = (term, flags) => {
  const body = escapeRegExp(term).replace(/\\ |\s+/g, "[\\s-]+");
  return new RegExp(`(?<![a-z0-9+#.])${body}(?![a-z0-9+#]|\\.[a-z0-9])`, flags);
};

const getSpellings = (skillTerm) => {
  const key = toLookupKey(skillTerm);
  return ALIASES_BY_TERM.get(key) ?? [key];
};

/**
 * @param {string} resumeText raw resume text (case is significant for a few terms)
 * @param {string} skillTerm  one requirement, as the job description names it
 */
export const resumeContainsSkill = (resumeText, skillTerm) => {
  const key = toLookupKey(skillTerm);

  if (!key || !resumeText) {
    return false;
  }

  return getSpellings(key).some((spelling) => {
    const caseSensitiveForm = CASE_SENSITIVE_TERMS.get(spelling);

    if (caseSensitiveForm) {
      // The lookarounds are lowercase-only, so widen them for this check.
      const pattern = new RegExp(
        `(?<![A-Za-z0-9+#.])${escapeRegExp(caseSensitiveForm)}(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])`,
      );
      return pattern.test(resumeText);
    }

    return buildTermPattern(spelling, "i").test(resumeText);
  });
};

const splitSkills = (skills, resumeText) => {
  const matched = [];
  const missing = [];
  const seen = new Set();

  for (const skill of skills) {
    const term = normalizeSkillTerm(skill);
    // Dedupe on the alias group, so "Node.js" and "NodeJS" count once.
    const key = getSpellings(term)[0];

    if (!term || seen.has(key)) {
      continue;
    }

    seen.add(key);

    if (resumeContainsSkill(resumeText, term)) {
      matched.push(term);
    } else {
      missing.push(term);
    }
  }

  return { matched, missing };
};

export const computeMatchScore = ({
  mustHaveSkills = [],
  niceToHaveSkills = [],
  resumeText = "",
}) => {
  const mustHave = splitSkills(mustHaveSkills, resumeText);
  const niceToHave = splitSkills(niceToHaveSkills, resumeText);

  const mustHaveTotal = mustHave.matched.length + mustHave.missing.length;
  const niceToHaveTotal = niceToHave.matched.length + niceToHave.missing.length;

  const mustHaveCoverage = mustHaveTotal ? mustHave.matched.length / mustHaveTotal : null;
  const niceToHaveCoverage = niceToHaveTotal ? niceToHave.matched.length / niceToHaveTotal : null;

  let matchScore;

  if (mustHaveCoverage === null && niceToHaveCoverage === null) {
    matchScore = 0;
  } else if (mustHaveCoverage === null) {
    matchScore = niceToHaveCoverage * 100;
  } else if (niceToHaveCoverage === null) {
    matchScore = mustHaveCoverage * 100;
  } else {
    matchScore = mustHaveCoverage * MUST_HAVE_WEIGHT + niceToHaveCoverage * NICE_TO_HAVE_WEIGHT;
  }

  return {
    matchScore: Math.max(0, Math.min(100, Math.round(matchScore))),
    matchedSkills: [...mustHave.matched, ...niceToHave.matched],
    missingSkills: [...mustHave.missing, ...niceToHave.missing],
    requirementBreakdown: { mustHave, niceToHave },
  };
};
