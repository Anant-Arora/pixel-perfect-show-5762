import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";

type ProfileResponse = {
  id: string;
  display_name: string | null;
  currency: string | null;
  monthly_budget: number | null;
  main_goal: string | null;
  onboarding_done: boolean | null;
};

export default function ApiProfileTest() {
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isActive = true;

    async function loadProfile() {
      try {
        const data = await apiRequest<ProfileResponse>("/profile");

        if (isActive) {
          setProfile(data);
        }
      } catch (caughtError) {
        if (isActive) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "Unexpected error."
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      isActive = false;
    };
  }, []);

  if (loading) {
    return <p>Loading profile…</p>;
  }

  if (error) {
    return <p>Error: {error}</p>;
  }

  return (
    <div>
      <h2>Backend profile test</h2>
      <p>Name: {profile?.display_name ?? "Not set"}</p>
      <p>Currency: {profile?.currency ?? "Not set"}</p>
      <p>Monthly budget: {profile?.monthly_budget ?? "Not set"}</p>
      <p>Main goal: {profile?.main_goal ?? "Not set"}</p>
    </div>
  );
}