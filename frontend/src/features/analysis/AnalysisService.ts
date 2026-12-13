import { apiClient } from "../../api/client";
import type { ApiSuccess } from "../../types/api";
import type { AnalysisRecord, AnalysisSummary } from "../../types/analysis";

interface AnalysisResponse {
  analysis: AnalysisRecord;
}

interface CreateAnalysisResponse extends AnalysisResponse {
  /** True when an identical earlier analysis was returned instead of a new run. */
  reused: boolean;
}

interface AnalysisListResponse {
  analyses: AnalysisSummary[];
}

interface AnalysisHistoryResponse {
  analyses: AnalysisRecord[];
}

export class AnalysisService {
  static async createAnalysis(resumeId: string) {
    const response = await apiClient.post<ApiSuccess<CreateAnalysisResponse>>(`/analysis/resume/${resumeId}`);

    return response.data;
  }

  /** Every analysis in the account, in one request. */
  static async listAnalyses() {
    const response = await apiClient.get<ApiSuccess<AnalysisListResponse>>("/analysis");

    return response.data;
  }

  static async getAnalysis(analysisId: string) {
    const response = await apiClient.get<ApiSuccess<AnalysisResponse>>(`/analysis/${analysisId}`);

    return response.data;
  }

  static async getResumeAnalysisHistory(resumeId: string) {
    const response = await apiClient.get<ApiSuccess<AnalysisHistoryResponse>>(`/analysis/resume/${resumeId}`);

    return response.data;
  }
}
