import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";

import { PageHeader } from "../components/layout/PageHeader";
import { Card, CardContent, CardHeader, ErrorState, LinkButton, Skeleton } from "../components/ui";
import { JobDescriptionService } from "../features/jobDescription/JobDescriptionService";
import { MatchDetails } from "../features/match/components/MatchDetails";
import { MatchService } from "../features/match/MatchService";
import type { JobDescriptionDetail } from "../types/jobDescription";
import type { MatchRecord } from "../types/match";
import type { ResumeDetail } from "../types/resume";
import { ResumeService } from "../features/resume/ResumeService";
import { getApiErrorMessage } from "../utils/apiError";

function MatchDetailsSkeleton() {
  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
        <Skeleton className="h-11 w-32" />
      </div>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex justify-between gap-4">
              <div className="space-y-2"><Skeleton className="h-6 w-44" /><Skeleton className="h-4 w-32" /></div>
              <Skeleton className="h-7 w-20 rounded-full" />
            </div>
          </CardHeader>
          <CardContent><div className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 3 }).map((_, index) => <Skeleton className="h-28 w-full" key={index} />)}</div></CardContent>
        </Card>
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  );
}

export function MatchDetailsPage() {
  const { matchId } = useParams();
  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [resume, setResume] = useState<ResumeDetail | null>(null);
  const [jobDescription, setJobDescription] = useState<JobDescriptionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadMatch = useCallback(async () => {
    if (!matchId) {
      setError("Match id is missing.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await MatchService.getMatch(matchId);
      const nextMatch = response.data.match;
      setMatch(nextMatch);

      try {
        const resumeResponse = await ResumeService.getResume(nextMatch.resumeId);
        setResume(resumeResponse.data.resume);
      } catch {
        setResume(null);
      }

      try {
        const jobDescriptionResponse = await JobDescriptionService.getJobDescription(nextMatch.jobDescriptionId);
        setJobDescription(jobDescriptionResponse.data.jobDescription);
      } catch {
        setJobDescription(null);
      }
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void loadMatch();
  }, [loadMatch]);

  if (isLoading) {
    return <MatchDetailsSkeleton />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadMatch} title="Unable to load match" />;
  }

  if (!match) {
    return <ErrorState message="The requested match could not be found." title="Match unavailable" />;
  }

  return (
    <div className="animate-surface-in">
      <PageHeader
        actions={
          resume ? (
            <LinkButton to={`/app/resumes/${resume.resumeId}`} variant="secondary">
              <ArrowLeft aria-hidden="true" size={16} />
              Resume
            </LinkButton>
          ) : null
        }
        description={
          jobDescription
            ? `Skill coverage between ${resume?.fileName ?? "this resume"} and ${jobDescription.title}.`
            : "Skill coverage computed from actual matches against the job description text."
        }
        eyebrow="Job description match"
        title="Match Results"
      />

      <MatchDetails jobDescription={jobDescription} match={match} />
    </div>
  );
}
