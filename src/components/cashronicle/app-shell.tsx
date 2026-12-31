import { useAction } from "./ledger/use-action";
import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";
import {
  LayoutGrid,
  ArrowLeftRight,
  Landmark,
  FileUp,
  ChartNoAxesCombined,
  Store,
  CalendarClock,
  Target,
  Lightbulb,
  MessageCircle,
  ShoppingBag,
  Settings,
  ShieldCheck,
  LogOut,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Menu,
  SlidersHorizontal,
  CalendarDays,
  Layers,
  RefreshCw,
  X,
} from "lucide-react";
import { preferences, save, defaults, type Prefs } from "./ledger/model";
import { Retry, Wait } from "./ledger/parts";
import { Workspace } from "./ledger/workspace";
import "./ledger/ledger.css";
const SettingsPage = lazy(() =>
  import("./api-pages/settings-api-page").then((m) => ({ default: m.SettingsApiPage })),
);
const Ask = lazy(() => import("./api-pages/ask-api-page").then((m) => ({ default: m.AskApiPage })));
const Reflection = lazy(() =>
  import("./api-pages/nudge-api-page").then((m) => ({ default: m.NudgeApiPage })),
);
const Privacy = lazy(() =>
  import("./settings/privacy-controls").then((m) => ({ default: m.PrivacyControls })),
);
const Twin = lazy(() => import("./twin/view"));
const nav = {
  Overview: LayoutGrid,
  Accounts: Landmark,
  Transactions: ArrowLeftRight,
  Import: FileUp,
  Spending: ChartNoAxesCombined,
  "Financial twin": Layers,
  Merchants: Store,
  Recurring: CalendarClock,
  Budgets: Target,
  Insights: Lightbulb,
  "Annual recap": CalendarDays,
  Assistant: MessageCircle,
  Reflection: ShoppingBag,
  Settings,
  Privacy: ShieldCheck,
  Customise: SlidersHorizontal,
};
export function AppShell({ initial }: { initial: string }) {
  const { user, signOut, isDemo } = useCashronicleAuth();
  const id = user!.id;
  const cache = useQueryClient();
  const [view, setView] = useState(initial),
    [menu, toggle] = useState(false);
  useEffect(() => {
    if (menu) document.querySelector<HTMLButtonElement>(".shown .compact")?.focus();
    const media = window.matchMedia("(min-width:1001px)");
    const close = () => toggle(false);
    media.addEventListener("change", close);
    return () => media.removeEventListener("change", close);
  }, [menu]);
  const key = ["dashboard", id];
  const pref = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => preferences(id, signal),
    enabled: !isDemo,
    staleTime: Infinity,
    retry: false,
  });
  const p = pref.data ?? defaults;
  const { busy, status, run } = useAction();
  const update = (next: Prefs) =>
    run(async () => {
      await save(id, next);
      if (cache.getQueryState(key)) cache.setQueryData(key, next);
    });
  function open(name: string) {
    toggle(false);
    setView(name);
    window.scrollTo(0, 0);
    if (["Privacy", "Settings"].includes(name)) cache.removeQueries({ queryKey: ["ledger", id] });
  }
  const links = Object.entries(nav).map(([name, Icon]) => (
    <button key={name} aria-current={name === view ? "page" : undefined} onClick={() => open(name)}>
      <Icon />
      {name}
    </button>
  ));
  const hidden =
    p.hidden && ["Settings", "Assistant", "Reflection", "Financial twin"].includes(view);
  return (
    <div
      className={"book " + (p.dark ? "night" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <aside className={menu ? "shown" : ""}>
        <div className="wordmark">
          <i>
            <Layers />
          </i>
          Cashronicle
          <button className="compact" aria-label="Close menu" onClick={() => toggle(false)}>
            <X />
          </button>
        </div>
        <nav aria-label="Workspace">
          {links.slice(0, 4)}
          <small>Analysis</small>
          {links.slice(4, 10)}
          <small>Tools</small>
          {links.slice(10)}
        </nav>
        <div className="member">
          <i>{user!.name.slice(0, 1).toUpperCase()}</i>
          <b>{user!.name}</b>
          <button aria-label="Sign out" onClick={() => void signOut()}>
            <LogOut />
          </button>
        </div>
      </aside>
      {menu && <button aria-label="Dismiss menu" className="veil" onClick={() => toggle(false)} />}
      <div className="desk" inert={menu}>
        <header className="top">
          <button className="compact" aria-label="Open navigation" onClick={() => toggle(true)}>
            <Menu />
          </button>
          <h1>{view}</h1>
          <button
            title="Refresh"
            aria-label="Refresh"
            onClick={() => void cache.invalidateQueries({ queryKey: ["ledger", id] })}
          >
            <RefreshCw />
          </button>
          <button
            disabled={busy}
            aria-label={p.hidden ? "Show amounts" : "Hide amounts"}
            onClick={() => update({ ...p, hidden: !p.hidden })}
          >
            {p.hidden ? <EyeOff /> : <Eye />}
          </button>
          <button
            disabled={busy}
            aria-label="Switch theme"
            onClick={() => update({ ...p, dark: !p.dark })}
          >
            {p.dark ? <Sun /> : <Moon />}
          </button>
          <button className="accent" aria-label="Import statement" onClick={() => open("Import")}>
            <FileUp />
            <span>Import CSV</span>
          </button>
        </header>
        {status}
        <Suspense fallback={<Wait />}>
          {isDemo ? (
            <p>Offline demo. Sign in with a verified account to access the ledger.</p>
          ) : pref.isPending ? (
            <Wait />
          ) : pref.isError && view !== "Privacy" ? (
            <Retry error={pref.error} retry={pref.refetch} />
          ) : hidden ? (
            <p>Amounts are hidden. Use Show amounts to access this tool.</p>
          ) : view === "Financial twin" ? (
            <Twin id={id} p={p} open={open} key={id} />
          ) : view === "Privacy" ? (
            <div className="legacy">
              <Privacy />
            </div>
          ) : view === "Settings" ? (
            <div className="legacy">
              <SettingsPage />
            </div>
          ) : view === "Reflection" ? (
            <Reflection key={id} />
          ) : view === "Assistant" ? (
            <div className="legacy">
              <p>
                Uses the latest statement context, independent of dashboard filters. Check
                permissions before sharing details.
              </p>
              <Ask />
            </div>
          ) : (
            <Workspace {...{ id, p, view, open, update, busy }} />
          )}
        </Suspense>
      </div>
      <nav className="dock" aria-label="Mobile">
        {links[0]}
        {links[2]}
        {links[4]}
        <button aria-expanded={menu} onClick={() => toggle(!menu)}>
          <Menu />
          More
        </button>
      </nav>
    </div>
  );
}
