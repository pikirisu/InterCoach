import { AlertTriangle, Bot, CheckCircle2, Lightbulb, Scale, XCircle } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  MetricTile,
  ResultCard,
  ScoreCircle,
  StatusBadge,
} from "../../../components/ui";
import type { JobDescriptionDetail } from "../../../types/jobDescription";
import type { MatchRecommendation, MatchRecord, SkillSplit } from "../../../types/match";
import { formatDate } from "../../../utils/format";

// Mirrors MATCH_WEIGHTS in src/utils/skillMatch.js.
const MUST_HAVE_WEIGHT = 70;
const NICE_TO_HAVE_WEIGHT = 30;

interface MatchDetailsProps {
  match: MatchRecord;
  jobDescription?: JobDescriptionDetail | null;
}

/** Matches created before the split was stored: re-derive it from the job post. */
const deriveSplit = (skills: string[], match: MatchRecord): SkillSplit => {
  const matched = new Set(match.matchedSkills.map((skill) => skill.trim().toLowerCase()));

  return {
    matched: skills.filter((skill) => matched.has(skill.trim().toLowerCase())),
    missing: skills.filter((skill) => !matched.has(skill.trim().toLowerCase())),
  };
};

function SkillRow({ skill, found }: { skill: string; found: boolean }) {
  const Icon = found ? CheckCircle2 : XCircle;

  return (
    <li className="flex items-center gap-2 text-sm">
      <Icon aria-hidden="true" className={found ? "text-emerald-400" : "text-slate-600"} size={15} />
      <span className={found ? "text-slate-100" : "text-slate-500"}>{skill}</span>
      <span className="sr-only">{found ? "found in resume" : "not found in resume"}</span>
    </li>
  );
}

function RequirementColumn({ group, title, weight }: { group: SkillSplit; title: string; weight?: number }) {
  const total = group.matched.length + group.missing.length;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
        {weight === undefined ? null : <p className="text-xs text-slate-500">Worth {weight}</p>}
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-50">
        {group.matched.length}
        <span className="text-base font-normal text-slate-500"> of {total} found</span>
      </p>
      <ul className="mt-3 space-y-1.5">
        {group.matched.map((skill) => (
          <SkillRow found key={skill} skill={skill} />
        ))}
        {group.missing.map((skill) => (
          <SkillRow found={false} key={skill} skill={skill} />
        ))}
      </ul>
    </div>
  );
}

function ScoreFormula({ mustHave, niceToHave, score }: { mustHave: SkillSplit; niceToHave: SkillSplit; score: number }) {
  const mustTotal = mustHave.matched.length + mustHave.missing.length;
  const niceTotal = niceToHave.matched.length + niceToHave.missing.length;

  if (!mustTotal || !niceTotal) {
    const group = mustTotal ? mustHave : niceToHave;
    const total = mustTotal || niceTotal;

    return (
      <p className="text-sm tabular-nums text-slate-400">
        Only one requirement list was found, so it counts for everything: {group.matched.length} / {total} × 100 ={" "}
        <span className="font-semibold text-slate-50">{score}</span>
      </p>
    );
  }

  const mustPoints = (mustHave.matched.length / mustTotal) * MUST_HAVE_WEIGHT;
  const nicePoints = (niceToHave.matched.length / niceTotal) * NICE_TO_HAVE_WEIGHT;

  return (
    <p className="text-sm leading-7 tabular-nums text-slate-400">
      {mustHave.matched.length}/{mustTotal} × {MUST_HAVE_WEIGHT} = {mustPoints.toFixed(1)}, plus{" "}
      {niceToHave.matched.length}/{niceTotal} × {NICE_TO_HAVE_WEIGHT} = {nicePoints.toFixed(1)}, rounds to{" "}
      <span className="font-semibold text-slate-50">{score}</span>
    </p>
  );
}

