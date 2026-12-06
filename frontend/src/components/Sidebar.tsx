import {
  Archive,
  FolderSync,
  LayoutDashboard,
  Moon,
  Radar,
  Settings,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { getCopy } from "../i18n";
import type { LanguageCode, NavSection, ThemeMode } from "../types";

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  projectCount: number;
  backupCount: number;
}

export function Sidebar({
  activeNav,
  onSelectNav,
  language,
  onChangeLanguage,
  theme,
  onChangeTheme,
  projectCount,
  backupCount,
}: SidebarProps) {
  const t = getCopy(language);

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: JSX.Element;
    badge?: number;
  }> = [
    {
      id: "dashboard",
      label: t.nav.dashboard,
      icon: <LayoutDashboard size={16} />,
      badge: projectCount,
    },
    {
      id: "scan",
      label: t.nav.scan,
      icon: <Radar size={16} />,
    },
    {
      id: "destination",
      label: t.nav.destination,
      icon: <FolderSync size={16} />,
    },
    {
      id: "backups",
      label: t.nav.backups,
      icon: <Archive size={16} />,
      badge: backupCount > 0 ? backupCount : undefined,
    },
    {
      id: "settings",
      label: t.nav.settings,
      icon: <Settings size={16} />,
    },
  ];

  return (
    <aside className="sidebar">
      <div className="brand-box">
        <div className="brand-logo" aria-hidden="true">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2L20 7V17L12 22L4 17V7L12 2Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M12 7L16.5 15H7.5L12 7Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div className="brand-text">
          <div className="brand-title">{t.appName}</div>
          <div className="brand-sub">{t.appSubtitle}</div>
        </div>
      </div>

      <nav className="nav-list" aria-label="Main navigation">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activeNav === item.id ? "active" : ""}`}
            onClick={() => onSelectNav(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
          </button>
        ))}
      </nav>

      {/* Placed directly below Settings as requested */}
      <div className="sidebar-controls">
        <div className="control-row">
          <span className="control-label">{t.controls.language}</span>
          <div className="segmented" role="group" aria-label={t.controls.language}>
            <button
              type="button"
              className={`segmented-btn ${language === "en" ? "active" : ""}`}
              onClick={() => onChangeLanguage("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={`segmented-btn ${language === "fa" ? "active" : ""}`}
              onClick={() => onChangeLanguage("fa")}
            >
              FA
            </button>
          </div>
        </div>

        <div className="control-row">
          <span className="control-label">{t.controls.theme}</span>
          <div className="segmented" role="group" aria-label={t.controls.theme}>
            <button
              type="button"
              className={`segmented-btn ${theme === "dark" ? "active" : ""}`}
              onClick={() => onChangeTheme("dark")}
              title={t.controls.dark}
            >
              <Moon size={12} />
            </button>
            <button
              type="button"
              className={`segmented-btn ${theme === "light" ? "active" : ""}`}
              onClick={() => onChangeTheme("light")}
              title={t.controls.light}
            >
              <Sun size={12} />
            </button>
          </div>
        </div>
      </div>

      <div className="sidebar-footer">
        <span className="offline-pill">
          <ShieldCheck size={13} />
          <span>{t.offlineBadge}</span>
        </span>
      </div>
    </aside>
  );
}
