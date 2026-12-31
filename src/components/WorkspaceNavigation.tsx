import { useState, type Dispatch, type SetStateAction } from "react";
import {
  BookOpen, BrainCircuit, CalendarDays, Check,
  ChevronLeft, ChevronRight, Home,
  Info, LayoutDashboard, Menu, Route, Settings, Target, UserRound, X,
} from "lucide-react";
import { loadSidebarCollapsed, saveSidebarCollapsed } from "../lib/sidebarPreference";

const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "mypath", label: "Roadmap", icon: Route },
  { id: "knowledge", label: "Knowledge base", icon: BookOpen },
  { id: "review", label: "Weekly review", icon: CalendarDays },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

const primaryNavigation = [
  { id: "overview", label: "Home", icon: Home },
  { id: "mypath", label: "Roadmap", icon: Route },
] as const;

interface WorkspaceNavigationProps {
  page: string;
  goal: string;
  viewer: import("../lib/viewerState").ViewerState;
  mobileMoreOpen: boolean;
  setMobileMoreOpen: Dispatch<SetStateAction<boolean>>;
  onNavigate: (page: string) => void;
}

export default function WorkspaceNavigation({
  page,
  goal,
  viewer,
  mobileMoreOpen,
  setMobileMoreOpen,
  onNavigate,
}: WorkspaceNavigationProps) {
  const [collapsed, setCollapsed] = useState<boolean>(() => loadSidebarCollapsed());
  const toggleCollapsed = () => {
    setCollapsed((current) => {
      saveSidebarCollapsed(!current);
      return !current;
    });
  };
  const secondaryNavigation = navigation.filter(
    (item) => !primaryNavigation.some((primary) => primary.id === item.id),
  );

  return (
    <>
      <aside className={collapsed ? "sidebar collapsed" : "sidebar"}>
        <div className="brand">
          <button
            type="button"
            className="brand-home"
            onClick={() => onNavigate("about")}
            // Expanded: name comes from the visible brand text (axe
            // label-content-name-mismatch). Collapsed: text is hidden,
            // so the button needs an explicit name.
            aria-label={collapsed ? "About DevLearner" : undefined}
            title="About DevLearner"
          >
            <span className="brand-mark"><BrainCircuit size={21} /></span>
            <span className="brand-text"><strong>DevLearner</strong><small>YOUR LEARNING OS</small></span>
          </button>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
        <div className="profile">
          <div className="avatar" aria-hidden="true">{viewer.mode === "member" ? viewer.initial : <UserRound size={17} />}</div>
          <div className="profile-text"><b>{viewer.displayName}</b><span>{viewer.subtitle}</span></div>
        </div>
        <div className="nav-label">FOCUS</div>
        <nav>
          {primaryNavigation.map((item) => (
            <button
              key={item.id}
              className={page === item.id ? "nav-item active" : "nav-item"}
              onClick={() => onNavigate(item.id)}
              title={item.label}
              aria-label={item.label}
              aria-current={page === item.id ? "page" : undefined}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <details className="sidebar-more" open={secondaryNavigation.some((item) => item.id === page)}>
          <summary title="More tools">More tools</summary>
          <nav>
            {secondaryNavigation.map((item) => (
              <button
                key={item.id}
                className={page === item.id ? "nav-item active" : "nav-item"}
                onClick={() => onNavigate(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={page === item.id ? "page" : undefined}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </details>
        <div className="sidebar-bottom">
          {viewer.showStats && (<div className="goal-card">
            <div className="goal-icon" title={`Weekly learning goal: ${goal}`}><Target size={17} /></div>
            <div className="goal-text">
              <b>Weekly learning goal</b>
              <strong>{goal}</strong>
              <span>{goal === "Not set yet" ? "Set it in Weekly review or your roadmap answers." : "Small consistent steps add up · no daily guilt."}</span>
            </div>
          </div>)}
        </div>
      </aside>

      <nav className="mobile-bottom-nav" aria-label="Main navigation">
        {primaryNavigation.map((item) => (
          <button
            key={item.id}
            className={page === item.id ? "mobile-nav-item active" : "mobile-nav-item"}
            onClick={() => onNavigate(item.id)}
            aria-current={page === item.id ? "page" : undefined}
          >
            <item.icon /><span>{item.label}</span>
          </button>
        ))}
        <button
          className={mobileMoreOpen || secondaryNavigation.some((item) => item.id === page) || page === "about" ? "mobile-nav-item active" : "mobile-nav-item"}
          onClick={() => setMobileMoreOpen((open) => !open)}
          aria-expanded={mobileMoreOpen}
          aria-current={!mobileMoreOpen && (secondaryNavigation.some((item) => item.id === page) || page === "about") ? "page" : undefined}
        >
          <Menu /><span>More</span>
        </button>
      </nav>

      {mobileMoreOpen && (
        <>
          <button className="mobile-more-backdrop" aria-label="Close navigation menu" onClick={() => setMobileMoreOpen(false)} />
          <section className="mobile-more-sheet">
            <div className="mobile-more-heading">
              <b>More sections</b>
              <button className="icon-btn" onClick={() => setMobileMoreOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            {secondaryNavigation.map((item) => (
              <button key={item.id} className="mobile-more-link" onClick={() => onNavigate(item.id)}>
                <item.icon size={18} /><span>{item.label}</span>
                {page === item.id && <Check size={15} />}
              </button>
            ))}
            <button className="mobile-more-link" onClick={() => onNavigate("about")}>
              <Info size={18} /><span>About DevLearner</span>
              {page === "about" && <Check size={15} />}
            </button>
          </section>
        </>
      )}
    </>
  );
}
