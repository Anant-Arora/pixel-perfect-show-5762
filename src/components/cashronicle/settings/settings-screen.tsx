import { PrivacyControls } from "./privacy-controls";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  Database,
  Download,
  Eraser,
  Info,
  KeyRound,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import "./settings.css";
import { fetchTransactions } from "@/components/cashronicle/transactions/tx-data";
import { computeStats } from "@/components/cashronicle/insights/in-data";
import {
  CURRENCIES,
  DEFAULTS,
  DETAILS,
  NOTES_MAX,
  REMINDERS,
  WATCH,
  buildExport,
  changePassword,
  clearChatHistory,
  deleteAllData,
  download,
  loadSettings,
  money,
  parseBudget,
  saveSettings,
  symbol,
  validate,
  validatePassword,
  type Loaded,
  type Settings,
} from "./st-data";
import { AboutCard, BudgetRing, Choice, ConfirmDialog, GoalCards, ProfileHeader } from "./st-parts";

const TABS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "budget", label: "Budget & goals", icon: Wallet },
  { id: "prefs", label: "Preferences", icon: SlidersHorizontal },
  { id: "privacy", label: "Privacy & data", icon: ShieldCheck },
  { id: "about", label: "About", icon: Info },
] as const;
type Tab = (typeof TABS)[number]["id"];

type Note = { tone: "ok" | "warn" | "err"; text: string };

const style = (i: number) => ({ "--i": i }) as CSSProperties;

