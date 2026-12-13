// Builds the data behind the public /demo page.
//
// Only the model's raw output is hand-written here. Everything the demo shows as
// a result - the 0-100 score, the band, which findings survived evidence checks,
// the recommendation ranking, the match score and the skill split - is produced
// by running that output through the same functions the API uses. If the scoring
// code changes, re-run this script and the demo changes with it:
//
//   npm run demo:fixture

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  normalizeAnalysisPayload,
  serializeAnalysis,
} from "../src/modules/analysis/analysis.validation.js";
import {
  normalizeMatchRecommendationsPayload,
  serializeMatch,
} from "../src/modules/match/match.validation.js";
import {
  ANALYSIS_PROMPT_VERSION,
  ANALYSIS_RUBRIC_VERSION,
} from "../src/utils/analysisRubric.js";
import { computeMatchScore } from "../src/utils/skillMatch.js";

const OUTPUT_PATH = fileURLToPath(
  new URL("../frontend/src/demo/demoData.json", import.meta.url),
);

// A fixed timestamp keeps the fixture byte-identical across rebuilds.
const RECORDED_AT = "2026-11-01T10:00:00.000Z";
const MODEL_LABEL = "gpt-4.1-mini";

// Fictional candidate. Deliberately mixed quality, so the demo shows strong and
// weak findings side by side.
const RESUME_TEXT = `Jordan Avery
Backend Engineer | Bengaluru | jordan.avery@example.com | github.com/jordan-avery

SUMMARY
Hardworking team player passionate about technology and building scalable systems.

EXPERIENCE
Software Engineer II, Lumen Payments (2023 - Present)
- Cut checkout API p95 latency from 820ms to 210ms by moving fraud checks to an async queue
- Designed idempotency keys for payment retries, eliminating duplicate charges across 3 regions
- Worked on backend APIs and helped the team with various tasks
- Mentored 2 interns on code review and testing practices

Software Engineer I, Northwind Logistics (2021 - 2023)
- Built REST services in Node.js and Express for shipment tracking
- Responsible for maintaining MongoDB database
- Migrated nightly batch jobs to event-driven workers, reducing data lag from 24 hours to 5 minutes

PROJECTS
Inter-city ride pooling app
- Built a ride matching service using Redis geospatial queries
- Used React, Node.js, MongoDB, Docker, Kubernetes, AWS, GraphQL, Kafka, Terraform

SKILLS
Node.js, Express, TypeScript, MongoDB, PostgreSQL, Redis, Docker, AWS, React

EDUCATION
B.Tech in Computer Science, 2021`;

