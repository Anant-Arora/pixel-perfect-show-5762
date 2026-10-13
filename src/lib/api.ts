import { supabase } from "@/lib/supabase";

const API_URL = import.meta.env.VITE_API_URL;

if (!API_URL) {
  throw new Error("VITE_API_URL is missing. Add it to .env.local.");
}

export async function getAccessToken(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw new Error("Could not get the Supabase session.");
  }

  const token = data.session?.access_token;

  if (!token) {
    throw new Error("You are not signed in.");
  }

  return token;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAccessToken();

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });

  const responseText = await response.text();
  const responseData = responseText ? JSON.parse(responseText) : null;

  if (!response.ok) {
    const message =
      responseData?.detail ??
      `Request failed with status ${response.status}.`;

    throw new Error(message);
  }

  return responseData as T;
}