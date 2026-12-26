import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  CircleHelp,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Upload,
  WalletCards,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  demoScenarios,
  getSelectedScenario,
  setSelectedScenario,
} from "@/lib/cashronicle/preferences";
import { useCashronicleAuth } from "@/lib/cashronicle/auth-context";

import { Brand, PillButton, StatusBadge } from "@/components/cashronicle/shared";
import "./shell-extras.css";
import "./shell-collapse.css";

const COLLAPSE_KEY = "cr-sidebar-collapsed";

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
  const { user, signOut, isDemo } = useCashronicleAuth();
  const [scenario, updateScenario] = useState(getSelectedScenario());

  const [collapsed, setCollapsed] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [sideWidth, setSideWidth] = useState(256);
  const sideRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);

  // Restore the saved choice once the page has loaded
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* storage can be unavailable */
    }
  }, []);

  // Desktop layout = the existing styles hide the mobile bottom bar
  useEffect(() => {
    const check = () => {
      const nav = mobileNavRef.current;
      setDesktop(nav ? window.getComputedStyle(nav).display === "none" : false);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const hidden = collapsed && desktop;

  // Keeps the button on the sidebar's edge, whatever its width is
  useEffect(() => {
    if (hidden) return;
    const measure = () => {
      const width = sideRef.current?.getBoundingClientRect().width ?? 0;
      if (width > 80) setSideWidth(Math.round(width));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [hidden, desktop]);

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  const initials = (user?.name ?? "Aarav")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function logout() {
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
    <div className="app-shell cr-app-frame" data-sidebar={hidden ? "collapsed" : "open"}>
      <aside id="cr-sidebar" ref={sideRef} className="cr-sidebar cr-app-sidebar">
        <Link to="/home" aria-label="Cashronicle Home">
          <Brand interior />
        </Link>
        <nav className="cr-nav" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="cr-nav-link"
              data-active={pathname === to}
              aria-current={pathname === to ? "page" : undefined}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="cr-sidebar-bottom">
          <div className="cr-sidebar-user">
            <Link to="/profile-setup" className="cr-avatar" aria-label="Edit profile">
              {initials}
            </Link>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="cr-user-name">{user?.name ?? "Aarav"}</div>
              <div className="cr-user-caption">{isDemo ? "Demo profile" : "Signed in"}</div>
            </div>
            <PillButton
              className="cr-logout"
              variant="ghost"
              type="button"
              title="Log out"
              aria-label="Log out"
              onClick={logout}
            >
              <LogOut size={18} />
            </PillButton>
          </div>
        </div>
      </aside>
      <main className="cr-app-main">
        <header className="cr-topbar">
          <div className="cr-topbar-heading">
            {title === "Settings" ? (
              <Link to="/home" className="cr-settings-back">
                <ArrowLeft size={17} />
                <span>Back</span>
              </Link>
            ) : null}
            <h1 className={title === "Home" ? "sr-only" : "cr-page-title"}>{title}</h1>
          </div>
          <div className="cr-topbar-tools">
            <button
              type="button"
              className="cr-iconbtn"
              aria-label="Search transactions"
              onClick={() => void navigate({ to: "/transactions" })}
            >
              <Search size={18} />
            </button>
            <button
              type="button"
              className="cr-iconbtn"
              aria-label="Insights and notifications"
              onClick={() => void navigate({ to: "/insights" })}
            >
              <Bell size={18} />
            </button>
            {isDemo && (
              <details className="cr-tools">
                <summary className="cr-iconbtn" aria-label="Prototype tools">
                  <SlidersHorizontal size={18} />
                </summary>
                <div className="cr-tools-panel">
                  <p className="cr-tools-title">Prototype tools</p>
                  <label className="cr-scenario-label" htmlFor="demo-scenario">
                    Demo scenario
                  </label>
                  <select
                    className="cr-select"
                    id="demo-scenario"
                    value={scenario}
                    onChange={(event) => changeScenario(event.target.value)}
                  >
                    {demoScenarios.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  <StatusBadge>Demo data</StatusBadge>
                </div>
              </details>
            )}
          </div>
        </header>
        {title === "Settings" ? (
          <div className="cr-mobile-profile">
            <span className="cr-avatar">{initials}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="cr-user-name">{user?.name ?? "Aarav"}</div>
              <div className="cr-user-caption">{isDemo ? "Your demo profile" : "Signed in"}</div>
            </div>
            <PillButton asChild variant="secondary" className="cr-settings-edit">
              <Link to="/profile-setup">Edit</Link>
            </PillButton>
          </div>
        ) : null}
        <div className="cr-page-slot">{children}</div>
      </main>
      <nav ref={mobileNavRef} className="cr-mobile-nav" aria-label="Main navigation">
        {navItems.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="cr-nav-link"
            data-active={pathname === to}
            aria-label={label}
            aria-current={pathname === to ? "page" : undefined}
          >
            <Icon size={19} strokeWidth={1.8} />
            <span>
              {label === "Transactions" ? "Activity" : label === "Ask Cashronicle" ? "Ask" : label}
            </span>
          </Link>
        ))}
      </nav>
      {desktop ? (
        <button
          type="button"
          className="cr-side-toggle"
          data-open={!hidden}
          style={{ left: hidden ? 12 : Math.max(12, sideWidth - 20) }}
          onClick={toggleSidebar}
          aria-label={hidden ? "Show menu" : "Hide menu"}
          title={hidden ? "Show menu" : "Hide menu"}
          aria-expanded={!hidden}
          aria-controls="cr-sidebar"
        >
          {hidden ? (
            <PanelLeftOpen size={18} aria-hidden />
          ) : (
            <PanelLeftClose size={18} aria-hidden />
          )}
        </button>
      ) : null}
      <footer className="cr-app-footer">
        <span>Prototype for synthetic data only. Not financial advice.</span>
      </footer>
    </div>
  );
}