function MatchRecommendations({ items }: { items: MatchRecommendation[] }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-2xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
            <Lightbulb aria-hidden="true" size={18} />
          </div>
          <div>
            <CardTitle>How to close the gaps</CardTitle>
            <CardDescription>Must-haves first. Each one names a missing skill and the line to change.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3 text-sm text-slate-300">
          {items.map((item) => (
            <li className="rounded-2xl border border-slate-800 bg-slate-800/60 px-4 py-3 leading-6" key={item.skill}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-50">{item.skill}</span>
                <span
                  className={
                    item.requirement === "mustHave"
                      ? "rounded-full border border-red-500/20 bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-300"
                      : "rounded-full border border-slate-600/40 bg-slate-700/30 px-2 py-0.5 text-xs font-semibold text-slate-400"
                  }
                >
                  {item.requirement === "mustHave" ? "Must-have" : "Nice-to-have"}
                </span>
              </div>
              <p className="mt-1">{item.action}</p>
              {item.anchorText ? (
                <blockquote className="mt-2 border-l-2 border-slate-700 pl-3 text-xs italic leading-5 text-slate-400">
                  &ldquo;{item.anchorText}&rdquo;
                </blockquote>
              ) : null}
              {item.rewrite ? (
                <p className="mt-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs leading-5 text-emerald-200">
                  <span className="font-semibold text-emerald-400">Try: </span>
                  {item.rewrite}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

export function MatchDetails({ jobDescription, match }: MatchDetailsProps) {
  const matchScore = typeof match.matchScore === "number" ? match.matchScore : 0;
  const mustHave = match.requirementBreakdown?.mustHave ?? deriveSplit(jobDescription?.mustHaveSkills ?? [], match);
  const niceToHave = match.requirementBreakdown?.niceToHave ?? deriveSplit(jobDescription?.niceToHaveSkills ?? [], match);
  const hasRequirements = Boolean(
    mustHave.matched.length + mustHave.missing.length + niceToHave.matched.length + niceToHave.missing.length,
  );
  const details = match.recommendationDetails ?? [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Match overview</CardTitle>
              <CardDescription>
                Created {formatDate(match.createdAt)}
                {jobDescription ? ` against ${jobDescription.title}` : ""}.
              </CardDescription>
            </div>
            <StatusBadge status={match.status} />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
            <ScoreCircle label="Match score" score={matchScore} />
            <div className="grid gap-4 sm:grid-cols-2">
              <MetricTile icon={CheckCircle2} label="Skills found" value={String(match.matchedSkills.length)} />
              <MetricTile icon={AlertTriangle} label="Skills missing" value={String(match.missingSkills.length)} />
              <MetricTile icon={Bot} label="Requirements read by" value={match.aiModel || "Not available"} />
              <MetricTile icon={Scale} label="Score computed by" value="Text match in code" />
            </div>
          </div>

          {match.errorMessage ? (
            <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-400" role="alert">
              {match.errorMessage}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>How the score adds up</CardTitle>
          <CardDescription>
            The model only reads the job post and lists its required skills. Checking each skill against your resume,
            including common alternative spellings, and weighting must-haves over nice-to-haves is done in code.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {hasRequirements ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <RequirementColumn group={mustHave} title="Must-have" weight={MUST_HAVE_WEIGHT} />
                <RequirementColumn group={niceToHave} title="Nice-to-have" weight={NICE_TO_HAVE_WEIGHT} />
              </div>
              <ScoreFormula mustHave={mustHave} niceToHave={niceToHave} score={matchScore} />
            </>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <RequirementColumn group={{ matched: match.matchedSkills, missing: [] }} title="Found in resume" />
              <RequirementColumn group={{ matched: [], missing: match.missingSkills }} title="Not found" />
            </div>
          )}
        </CardContent>
      </Card>

      {details.length ? (
        <MatchRecommendations items={details} />
      ) : match.missingSkills.length === 0 && match.status === "completed" ? (
        <Card>
          <CardContent className="text-sm text-slate-400">
            Every listed skill was found in the resume, so there are no gaps to close.
          </CardContent>
        </Card>
      ) : (
        <ResultCard
          icon={Lightbulb}
          items={match.recommendations}
          title="How to close the gaps"
          tone="border-amber-500/20 bg-amber-500/10 text-amber-400"
        />
      )}
    </div>
  );
}
