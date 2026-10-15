export type ProfileResponse = {
  id: string;
  display_name: string | null;
  currency: string | null;
  monthly_budget: number | null;
  main_goal: string | null;
  onboarding_done: boolean;
  preferences?: Record<string, unknown>;
};

export type UploadResponse = {
  upload_id: string;
  summary_id: string;
  rows_found: number;
  rows_accepted: number;
  rows_rejected: number;
  period_start: string | null;
  period_end: string | null;
  months_available: number;
  processing_status: string;
};

export type NudgeEvidence = { fact: string };

export type NudgePayload = {
  verdict: string;
  reason: string;
  evidence: NudgeEvidence[];
  suggestion: string;
  confidence: string;
};

export type NudgeResponse = {
  nudge_id: string | null;
  nudge: NudgePayload;
  source: string;
  fallback_used: boolean;
};

export type ChatAnswerResponse = {
  answer: string;
  data_facts?: string[];
  general_perspective?: string | null;
  interpretation?: string | null;
  safety_note?: string | null;
  needs_clarification?: boolean;
  clarification_question?: string | null;
};

export type SpendingAnalysisResponse = {
  summary: string;
  data_facts: string[];
  observations: string[];
  optional_suggestions: string[];
  limitations: string[];
};

export type FeedbackResponse = {
  feedback_id: string;
  saved: boolean;
};
