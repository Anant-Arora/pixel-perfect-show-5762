import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  CircleHelp,
  Home,
  LogOut,
  Search,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Upload,
  WalletCards,
} from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { demoScenarios, getSelectedScenario, setSelectedScenario } from "@/lib/cashronicle/preferences";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";
import { clearSession } from "@/lib/cashronicle/session";
import { Brand, PillButton, StatusBadge } from "@/components/cashronicle/shared";
import "./shell-extras.css";

const navItems = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/upload", label: "Upload", icon: Upload },
  { to: "/nudge", label: "Nudge", icon: ShoppingBag },
  { to: "/transactions", label: "Transactions", icon: WalletCards },
  { to: "/insights", label: "Insights", icon: BarChart3 },
  { to: "/ask", label: "Ask Cashronicle", icon: CircleHelp },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, signOut } = useCashronicleAuth();
  const [scenario, updateScenario] = useState(getSelectedScenario());
  const initials = (user?.name ?? "Aarav").split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  function logout() {
    clearSession();
    void signOut().then(() => navigate({ to: "/" }));
  }

  function changeScenario(value: string) {
    const next = demoScenarios.find((item) => item === value);
    if (next) {
      updateScenario(next);
      setSelectedScenario(next);
    }
  }

  return (
    <div className="app-shell cr-app-frame">
      <aside className="cr-sidebar cr-app-sidebar">
        <Link to="/home" aria-label="Cashronicle Home"><Brand interior /></Link>
        <nav className="cr-nav" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="cr-nav-link" data-active={pathname === to} aria-current={pathname === to ? "page" : undefined}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="cr-sidebar-bottom">
          <div className="cr-sidebar-user">
            <Link to="/profile-setup" className="cr-avatar" aria-label="Edit profile">{initials}</Link>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="cr-user-name">{user?.name ?? "Aarav"}</div>
              <div className="cr-user-caption">Demo profile</div>
            </div>
            <PillButton className="cr-logout" variant="ghost" type="button" title="Log out" aria-label="Log out" onClick={logout}><LogOut size={18} /></PillButton>
          </div>
        </div>
      </aside>
      <main className="cr-app-main">
        <header className="cr-topbar">
          <div className="cr-topbar-heading">
            {title === "Settings" ? <Link to="/home" className="cr-settings-back"><ArrowLeft size={17} /><span>Back</span></Link> : null}
            <h1 className={title === "Home" ? "sr-only" : "cr-page-title"}>{title}</h1>
          </div>
          <div className="cr-topbar-tools">
            <button type="button" className="cr-iconbtn" aria-label="Search transactions" onClick={() => void navigate({ to: "/transactions" })}>
              <Search size={18} />
            </button>
            <button type="button" className="cr-iconbtn" aria-label="Insights and notifications" onClick={() => void navigate({ to: "/insights" })}>
              <Bell size={18} />
            </button>
            <details className="cr-tools">
              <summary className="cr-iconbtn" aria-label="Prototype tools"><SlidersHorizontal size={18} /></summary>
              <div className="cr-tools-panel">
                <p className="cr-tools-title">Prototype tools</p>
                <label className="cr-scenario-label" htmlFor="demo-scenario">Demo scenario</label>
                <select className="cr-select" id="demo-scenario" value={scenario} onChange={(event) => changeScenario(event.target.value)}>
                  {demoScenarios.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                <StatusBadge>Demo data</StatusBadge>
              </div>
            </details>
          </div>
        </header>
        {title === "Settings" ? (
          <div className="cr-mobile-profile">
            <span className="cr-avatar">{initials}</span>
            <div style={{ minWidth: 0, flex: 1 }}><div className="cr-user-name">{user?.name ?? "Aarav"}</div><div className="cr-user-caption">Your demo profile</div></div>
            <PillButton asChild variant="secondary" className="cr-settings-edit"><Link to="/profile-setup">Edit</Link></PillButton>
          </div>
        ) : null}
        {children}
      </main>
      <nav className="cr-mobile-nav" aria-label="Main navigation">
        {navItems.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="cr-nav-link" data-active={pathname === to} aria-label={label} aria-current={pathname === to ? "page" : undefined}>
            <Icon size={19} strokeWidth={1.8} /><span>{label === "Transactions" ? "Activity" : label === "Ask Cashronicle" ? "Ask" : label}</span>
          </Link>
        ))}
      </nav>
      <footer className="cr-app-footer"><span>Prototype using demo data. Not financial advice.</span></footer>
    </div>
  );
}