function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function SettingsScreen() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [form, setForm] = useState<Settings>(DEFAULTS);
  const [base, setBase] = useState<Settings>(DEFAULTS);
  const [tab, setTab] = useState<Tab>("profile");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<Note | null>(null);
  const [month, setMonth] = useState<{ label: string; total: number } | null>(null);

  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwNote, setPwNote] = useState<Note | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<Note | null>(null);
  const [chatConfirm, setChatConfirm] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatNote, setChatNote] = useState<Note | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteNote, setDeleteNote] = useState<Note | null>(null);

  const demo = loaded?.demo ?? true;
  const dirty = JSON.stringify(form) !== JSON.stringify(base);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const result = await loadSettings();
      setLoaded(result);
      setForm(result.settings);
      setBase(result.settings);
      setStatus("ready");
    } catch {
      setStatus("error");
      return;
    }
    try {
      const data = await fetchTransactions();
      const totals = computeStats(data.items).monthTotals;
      const last = totals[totals.length - 1];
      setMonth(last ? { label: monthLabel(last.month), total: last.total } : null);
    } catch {
      setMonth(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(id);
  }, [toast]);

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleWatch(category: string) {
    setForm((f) => ({
      ...f,
      watch: f.watch.includes(category)
        ? f.watch.filter((c) => c !== category)
        : [...f.watch, category],
    }));
  }

  async function save() {
    const problem = validate(form);
    if (problem) {
      setToast({ tone: "err", text: problem });
      return;
    }
    setSaving(true);
    setToast(null);
    try {
      const result = await saveSettings(form, demo);
      setBase(form);
      if (demo) {
        setToast({
          tone: "warn",
          text: "Saved on this device only. A demo profile has no account to save to.",
        });
      } else if (result.prefsSaved) {
        setToast({ tone: "ok", text: "Settings saved." });
      } else {
        setToast({
          tone: "warn",
          text: "Profile saved. Your preferences are kept on this device only, because the preferences table isn’t available yet.",
        });
      }
    } catch (error) {
      setToast({
        tone: "err",
        text: error instanceof Error ? error.message : "We couldn’t save. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    const problem = validatePassword(pw, pw2);
    if (problem) {
      setPwNote({ tone: "err", text: problem });
      return;
    }
    setPwBusy(true);
    setPwNote(null);
    try {
      await changePassword(pw);
      setPw("");
      setPw2("");
      setPwNote({ tone: "ok", text: "Your password has been changed." });
    } catch (error) {
      setPwNote({
        tone: "err",
        text: error instanceof Error ? error.message : "We couldn’t change your password.",
      });
    } finally {
      setPwBusy(false);
    }
  }

  async function runExport(kind: "json" | "csv") {
    setExporting(true);
    setExportNote(null);
    try {
      const bundle = await buildExport();
      const stamp = new Date().toISOString().slice(0, 10);
      if (kind === "json")
        download(`cashronicle-data-${stamp}.json`, bundle.json, "application/json");
      else
        download(
          `cashronicle-transactions-${stamp}.csv`,
          `\ufeff${bundle.csv}`,
          "text/csv;charset=utf-8",
        );
      setExportNote({
        tone: "ok",
        text: `Downloaded ${bundle.transactions} transactions${kind === "json" ? ` and ${bundle.nudges} nudges` : ""}.`,
      });
    } catch (error) {
      setExportNote({
        tone: "err",
        text: error instanceof Error ? error.message : "We couldn’t export right now.",
      });
    } finally {
      setExporting(false);
    }
  }

  async function runClearChat() {
    setChatBusy(true);
    setChatNote(null);
    try {
      const ok = await clearChatHistory();
      setChatNote(
        ok
          ? { tone: "ok", text: "Chat history cleared." }
          : { tone: "err", text: "We couldn’t clear everything. Please try again." },
      );
      setChatConfirm(false);
    } catch (error) {
      setChatNote({
        tone: "err",
        text: error instanceof Error ? error.message : "We couldn’t clear your chat.",
      });
    } finally {
      setChatBusy(false);
    }
  }

  async function runDelete() {
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const failed = await deleteAllData();
      if (failed.length > 0) {
        setDeleteError(
          "Some data could not be deleted. Nothing else was changed. Please try again.",
        );
        return;
      }
      setDeleteOpen(false);
      setMonth(null);
      setDeleteNote({
        tone: "ok",
        text: "Your uploaded data has been deleted. Your account and sign-in are unchanged.",
      });
      void load();
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "We couldn’t delete your data right now.",
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  const budgetNum = useMemo(
    () => (form.budget.trim() === "" ? null : parseBudget(form.budget)),
    [form.budget],
  );
  const perDay = budgetNum && budgetNum > 0 ? budgetNum / 30 : null;
  const pct =
    month && budgetNum && budgetNum > 0 ? Math.round((month.total / budgetNum) * 100) : null;
  const quick = [10000, 25000, 50000];

  function renderTab() {
    if (tab === "profile") {
      return (
        <>
          <section className="st-card st-rise" style={style(0)}>
            <ProfileHeader
              name={form.name}
              email={loaded?.email ?? ""}
              since={loaded?.since ?? ""}
              demo={demo}
            />
          </section>

          <section className="st-card st-rise" style={style(1)}>
            <h3>Your details</h3>
            <div className="st-field">
              <label htmlFor="st-name">Display name</label>
              <input
                id="st-name"
                className="st-input"
                value={form.name}
                maxLength={60}
                autoComplete="off"
                onChange={(e) => set("name", e.target.value)}
              />
            </div>
            <div className="st-field">
              <span className="st-label" id="st-cur">
                Currency
              </span>
              <div className="st-chips" role="radiogroup" aria-labelledby="st-cur">
                {CURRENCIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={form.currency === c}
                    className="st-chip"
                    onClick={() => set("currency", c)}
                  >
                    {symbol(c)} {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="st-field">
              <label htmlFor="st-email">Email</label>
              <input
                id="st-email"
                className="st-input"
                value={demo ? "Demo profile (no email)" : (loaded?.email ?? "")}
                disabled
                readOnly
              />
              <p className="st-fine">
                Your email is managed by the sign-in system, so it can’t be changed here.
              </p>
            </div>
          </section>

          <form
            className="st-card st-rise"
            style={style(2)}
            onSubmit={(e) => void submitPassword(e)}
          >
            <h3>
              <KeyRound size={16} color="#E8E21A" aria-hidden /> Change password
            </h3>
            {demo ? (
              <p className="st-sub">
                The demo profile has no password. Sign in with a real account to change one.
              </p>
            ) : (
              <>
                <div className="st-two">
                  <div className="st-field">
                    <label htmlFor="st-pw">New password</label>
                    <input
                      id="st-pw"
                      className="st-input"
                      type="password"
                      autoComplete="new-password"
                      value={pw}
                      onChange={(e) => setPw(e.target.value)}
                    />
                  </div>
                  <div className="st-field">
                    <label htmlFor="st-pw2">Confirm new password</label>
                    <input
                      id="st-pw2"
                      className="st-input"
                      type="password"
                      autoComplete="new-password"
                      value={pw2}
                      onChange={(e) => setPw2(e.target.value)}
                    />
                  </div>
                </div>
                <p className="st-fine">At least 8 characters, with a letter and a number.</p>
                {pwNote ? (
                  <p className={`st-msg st-msg-${pwNote.tone}`} role="status">
                    {pwNote.text}
                  </p>
                ) : null}
                <div className="st-actions">
                  <button type="submit" className="st-ghost" disabled={pwBusy || !pw || !pw2}>
                    {pwBusy ? "Changing…" : "Change password"}
                  </button>
                </div>
              </>
            )}
          </form>
        </>
      );
    }

    if (tab === "budget") {
      return (
        <>
          <section className="st-card st-rise" style={style(0)}>
            <h3>
              <Wallet size={16} color="#E8E21A" aria-hidden /> Monthly budget
            </h3>
            <div className="st-field">
              <label htmlFor="st-budget">Budget per month (optional)</label>
              <div className="st-prefix">
                <span aria-hidden>{symbol(form.currency)}</span>
                <input
                  id="st-budget"
                  className="st-input"
                  inputMode="decimal"
                  placeholder="e.g. 25000"
                  value={form.budget}
                  onChange={(e) => set("budget", e.target.value)}
                />
              </div>
            </div>
            <div className="st-chips" aria-label="Quick amounts">
              {quick.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="st-chip"
                  onClick={() => set("budget", String(q))}
                >
                  {money(q, form.currency)}
                </button>
              ))}
            </div>
            <p className="st-sub" aria-live="polite">
              {perDay !== null
                ? `That’s about ${money(perDay, form.currency)} a day (based on a 30-day month).`
                : "Set a number and we’ll show what it works out to per day."}
            </p>
          </section>

          <section className="st-card st-rise" style={style(1)}>
            <h3>This month against your budget</h3>
            {pct !== null && month ? (
              <div className="st-ringrow">
                <BudgetRing pct={pct} />
                <div className="st-ring-text">
                  <b>{month.label}</b>
                  <span>
                    {money(month.total, form.currency)} spent of{" "}
                    {money(budgetNum ?? 0, form.currency)}.
                  </span>
                  <span className="st-fine">
                    The latest month in your statement. It may be a partial month.
                  </span>
                </div>
              </div>
            ) : (
              <p className="st-sub">
                {month
                  ? "Set a monthly budget above to see how much of it the latest month used."
                  : "Upload a statement to see how your spending compares with your budget."}{" "}
                {!month ? (
                  <Link
                    to="/upload"
                    className="st-chip"
                    style={{ display: "inline-flex", alignItems: "center" }}
                  >
                    Upload a statement
                  </Link>
                ) : null}
              </p>
            )}
          </section>

          <section className="st-card st-rise" style={style(2)}>
            <h3>Main goal</h3>
            <p className="st-sub">Pick the one that fits best. You can change it any time.</p>
            <GoalCards value={form.goal} onChange={(id) => set("goal", id)} />
          </section>
        </>
      );
    }

    if (tab === "prefs") {
      return (
        <>
          <section className="st-card st-rise" style={style(0)}>
            <h3>Reminder style</h3>
            <p className="st-sub">How nudges and observations are worded.</p>
            <Choice
              label="Reminder style"
              value={form.reminder}
              options={REMINDERS}
              onChange={(v) => set("reminder", v)}
            />
          </section>

          <section className="st-card st-rise" style={style(1)}>
            <h3>Answer detail</h3>
            <p className="st-sub">How much explanation you’d like in chat.</p>
            <Choice
              label="Answer detail"
              value={form.detail}
              options={DETAILS}
              onChange={(v) => set("detail", v)}
            />
          </section>

          <section className="st-card st-rise" style={style(2)}>
            <h3>Categories to watch</h3>
            <p className="st-sub">Categories you may want to keep an eye on or reduce.</p>
            <div className="st-chips">
              {WATCH.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="st-chip"
                  aria-pressed={form.watch.includes(c)}
                  onClick={() => toggleWatch(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </section>

          <section className="st-card st-rise" style={style(3)}>
            <h3>Notes for your assistant</h3>
            <div className="st-field">
              <label htmlFor="st-notes">
                Anything else you’d like it to keep in mind (optional)
              </label>
              <textarea
                id="st-notes"
                className="st-textarea"
                maxLength={NOTES_MAX}
                value={form.notes}
                placeholder="e.g. Prefer gentle reminders about dining out."
                onChange={(e) => set("notes", e.target.value)}
              />
              <span className="st-count">
                {form.notes.length}/{NOTES_MAX}
              </span>
            </div>
            <p className="st-fine">
              These choices are saved with your profile as optional context. The AI model itself
              isn’t trained on you. Please don’t put sensitive details in the notes.
            </p>
          </section>
        </>
      );
    }

    if (tab === "privacy") {
      return (
        <>
          {!demo && <PrivacyControls />}
          <section className="st-card st-rise" style={style(0)}>
            <h3>
              <Database size={16} color="#27B59A" aria-hidden /> Your data
            </h3>
            <div className="st-two">
              <div className="st-info">
                <h4>
                  <Database size={14} aria-hidden /> What we keep
                </h4>
                <ul>
                  <li>Cleaned transactions: date, amount, merchant, category</li>
                  <li>A calculated summary of your statement</li>
                  <li>Your nudges and chat messages</li>
                  <li>Your profile and preferences</li>
                </ul>
              </div>
              <div className="st-info">
                <h4>
                  <ShieldCheck size={14} aria-hidden /> What the AI sees
                </h4>
                <ul>
                  <li>Summary totals, categories and merchant names</li>
                  <li>Your question and, with permission, recent messages</li>
                  <li>
                    Not kept or sent: raw bank descriptions, balances, account numbers, reference
                    numbers
                  </li>
                </ul>
              </div>
            </div>
          </section>

          <section className="st-card st-rise" style={style(1)}>
            <h3>
              <Download size={16} color="#E8E21A" aria-hidden /> Export my data
            </h3>
            <p className="st-sub">
              JSON includes all application records and saved chats. CSV includes transactions. Keep
              downloaded files private.
            </p>
            {demo ? (
              <p className="st-msg st-msg-warn">Sign in with a real account to export your data.</p>
            ) : null}
            {exportNote ? (
              <p className={`st-msg st-msg-${exportNote.tone}`} role="status">
                {exportNote.text}
              </p>
            ) : null}
            <div className="st-actions">
              <button
                type="button"
                className="st-ghost"
                disabled={demo || exporting}
                onClick={() => void runExport("json")}
              >
                {exporting ? (
                  <LoaderCircle size={16} className="st-spin" aria-hidden />
                ) : (
                  <Download size={16} aria-hidden />
                )}{" "}
                Download JSON
              </button>
              <button
                type="button"
                className="st-ghost"
                disabled={demo || exporting}
                onClick={() => void runExport("csv")}
              >
                <Download size={16} aria-hidden /> Transactions CSV
              </button>
            </div>
          </section>

          <section className="st-card st-rise" style={style(2)}>
            <h3>
              <Eraser size={16} color="#8B95A1" aria-hidden /> Clear chat history
            </h3>
            <p className="st-sub">
              Removes your saved conversations with Ask Cashronicle. Your transactions are not
              affected.
            </p>
            {demo ? (
              <p className="st-msg st-msg-warn">The demo profile has no saved chats.</p>
            ) : null}
            {chatNote ? (
              <p className={`st-msg st-msg-${chatNote.tone}`} role="status">
                {chatNote.text}
              </p>
            ) : null}
            <div className="st-actions">
              {chatConfirm ? (
                <>
                  <span className="st-sub">Clear all saved chats?</span>
                  <button
                    type="button"
                    className="st-ghost st-amber"
                    disabled={chatBusy}
                    onClick={() => void runClearChat()}
                  >
                    {chatBusy ? "Clearing…" : "Yes, clear"}
                  </button>
                  <button
                    type="button"
                    className="st-ghost"
                    disabled={chatBusy}
                    onClick={() => setChatConfirm(false)}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="st-ghost"
                  disabled={demo}
                  onClick={() => setChatConfirm(true)}
                >
                  Clear chat history
                </button>
              )}
            </div>
          </section>

          <section className="st-card st-danger-zone st-rise" style={style(3)}>
            <h3>
              <Trash2 size={16} color="#F5A524" aria-hidden /> Delete my data
            </h3>
            <p className="st-sub">
              Permanently removes your uploaded statements, saved transactions, summaries, nudges,
              chat messages and saved preferences. Your account and sign-in stay.
            </p>
            {demo ? (
              <p className="st-msg st-msg-warn">The demo profile has no stored data to delete.</p>
            ) : null}
            {deleteNote ? (
              <p className={`st-msg st-msg-${deleteNote.tone}`} role="status">
                {deleteNote.text}
              </p>
            ) : null}
            <div className="st-actions">
              <button
                type="button"
                className="st-ghost st-amber"
                disabled={demo}
                onClick={() => {
                  setDeleteError("");
                  setDeleteOpen(true);
                }}
              >
                <Trash2 size={16} aria-hidden /> Delete my data
              </button>
            </div>
          </section>
        </>
      );
    }

    return <AboutCard />;
  }

  return (
    <div className="st-root">
      <div className="st-glow" aria-hidden />
      <div className="st-wrap">
        <header className="st-top st-rise">
          <span className="st-eyebrow">Settings</span>
          <h2>Make it yours</h2>
          <p>
            Your profile, budget and preferences.
            {status === "ready" && demo ? <span className="st-tag">Demo profile</span> : null}
          </p>
        </header>

        {status === "loading" ? (
          <div className="st-skel" role="status" aria-label="Loading settings">
            <i />
            <i />
            <i />
          </div>
        ) : null}

        {status === "error" ? (
          <div className="st-card">
            <div className="st-state" role="alert">
              <span className="st-state-ico">
                <RotateCcw size={24} aria-hidden />
              </span>
              <h3>We couldn’t load your settings</h3>
              <p>Something went wrong while loading. Your data is safe. Please try again.</p>
              <button type="button" className="st-btn" onClick={() => void load()}>
                Try again
              </button>
            </div>
          </div>
        ) : null}

        {status === "ready" ? (
          <div className="st-layout">
            <nav className="st-tabs" role="tablist" aria-label="Settings sections">
              {TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  className="st-tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                >
                  <Icon size={16} aria-hidden /> {label}
                </button>
              ))}
            </nav>
            <div className="st-panel" role="tabpanel" key={tab}>
              {renderTab()}
            </div>
          </div>
        ) : null}

        {status === "ready" && (dirty || toast) ? (
          <div className="st-savebar" role="status" aria-live="polite">
            {toast ? (
              <span className={`st-msg st-msg-${toast.tone}`} style={{ flex: 1 }}>
                {toast.text}
              </span>
            ) : (
              <span>You have unsaved changes.</span>
            )}
            {dirty ? (
              <div className="st-actions">
                <button
                  type="button"
                  className="st-ghost"
                  disabled={saving}
                  onClick={() => {
                    setForm(base);
                    setToast(null);
                  }}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="st-btn"
                  disabled={saving}
                  onClick={() => void save()}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {deleteOpen ? (
        <ConfirmDialog
          title="Delete all your data?"
          body="This permanently deletes your uploaded statements, saved transactions, summaries, nudges, chat messages and saved preferences. Your account and sign-in stay. This can’t be undone."
          word="DELETE"
          action="Delete everything"
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleteOpen(false)}
          onConfirm={() => void runDelete()}
        />
      ) : null}
    </div>
  );
}
