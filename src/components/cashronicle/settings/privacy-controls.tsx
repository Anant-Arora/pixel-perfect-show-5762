import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { signOut } from "@/services/authentication";

const purposes = {
  financial: "Process statements and store cleaned transactions",
  external_ai: "Send filtered financial summaries and submitted questions to Gemini",
  behavioural: "Analyse account habits and store voluntary labels and experiments",
  journal: "Store private purchase reflections separately",
  recommendations: "Store personalised reminders and decision history",
  memory: "Save chat history and include recent messages in answers",
  adaptive: "Allow adaptive learning (reserved, inactive)",
  research: "Allow participation in research",
  notifications: "Allow reminders and notifications",
};
type Purpose = keyof typeof purposes;
type Preferences = { policy_version: string; permissions: Record<Purpose, boolean> };

export function PrivacyControls() {
  const [choices, set] = useState<Preferences>();
  const [note, notify] = useState("");
  const [busy, lock] = useState(false);
  const [password, change] = useState("");
  const [factor, enroll] = useState<{ id: string; qr: string }>();
  const [code, setCode] = useState("");
  useEffect(() => {
    let alive = true;
    apiRequest<Preferences>("/privacy/consent?include_adaptive=true")
      .then((r) => {
        if (alive) set(r);
      })
      .catch(() => {
        if (alive) notify("Permissions unavailable. Reload to try again.");
      });
    return () => {
      alive = false;
    };
  }, []);
  async function run(action: () => Promise<void>) {
    lock(true);
    notify("");
    try {
      await action();
    } catch {
      notify("Could not complete this change. Check your session and try again.");
    } finally {
      lock(false);
    }
  }
  async function toggle(purpose: Purpose) {
    if (!choices) return;
    const granted = !choices.permissions[purpose];
    if (
      purpose === "memory" &&
      !granted &&
      !confirm("Withdraw permission and permanently clear saved chat?")
    )
      return;
    if (
      !granted &&
      ["financial", "journal", "behavioural", "recommendations", "notifications"].includes(
        purpose,
      ) &&
      !confirm("Withdraw permission and erase linked optional data across all accounts?")
    )
      return;
    await apiRequest("/privacy/consent", {
      method: "PUT",
      body: JSON.stringify({ purpose, granted, policy_version: choices.policy_version }),
    });
    set({ ...choices, permissions: { ...choices.permissions, [purpose]: granted } });
    notify("Permission updated.");
  }
  return (
    <section className="st-card">
      <h3>Permissions and account security</h3>
      <p className="st-sub">
        All choices start off. Turning off memory clears chats. Withdrawing journal or behavioural
        permission removes its data. Turning off behavioural analysis, recommendations or
        notifications clears reminder settings and history. Withdrawing financial permission clears
        all optional habit data and journal entries. Research and adaptive learning remain inactive.
      </p>
      <fieldset disabled={busy} style={{ display: "grid", gap: 12 }}>
        {choices && (
          <>
            <legend>Policy {choices.policy_version}</legend>
            {(Object.keys(purposes) as Purpose[]).map((p) => (
              <label key={p}>
                <input
                  type="checkbox"
                  checked={choices.permissions[p] === true}
                  onChange={() => void run(() => toggle(p))}
                />{" "}
                {purposes[p]}
              </label>
            ))}
          </>
        )}
        <button
          type="button"
          className="cr-link"
          onClick={() =>
            void run(async () => {
              const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
              if (error) throw error;
              enroll({ id: data.id, qr: data.totp.qr_code });
            })
          }
        >
          Set up an authenticator app
        </button>
        {factor && (
          <>
            <img src={factor.qr} width={180} alt="Private authenticator setup code" />
            <input
              aria-label="Authenticator code"
              autoComplete="one-time-code"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button
              type="button"
              onClick={() =>
                void run(async () => {
                  const { error } = await supabase.auth.mfa.challengeAndVerify({
                    factorId: factor.id,
                    code,
                  });
                  if (error) throw error;
                  enroll(undefined);
                  setCode("");
                  notify("Authenticator verified.");
                })
              }
            >
              Verify code
            </button>
          </>
        )}
        <label>
          Current password for account deletion{" "}
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={!password}
          onClick={() =>
            void run(async () => {
              if (
                !confirm("Permanently delete your account and all associated application records?")
              )
                return;
              change("");
              await apiRequest("/privacy/account", {
                method: "DELETE",
                body: JSON.stringify({ password }),
              });
              await signOut();
              window.location.replace("/");
            })
          }
        >
          Delete account permanently
        </button>
      </fieldset>
      <p role="status">{note}</p>
    </section>
  );
}
