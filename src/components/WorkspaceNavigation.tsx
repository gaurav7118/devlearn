import type { Dispatch, SetStateAction } from "react";
import {
  BookOpen, BrainCircuit, CalendarDays, Check, ChevronDown, Code2,
  ExternalLink, FileText, FolderKanban, Github, GraduationCap, Home,
  LayoutDashboard, Menu, Settings, Target, X,
} from "lucide-react";

type PageId = "overview" | "roadmap" | "knowledge" | "projects" | "resources" | "interview" | "review" | "settings";

const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "roadmap", label: "Roadmap", icon: GraduationCap },
  { id: "knowledge", label: "Knowledge base", icon: BookOpen },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "resources", label: "Resources", icon: FileText },
  { id: "interview", label: "Interview prep", icon: BrainCircuit },
  { id: "review", label: "Weekly review", icon: CalendarDays },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

const primaryNavigation = [
  { id: "overview", label: "Home", icon: Home },
  { id: "roadmap", label: "Roadmap", icon: GraduationCap },
  { id: "projects", label: "Projects", icon: FolderKanban },
] as const;

interface WorkspaceNavigationProps {
  page: PageId;
  goal: string;
  mobileMoreOpen: boolean;
  setMobileMoreOpen: Dispatch<SetStateAction<boolean>>;
  onNavigate: (page: PageId) => void;
}

export default function WorkspaceNavigation({
  page,
  goal,
  mobileMoreOpen,
  setMobileMoreOpen,
  onNavigate,
}: WorkspaceNavigationProps) {
  const secondaryNavigation = navigation.filter(
    (item) => !primaryNavigation.some((primary) => primary.id === item.id),
  );

  return (
    <>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><BrainCircuit size={21} /></div>
          <div><strong>DevLearn</strong><small>YOUR LEARNING OS</small></div>
        </div>
        <div className="profile">
          <div className="avatar">G</div>
          <div><b>Gaurav</b><span>Software Engineer · AI Engineering path</span></div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-label">FOCUS</div>
        <nav>
          {primaryNavigation.map((item) => (
            <button
              key={item.id}
              className={page === item.id ? "nav-item active" : "nav-item"}
              onClick={() => onNavigate(item.id)}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
              {item.id === "roadmap" && <em>24w</em>}
            </button>
          ))}
        </nav>
        <details className="sidebar-more" open={secondaryNavigation.some((item) => item.id === page)}>
          <summary>More tools</summary>
          <nav>
            {secondaryNavigation.map((item) => (
              <button
                key={item.id}
                className={page === item.id ? "nav-item active" : "nav-item"}
                onClick={() => onNavigate(item.id)}
              >
                <item.icon size={17} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </details>
        <div className="sidebar-bottom">
          <div className="goal-card">
            <div className="goal-icon"><Target size={17} /></div>
            <b>Weekly learning goal</b>
            <strong>{goal}</strong>
            <span>Small consistent steps add up.</span>
          </div>
          <a className="github-link" href="https://github.com/gaurav7118/devlearn" target="_blank" rel="noreferrer">
            <Github size={16} /> GitHub repository <ExternalLink size={13} />
          </a>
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
          className={mobileMoreOpen ? "mobile-nav-item active" : "mobile-nav-item"}
          onClick={() => setMobileMoreOpen((open) => !open)}
          aria-expanded={mobileMoreOpen}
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
          </section>
        </>
      )}
    </>
  );
}