// Shaped exactly like the JSON the analysis prompt asks the model for. One
// finding quotes a line that is NOT in the resume, to show the verifier
// discarding it.
const RECORDED_MODEL_OUTPUT = {
  dimensions: {
    impact: {
      level: "adequate",
      strength: {
        observation: "The strongest bullet pairs a concrete change with a before-and-after latency figure.",
        evidenceType: "quote",
        evidenceText: "Cut checkout API p95 latency from 820ms to 210ms",
        impact: "A measured production win is the fastest way to signal seniority to a payments team.",
      },
      weakness: {
        observation: "Four of nine bullets carry numbers; the rest describe duties with no outcome.",
        evidenceType: "quote",
        evidenceText: "Worked on backend APIs and helped the team with various tasks",
        impact: "Sitting next to quantified bullets, a vague one reads as filler and costs credibility.",
      },
    },
    technicalDepth: {
      level: "strong",
      strength: {
        observation: "Names a real distributed-systems problem and the mechanism used to solve it.",
        evidenceType: "quote",
        evidenceText: "Designed idempotency keys for payment retries",
        impact: "Shows the candidate understands failure modes, not just the happy path.",
      },
      weakness: {
        observation: "The database work is described as ownership with no technical substance.",
        evidenceType: "quote",
        evidenceText: "Responsible for maintaining MongoDB database",
        impact: "An interviewer cannot tell whether this meant tuning indexes or restarting a server.",
      },
    },
    roleRelevance: {
      level: "adequate",
      strength: null,
      weakness: {
        observation: "The project stack spans frontend, infrastructure and streaming, blurring the backend focus.",
        evidenceType: "quote",
        evidenceText: "Used React, Node.js, MongoDB, Docker, Kubernetes, AWS, GraphQL, Kafka, Terraform",
        impact: "A list this broad suggests tool exposure rather than depth in the role being applied for.",
      },
    },
    structure: {
      level: "strong",
      strength: {
        observation: "Roles are listed newest first with title, company and dates on one line.",
        evidenceType: "quote",
        evidenceText: "Software Engineer II, Lumen Payments (2023 - Present)",
        impact: "A recruiter can read the timeline in a single scan.",
      },
      // Fabricated: this line does not exist in the resume, so it is discarded.
      weakness: {
        observation: "Leadership experience is buried at the bottom of the page.",
        evidenceType: "quote",
        evidenceText: "Led a team of 12 engineers",
        impact: "Leadership signals belong near the top.",
      },
    },
    progression: {
      level: "strong",
      strength: {
        observation: "Moved from Engineer I to Engineer II and picked up mentoring along the way.",
        evidenceType: "quote",
        evidenceText: "Mentored 2 interns on code review and testing practices",
        impact: "Growing scope over five years is what hiring managers look for at this level.",
      },
      weakness: null,
    },
    // Overrated on purpose: the resume has three stock phrases, so code caps
    // this at adequate. Shows a measured signal overriding the model.
    signalQuality: {
      level: "strong",
      strength: {
        observation: "Contact details are plain text that an applicant tracking system can parse.",
        evidenceType: "quote",
        evidenceText: "jordan.avery@example.com | github.com/jordan-avery",
        impact: "The profile imports cleanly instead of landing with blank contact fields.",
      },
      weakness: {
        observation: "The summary is built from cliches that could describe anyone.",
        evidenceType: "quote",
        evidenceText: "Hardworking team player passionate about technology",
        impact: "The first line a recruiter reads carries no information about this candidate.",
      },
    },
  },
  recommendations: [
    {
      dimension: "signalQuality",
      action: "Replace the cliche summary with one line that states the role and your best result.",
      evidenceType: "quote",
      evidenceText: "Hardworking team player passionate about technology and building scalable systems",
      rewrite:
        "Backend engineer in payments: cut checkout p95 latency 74% and removed duplicate charges across 3 regions.",
    },
    {
      dimension: "impact",
      action: "Rewrite the duty bullet as the outcome it produced, with a number.",
      evidenceType: "quote",
      evidenceText: "Worked on backend APIs and helped the team with various tasks",
      rewrite: "Built [N] payment APIs for refunds and payouts, serving [X] requests/day at [Y]% uptime.",
    },
    {
      dimension: "technicalDepth",
      action: "Say what you actually did to the database and what it changed.",
      evidenceType: "quote",
      evidenceText: "Responsible for maintaining MongoDB database",
      rewrite: "Owned the shipment-tracking MongoDB cluster; added compound indexes that cut query time from [X]ms to [Y]ms.",
    },
    {
      dimension: "roleRelevance",
      action: "Cut the project tool list to the backend pieces you built, and say what each one did.",
      evidenceType: "quote",
      evidenceText: "Used React, Node.js, MongoDB, Docker, Kubernetes, AWS, GraphQL, Kafka, Terraform",
      rewrite: "Built the matching service in Node.js on Redis GEO queries; deployed to AWS with Docker.",
    },
    {
      dimension: "progression",
      action: "Attach the scope you owned to the mentoring line, so the step up is explicit.",
      evidenceType: "quote",
      evidenceText: "Mentored 2 interns on code review and testing practices",
      rewrite: "Mentored 2 interns and led code review for the [N]-person payments squad.",
    },
  ],
};

const JOB_DESCRIPTION = {
  jobDescriptionId: "demo-job-description",
  title: "Backend Engineer, Payments",
  company: "Example Fintech",
  requirementsStatus: "extracted",
  rawText: `We are hiring a Backend Engineer to join our payments platform team.

You will design and operate the services that move money: ledgers, payouts and
retry-safe payment flows.

Must have:
- Strong Node.js and TypeScript
- PostgreSQL in production
- Event streaming with Kafka
- AWS
- System design for high-availability services

Nice to have:
- Go
- Kubernetes
- Terraform
- gRPC`,
  // Recorded output of the JD-extraction prompt.
  mustHaveSkills: ["Node.js", "TypeScript", "PostgreSQL", "Kafka", "AWS", "System Design"],
  niceToHaveSkills: ["Go", "Kubernetes", "Terraform", "gRPC"],
  keyResponsibilities: [
    "Design and operate payment services",
    "Build retry-safe payment flows",
    "Own ledger and payout reliability",
  ],
  createdAt: RECORDED_AT,
  updatedAt: RECORDED_AT,
};

