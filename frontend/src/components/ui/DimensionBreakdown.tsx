import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./Card";
import type { AnalysisDimension, AnalysisLevel, ResumeSignals } from "../../types/analysis";
import { cn } from "../../utils/cn";

interface DimensionBreakdownProps {
  dimensions: AnalysisDimension[];
  overallScore?: number;
  signals?: ResumeSignals | null;
}

// Mirrors LEVEL_POINTS in src/utils/analysisRubric.js. The overall score is
// sum(points / 3 * weight), rounded once at the end.
const LEVELS: AnalysisLevel[] = ["weak", "adequate", "strong", "exceptional"];
const MAX_LEVEL_POINTS = LEVELS.length - 1;

const LEVEL_FILL: Record<AnalysisLevel, string> = {
  weak: "bg-red-400",
  adequate: "bg-amber-400",
  strong: "bg-sky-400",
  exceptional: "bg-emerald-400",
};

const LEVEL_TEXT: Record<AnalysisLevel, string> = {
  weak: "text-red-300",
  adequate: "text-amber-300",
  strong: "text-sky-300",
  exceptional: "text-emerald-300",
};

const earnedPoints = (dimension: AnalysisDimension) =>
  (LEVELS.indexOf(dimension.level) / MAX_LEVEL_POINTS) * dimension.weight;

const formatPoints = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

function RatingStrip({ level }: { level: AnalysisLevel }) {
  const reached = LEVELS.indexOf(level);

  return (
    <div aria-hidden="true" className="grid grid-cols-4 gap-1">
      {LEVELS.map((step, index) => (
        <span
          className={cn("h-2 rounded-sm", index <= reached ? LEVEL_FILL[level] : "bg-slate-800")}
          key={step}
        />
      ))}
    </div>
  );
}

function SignalsSummary({ signals }: { signals: ResumeSignals }) {
  const { bulletCount, clichesFound, quantifiedBulletCount } = signals;

  return (
    <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm leading-6 text-slate-400">
      <p className="font-medium text-slate-200">Counted in code</p>
      <ul className="mt-1 space-y-0.5">
        <li>
          {bulletCount ? (
            <>
              <span className="tabular-nums text-slate-200">{quantifiedBulletCount}</span> of{" "}
              <span className="tabular-nums text-slate-200">{bulletCount}</span> bullet points contain a number.
            </>
          ) : (
            "No bullet points were detected in the extracted text."
          )}
        </li>
        <li>
          {clichesFound.length
            ? `Stock phrases: ${clichesFound.join(", ")}.`
            : "No stock phrases such as “team player”."}
        </li>
      </ul>
    </div>
  );
}

export function DimensionBreakdown({ dimensions, overallScore, signals }: DimensionBreakdownProps) {
  const total = dimensions.reduce((sum, dimension) => sum + earnedPoints(dimension), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>How the score adds up</CardTitle>
        <CardDescription>
          The model picks one of four ratings per area. The points are worked out in code from fixed weights, so
          the same ratings always give the same score.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-3 hidden grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_5.5rem] gap-4 text-xs text-slate-500 sm:grid">
          <span>Area</span>
          <span className="grid grid-cols-4 gap-1">
            {LEVELS.map((level) => (
              <span className="capitalize" key={level}>
                {level}
              </span>
            ))}
          </span>
          <span className="text-right">Points</span>
        </div>

        <ul className="divide-y divide-slate-800">
          {dimensions.map((dimension) => (
            <li
              className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_5.5rem] sm:items-center sm:gap-4"
              key={dimension.key}
            >
              <div>
                <p className="text-sm font-medium text-slate-100">{dimension.label}</p>
                <p className="text-xs text-slate-500">
                  Worth {dimension.weight} ·{" "}
                  <span className={cn("capitalize", LEVEL_TEXT[dimension.level])}>{dimension.level}</span>
                </p>
              </div>
              <div aria-label={`${dimension.label}: rated ${dimension.level}`} role="img">
                <RatingStrip level={dimension.level} />
              </div>
              <p className="text-sm tabular-nums text-slate-300 sm:text-right">
                <span className="font-semibold text-slate-50">{formatPoints(earnedPoints(dimension))}</span>
                <span className="text-slate-500"> / {dimension.weight}</span>
              </p>
              {dimension.adjustment ? (
                <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs leading-5 text-amber-200 sm:col-span-3">
                  The model rated this <span className="font-semibold">{dimension.adjustment.from}</span>. Code lowered it
                  to <span className="font-semibold">{dimension.adjustment.to}</span>: {dimension.adjustment.reason}.
                </p>
              ) : null}
            </li>
          ))}
        </ul>

        <div className="mt-2 flex items-baseline justify-between border-t border-slate-700 pt-3 text-sm">
          <span className="text-slate-400">Total</span>
          <span className="tabular-nums text-slate-300">
            {formatPoints(Math.round(total * 10) / 10)}
            {typeof overallScore === "number" ? (
              <>
                <span className="text-slate-500"> rounds to </span>
                <span className="font-semibold text-slate-50">{overallScore}</span>
              </>
            ) : null}
          </span>
        </div>

        {signals ? <SignalsSummary signals={signals} /> : null}
      </CardContent>
    </Card>
  );
}
