import { ArrowRight, Quote, Scale, ShieldCheck, Sparkles, Target } from "lucide-react";
import { Link } from "react-router";

import { LinkButton } from "../components/ui";
import { demoData } from "../demo/demoData";
import { useAuth } from "../hooks/useAuth";
import type { AnalysisLevel } from "../types/analysis";
import { cn } from "../utils/cn";

const featureCards = [
  {
    description:
      "Six areas, each rated on a four-step scale. The points come from fixed weights, so you can add them up yourself.",
    icon: Scale,
    title: "A score you can check",
  },
  {
    description:
      "Every strength and weakness quotes the line it is about. Quotes that are not in your resume are thrown out.",
    icon: Quote,
    title: "Every finding points at a line",
  },
  {
    description:
      "Suggestions are ordered by how many points they can win back, and most come with a rewrite ready to paste.",
    icon: Target,
    title: "Fixes ranked by what they are worth",
  },
];

const workflowSteps = [
  "Upload a PDF resume",
  "Get rated on six areas",
  "Fix the highest-value lines first",
  "Check your fit against a job post",
];

const LEVELS: AnalysisLevel[] = ["weak", "adequate", "strong", "exceptional"];

const LEVEL_FILL: Record<AnalysisLevel, string> = {
  weak: "bg-red-400",
  adequate: "bg-amber-400",
  strong: "bg-sky-400",
  exceptional: "bg-emerald-400",
};

function LogoMark() {
  return (
    <span className="flex size-10 items-center justify-center rounded-2xl bg-blue-500 text-white">
      <Sparkles aria-hidden="true" size={19} />
    </span>
  );
}

/** A slice of the real demo analysis, not a mock-up. */
function ProductPreview() {
  const { analysis, resume } = demoData;
  const topFix = analysis.recommendationDetails?.[0];

  return (
    <div className="mx-auto mt-14 max-w-5xl text-left">
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3 text-sm">
          <span className="font-medium text-slate-300">{resume.fileName}</span>
          <Link className="flex items-center gap-1.5 text-blue-300 hover:text-blue-200" to="/demo">
            Open full analysis <ArrowRight aria-hidden="true" size={14} />
          </Link>
        </div>

        <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="p-5 sm:p-7">
            <div className="flex items-baseline gap-3">
              <p className="text-5xl font-semibold tabular-nums">{analysis.overallScore}</p>
              <p className="text-slate-400">{analysis.scoreBand}</p>
            </div>
            <ul className="mt-6 space-y-3">
              {analysis.dimensions?.map((dimension) => {
                const reached = LEVELS.indexOf(dimension.level);

                return (
                  <li className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-4" key={dimension.key}>
                    <span className="truncate text-sm text-slate-300">{dimension.label}</span>
                    <span aria-label={`${dimension.label}: ${dimension.level}`} className="grid grid-cols-4 gap-1" role="img">
                      {LEVELS.map((level, index) => (
                        <span
                          className={cn("h-2 rounded-sm", index <= reached ? LEVEL_FILL[dimension.level] : "bg-slate-800")}
                          key={level}
                        />
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {topFix ? (
            <section className="border-t border-slate-800 bg-slate-950/50 p-5 sm:p-7 lg:border-l lg:border-t-0">
              <p className="text-sm font-semibold text-slate-200">Fix this first</p>
              <p className="mt-1 text-xs text-slate-500">
                {topFix.dimensionLabel}, up to +{topFix.scoreUpside} points
              </p>
              <p className="mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-200 line-through decoration-red-400/60">
                {topFix.evidenceText}
              </p>
              <p className="mt-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">{topFix.rewrite}</p>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <main className="bg-slate-950 text-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/85 backdrop-blur-xl">
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8" aria-label="Public navigation">
          <Link className="flex items-center gap-3 text-sm font-semibold" to="/">
            <LogoMark />
            <span>InterCoach</span>
          </Link>
          <div className="hidden items-center gap-7 text-sm font-semibold text-slate-400 md:flex">
            <a className="transition hover:text-slate-50" href="#features">How it works</a>
            <Link className="transition hover:text-slate-50" to="/demo">Demo</Link>
          </div>
          <LinkButton size="sm" to={isAuthenticated ? "/app" : "/login"} variant={isAuthenticated ? "primary" : "ghost"}>
            {isAuthenticated ? "Open app" : "Log in"}
          </LinkButton>
        </nav>
      </header>

      <section className="premium-grid overflow-hidden border-b border-slate-800 bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-20 text-center sm:px-6 lg:px-8 lg:pb-20 lg:pt-24">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-slate-400">
            <ShieldCheck aria-hidden="true" className="text-blue-400" size={16} />
            Every finding is checked against your resume text
          </div>
          <h1 className="mx-auto mt-8 max-w-3xl text-4xl font-semibold leading-[1.1] text-slate-50 sm:text-6xl">
            Resume feedback that shows its working
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-400">
            InterCoach rates your resume on six areas, quotes the exact line behind each finding, and ranks the fixes
            by how many points they win back.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <LinkButton className="w-full sm:w-auto" to="/demo">
              See a full analysis
              <ArrowRight aria-hidden="true" size={17} />
            </LinkButton>
            <LinkButton className="w-full sm:w-auto" to={isAuthenticated ? "/app/upload" : "/login"} variant="secondary">
              {isAuthenticated ? "Analyse my resume" : "Log in to analyse yours"}
            </LinkButton>
          </div>
          <ProductPreview />
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-4 py-16 sm:px-6 md:grid-cols-3 lg:px-8" id="features">
        {featureCards.map((feature) => {
          const Icon = feature.icon;

          return (
            <article className="rounded-2xl border border-slate-800 bg-slate-900 p-6" key={feature.title}>
              <div className="flex size-11 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
                <Icon aria-hidden="true" size={21} />
              </div>
              <h2 className="mt-5 text-lg font-semibold text-slate-50">{feature.title}</h2>
              <p className="mt-3 text-sm leading-6 text-slate-400">{feature.description}</p>
            </article>
          );
        })}
      </section>

      <section className="border-y border-slate-800 bg-slate-900/40" id="workflow">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
          <div>
            <h2 className="text-3xl font-semibold text-slate-50">From first upload to a stronger resume</h2>
            <p className="mt-3 text-slate-400">Four steps, in this order.</p>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2">
            {workflowSteps.map((step, index) => (
              <li className="rounded-2xl border border-slate-800 bg-slate-900 p-5" key={step}>
                <div className="flex items-center gap-3">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-blue-500 text-xs font-semibold text-white">{index + 1}</span>
                  <p className="font-semibold text-slate-50">{step}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
