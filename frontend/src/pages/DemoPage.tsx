import { FileSearch, ShieldX, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";

import { LinkButton } from "../components/ui";
import { demoData, getDiscardedFindings } from "../demo/demoData";
import { AnalysisDetails } from "../features/analysis/components/AnalysisDetails";
import { MatchDetails } from "../features/match/components/MatchDetails";
import { useAuth } from "../hooks/useAuth";
import { cn } from "../utils/cn";

type DemoTab = "analysis" | "match";

const { analysis, jobDescription, match, recordedModelOutput, resume } = demoData;

const dimensionLabel = (key: string) => analysis.dimensions?.find((dimension) => dimension.key === key)?.label ?? key;

const modelFindingCount = Object.values(recordedModelOutput.dimensions).reduce(
  (count, dimension) => count + (dimension.strength ? 1 : 0) + (dimension.weakness ? 1 : 0),
  0,
);
const keptFindingCount = (analysis.strengthDetails?.length ?? 0) + (analysis.weaknessDetails?.length ?? 0);
const discarded = getDiscardedFindings(demoData);
const modelFirstFix = recordedModelOutput.recommendations[0];
const adjustedDimensions = (analysis.dimensions ?? []).filter((dimension) => dimension.adjustment);
const signals = analysis.signals;
const rankedFirstFix = analysis.recommendationDetails?.[0];

function PipelineStep({ children, step, title }: { children: ReactNode; step: number; title: string }) {
  return (
    <li className="relative border-l border-slate-800 pb-8 pl-8 last:pb-0">
      <span className="absolute -left-3.5 top-0 flex size-7 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-xs font-semibold tabular-nums text-slate-300">
        {step}
      </span>
      <h3 className="text-base font-semibold text-slate-50">{title}</h3>
      <div className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{children}</div>
    </li>
  );
}

function Pipeline() {
  return (
    <ol className="ml-3.5">
      <PipelineStep step={1} title="The model reads the resume">
        It rates six areas on a four-step scale and backs each finding with a line copied from the resume.
        Here it wrote {modelFindingCount} findings and {recordedModelOutput.recommendations.length} suggested fixes.
      </PipelineStep>

      <PipelineStep step={2} title="Code checks every quote">
        <p>
          Each quote is searched for in the resume text. {keptFindingCount} of {modelFindingCount} findings passed.
          Anything the model made up is dropped before you see it:
        </p>
        {discarded.map((item) => (
          <div
            className="mt-3 flex gap-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3"
            key={`${item.dimensionKey}-${item.findingType}`}
          >
            <ShieldX aria-hidden="true" className="mt-0.5 shrink-0 text-red-400" size={16} />
            <div>
              <p className="text-slate-200">
                &ldquo;{item.finding?.evidenceText ?? "Unknown quote"}&rdquo;
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {dimensionLabel(item.dimensionKey)} {item.findingType}, discarded: {item.reason}.
              </p>
            </div>
          </div>
        ))}
      </PipelineStep>

      <PipelineStep step={3} title="Code checks the ratings against what it can count">
        <p>
          {signals
            ? `It counted ${signals.quantifiedBulletCount} of ${signals.bulletCount} bullets with a number and ${signals.clichesFound.length} stock phrases. `
            : ""}
          A rating those counts contradict is lowered, never raised.
        </p>
        {adjustedDimensions.map((dimension) => (
          <p
            className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-amber-100"
            key={dimension.key}
          >
            {dimension.label}: the model said <span className="font-semibold">{dimension.adjustment?.from}</span>, code
            set it to <span className="font-semibold">{dimension.adjustment?.to}</span>.
          </p>
        ))}
      </PipelineStep>

      <PipelineStep step={4} title="Code works out the score">
        Each rating is worth fixed points, weighted by how much that area matters. The model never outputs a
        number, so the same ratings always give the same{" "}
        <span className="font-semibold text-slate-200">{analysis.overallScore}</span>. Running the same resume again
        returns the stored result rather than asking the model twice.
      </PipelineStep>

      <PipelineStep step={5} title="Code ranks the fixes">
        Fixes are ordered by how many points they could recover, not by the order the model wrote them. The model
        listed {dimensionLabel(modelFirstFix?.dimension ?? "")} first; ranked by upside,{" "}
        {rankedFirstFix ? (
          <>
            {rankedFirstFix.dimensionLabel} comes first at up to +{rankedFirstFix.scoreUpside} points.
          </>
        ) : (
          "the order changes."
        )}
      </PipelineStep>
    </ol>
  );
}

export function DemoPage() {
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = useState<DemoTab>("analysis");

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-xl">
        <nav aria-label="Demo navigation" className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link className="flex items-center gap-3 text-sm font-semibold" to="/">
            <span className="flex size-9 items-center justify-center rounded-xl bg-blue-500 text-white">
              <Sparkles aria-hidden="true" size={17} />
            </span>
            InterCoach
            <span className="rounded-full border border-slate-700 px-2 py-0.5 text-xs font-medium text-slate-400">Demo</span>
          </Link>
          <LinkButton size="sm" to={isAuthenticated ? "/app" : "/login"} variant="secondary">
            {isAuthenticated ? "Open your workspace" : "Log in"}
          </LinkButton>
        </nav>
      </header>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <section className="grid gap-10 border-b border-slate-800 py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:py-16">
          <div>
            <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">A full analysis of one resume</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-400">
              Jordan Avery is a made-up backend engineer. Their resume was analysed once and the model&rsquo;s answer
              was saved. Everything below ran that answer through the same code the app uses, so the score, the
              discarded finding and the order of fixes are real output, not a mock-up.
            </p>
            <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
              <FileSearch aria-hidden="true" size={16} />
              Rubric {demoData.rubricVersion}, prompt {demoData.promptVersion}
            </p>
          </div>
          <Pipeline />
        </section>

        <div aria-label="Demo views" className="mt-8 flex gap-1 border-b border-slate-800" role="tablist">
          {(
            [
              { id: "analysis", label: "Resume analysis" },
              { id: "match", label: `Match: ${jobDescription.title}` },
            ] as const
          ).map((item) => (
            <button
              aria-controls={`demo-panel-${item.id}`}
              aria-selected={tab === item.id}
              className={cn(
                "-mb-px border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:bg-slate-900",
                tab === item.id ? "border-blue-400 text-slate-50" : "border-transparent text-slate-500 hover:text-slate-200",
              )}
              id={`demo-tab-${item.id}`}
              key={item.id}
              onClick={() => setTab(item.id)}
              role="tab"
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>

        <section
          aria-labelledby={`demo-tab-${tab}`}
          className="py-8"
          id={`demo-panel-${tab}`}
          role="tabpanel"
        >
          {tab === "analysis" ? (
            <AnalysisDetails analysis={analysis} resume={resume} />
          ) : (
            <MatchDetails jobDescription={jobDescription} match={match} />
          )}
        </section>

        <section className="mb-16 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Run it on your own resume</h2>
            <p className="mt-1 text-sm text-slate-400">
              New sign-ups are paused for now. If you already have an account, log in to upload a PDF.
            </p>
          </div>
          <LinkButton to={isAuthenticated ? "/app/upload" : "/login"}>
            {isAuthenticated ? "Upload a resume" : "Log in"}
          </LinkButton>
        </section>
      </div>
    </main>
  );
}
