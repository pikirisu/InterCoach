import {
  createAnalysisForResume,
  getAnalysisForUser,
  getAnalysesForUser,
  getResumeAnalysesForUser,
  serializeAnalysisRecord,
  serializeAnalysisSummaryRecord,
} from "./analysis.service.js";
import { ApiResponse } from "../../utils/api-response.js";

export const createAnalysis = async (req, res) => {
  const { analysis, reused } = await createAnalysisForResume({
    resumeId: req.params.resumeId,
    userId: req.user._id,
  });

  // An identical earlier analysis of this same resume is returned as-is: 200,
  // not 201, because nothing new was created.
  const statusCode = reused === "same" ? 200 : 201;

  return res.status(statusCode).json(
    new ApiResponse(
      statusCode,
      {
        analysis: serializeAnalysisRecord(analysis),
        reused: Boolean(reused),
      },
      reused
        ? "Resume text and scoring version unchanged; reused the earlier result"
        : "Analysis created successfully",
    ),
  );
};

export const getAnalysis = async (req, res) => {
  const analysis = await getAnalysisForUser({
    analysisId: req.params.analysisId,
    userId: req.user._id,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        analysis: serializeAnalysisRecord(analysis),
      },
      "Analysis fetched successfully",
    ),
  );
};

export const getResumeAnalysisHistory = async (req, res) => {
  const analyses = await getResumeAnalysesForUser({
    resumeId: req.params.resumeId,
    userId: req.user._id,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        analyses: analyses.map((analysis) => serializeAnalysisRecord(analysis)),
      },
      "Analysis history fetched successfully",
    ),
  );
};

export const listAnalyses = async (req, res) => {
  const analyses = await getAnalysesForUser({ userId: req.user._id });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        analyses: analyses.map((analysis) => serializeAnalysisSummaryRecord(analysis)),
      },
      "Analyses fetched successfully",
    ),
  );
};