// Recorded output of the match-recommendations prompt. Each item must name a
// missing skill and may point at a resume line; both are checked in code. The
// model listed gRPC first - ranking puts the must-have first.
const RECORDED_MATCH_RECOMMENDATIONS = [
  {
    skill: "gRPC",
    action: "If services talked over gRPC, name it on the REST services line; if not, leave it out.",
    anchorText: "Built REST services in Node.js and Express for shipment tracking",
    rewrite: "Built REST and gRPC services in Node.js for shipment tracking.",
  },
  {
    skill: "System Design",
    action: "Spell out the design decision behind the async fraud queue, so system design is stated rather than implied.",
    anchorText: "Cut checkout API p95 latency from 820ms to 210ms by moving fraud checks to an async queue",
    rewrite:
      "Redesigned checkout to run fraud checks on an async queue, cutting p95 latency from 820ms to 210ms without dropping checks.",
  },
  {
    skill: "Go",
    action: "Only add Go if you have shipped code in it; the posting lists it as nice-to-have.",
    anchorText: "",
    rewrite: "",
  },
];

const buildAnalysis = () => {
  const payload = normalizeAnalysisPayload(RECORDED_MODEL_OUTPUT, {
    resumeText: RESUME_TEXT,
  });

  const analysis = serializeAnalysis({
    _id: "demo-analysis",
    resume: "demo-resume",
    status: "completed",
    ...payload,
    aiModel: MODEL_LABEL,
    promptVersion: ANALYSIS_PROMPT_VERSION,
    errorMessage: "",
    createdAt: RECORDED_AT,
    updatedAt: RECORDED_AT,
  });

  return { analysis, rejectedFindings: payload.rejectedFindings };
};

const buildMatch = () => {
  const { matchScore, matchedSkills, missingSkills, requirementBreakdown } = computeMatchScore({
    mustHaveSkills: JOB_DESCRIPTION.mustHaveSkills,
    niceToHaveSkills: JOB_DESCRIPTION.niceToHaveSkills,
    resumeText: RESUME_TEXT,
  });

  const { recommendationDetails, recommendations } = normalizeMatchRecommendationsPayload(
    { recommendations: RECORDED_MATCH_RECOMMENDATIONS },
    { resumeText: RESUME_TEXT, requirementBreakdown },
  );

  return serializeMatch({
    _id: "demo-match",
    resume: "demo-resume",
    jobDescription: JOB_DESCRIPTION.jobDescriptionId,
    status: "completed",
    matchScore,
    matchedSkills,
    missingSkills,
    requirementBreakdown,
    recommendationDetails,
    recommendations,
    aiModel: MODEL_LABEL,
    errorMessage: "",
    createdAt: RECORDED_AT,
    updatedAt: RECORDED_AT,
  });
};

const { analysis, rejectedFindings } = buildAnalysis();

const fixture = {
  generatedBy: "scripts/build-demo-fixture.js",
  rubricVersion: ANALYSIS_RUBRIC_VERSION,
  promptVersion: ANALYSIS_PROMPT_VERSION,
  resume: {
    resumeId: "demo-resume",
    fileName: "jordan-avery-resume.pdf",
    filePath: "",
    fileSize: 48213,
    mimeType: "application/pdf",
    status: "processed",
    extractedText: RESUME_TEXT,
    createdAt: RECORDED_AT,
    updatedAt: RECORDED_AT,
  },
  // Shipped so the demo can show the model's raw answer next to what survived.
  recordedModelOutput: RECORDED_MODEL_OUTPUT,
  analysis,
  rejectedFindings,
  jobDescription: JOB_DESCRIPTION,
  match: buildMatch(),
};

writeFileSync(OUTPUT_PATH, `${JSON.stringify(fixture, null, 2)}\n`);

console.log(
  `Demo fixture written: score ${analysis.overallScore} (${analysis.scoreBand}), ` +
    `${analysis.recommendationDetails.length} recommendations, ` +
    `${rejectedFindings.length} finding(s) discarded, match ${fixture.match.matchScore}.`,
);
