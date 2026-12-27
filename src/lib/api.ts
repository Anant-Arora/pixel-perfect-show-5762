import { getSession } from "@/lib/cashronicle/session";
import { invalidate } from "@/services/authentication";
import { supabase } from "@/lib/supabase";
import type {
  ChatAnswerResponse,
  FeedbackResponse,
  NudgeResponse,
  ProfileResponse,
  SpendingAnalysisResponse,
  UploadResponse,
} from "@/lib/api-types";

const API_URL = import.meta.env["VITE_API_URL"];
if (API_URL && import.meta.env.PROD && new URL(API_URL).protocol !== "https:")
  throw new Error("HTTPS API required");

if (!API_URL) {
  throw new Error("VITE_API_URL is missing. Add it to .env.local.");
}

export async function getAccessToken(): Promise<string> {
  const owner = getSession()?.id;
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw new Error("Could not get the Supabase session.");
  }

  const token = data.session?.access_token;

  if (!token || !owner || owner !== data.session?.user.id || owner !== getSession()?.id) {
    throw new Error("You are not signed in.");
  }

  return token;
}

function formatApiError(data: unknown, status: number): string {
  if (!data || typeof data !== "object") {
    return `Something went wrong (${status}). Please try again.`;
  }

  const detail = (data as { detail?: unknown }).detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg: unknown }).msg);
        }
        return "";
      })
      .filter(Boolean);

    if (messages.length > 0) {
      return messages.join(" ");
    }
  }

  return `Something went wrong (${status}). Please try again.`;
}

async function parseResponse(response: Response): Promise<unknown> {
  const responseText = await response.text();

  if (!responseText) {
    return null;
  }

  try {
    return JSON.parse(responseText, (_, value) => {
      if (typeof value === "number" && Number.isInteger(value) && !Number.isSafeInteger(value))
        throw Error("Integer precision exceeded");
      return value;
    }) as unknown;
  } catch {
    throw new Error("The server returned an unexpected response. Please try again.");
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const owner = getSession()?.id;
  const token = await getAccessToken();

  const headers = new Headers(options.headers ?? {});

  if (
    !headers.has("Content-Type") &&
    options.body !== undefined &&
    !(options.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    redirect: "error",
    cache: "no-store",
    headers,
  });

  const responseData = await parseResponse(response);

  if (owner !== getSession()?.id) throw new Error("Account changed.");
  if (response.status === 401) invalidate();
  if (!response.ok) {
    throw new Error(formatApiError(responseData, response.status));
  }

  return responseData as T;
}

export async function apiUploadCsv(file: File): Promise<UploadResponse> {
  const owner = getSession()?.id;
  const token = await getAccessToken();
  const formData = new FormData();
  formData.append("file", file, "statement.csv");

  const response = await fetch(`${API_URL}/upload`, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const responseData = await parseResponse(response);

  if (owner !== getSession()?.id) throw new Error("Account changed.");
  if (response.status === 401) invalidate();
  if (!response.ok) {
    throw new Error(formatApiError(responseData, response.status));
  }

  return responseData as UploadResponse;
}

export function getProfile() {
  return apiRequest<ProfileResponse>("/profile");
}

export function saveProfile(body: {
  monthly_budget?: number | null;
  main_goal?: string | null;
  preferences?: Record<string, unknown> | null;
}) {
  return apiRequest<ProfileResponse>("/profile", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function createNudge(body: {
  merchant: string;
  item: string;
  amount: number;
  category?: string | null;
}) {
  return apiRequest<NudgeResponse>("/nudge", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function askQuestion(question: string) {
  return apiRequest<ChatAnswerResponse>("/ask", {
    method: "POST",
    body: JSON.stringify({ question }),
  });
}

export function getInsights() {
  return apiRequest<SpendingAnalysisResponse>("/insights");
}

export function saveNudgeFeedback(body: {
  nudge_id: string;
  feedback: string;
  comment?: string | null;
}) {
  return apiRequest<FeedbackResponse>("/feedback", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
