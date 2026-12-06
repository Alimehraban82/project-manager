import {
  Archive,
  CheckCircle2,
  Clock3,
  FolderOpen,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { formatBytes, getCopy, translateCategory } from "../i18n";
import type { LanguageCode, ProjectItem, ViewMode } from "../types";
import { TechIcon } from "./TechIcon";

interface ProjectListProps {
  language: LanguageCode;
  projects: ProjectItem[];
  selectedId: string | null;
  onSelectProject: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleStatus: (project: ProjectItem) => void;
  onQuickBackup: (project: ProjectItem) => void;
  onOpenExplorer: (path: string) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  categoryFilter: string;
  onChangeCategory: (cat: string) => void;
  categories: string[];
  onAddSingleFolder: () => void;
  busyId: string | null;
}

export function ProjectList({
  language,
  projects,
  selectedId,
  onSelectProject,
  onDelete,
  onToggleStatus,
  onQuickBackup,
  onOpenExplorer,
  viewMode,
  onChangeViewMode,
  searchQuery,
  onChangeSearch,
  categoryFilter,
  onChangeCategory,
  categories,
  onAddSingleFolder,
  busyId,
}: ProjectListProps) {
  const t = getCopy(language);

  const renderStatusPill = (project: ProjectItem) => {
    const isDone: boolean = project.status === "completed";
    return (
      <button
        type="button"
        className={`status-pill ${project.status}`}
        title={t.status.toggleHint}
        onClick={(e) => {
          e.stopPropagation();
          onToggleStatus(project);
        }}
      >
        {isDone ? <CheckCircle2 size={12} /> : <Clock3 size={12} />}
        <span>{isDone ? t.status.completed : t.status.in_progress}</span>
      </button>
    );
  };

  return (
    <>
      <div className="toolbar">
        <div className="search-box">
          <Search size={14} className="search-icon" />
          <input
            type="text"
            className="input-field"
            placeholder={t.filters.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
          />
        </div>

        <div className="filter-pills">
          <button
            type="button"
            className={`pill-btn ${categoryFilter === "all" ? "active" : ""}`}
            onClick={() => onChangeCategory("all")}
          >
            {t.filters.all}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`pill-btn ${categoryFilter.toLowerCase() === cat.toLowerCase() ? "active" : ""}`}
              onClick={() => onChangeCategory(cat)}
            >
              {translateCategory(cat, language)}
            </button>
          ))}
        </div>

        <div className="segmented" role="group" aria-label="View mode">
          <button
            type="button"
            className={`segmented-btn ${viewMode === "compact" ? "active" : ""}`}
            onClick={() => onChangeViewMode("compact")}
            title={t.filters.compactView}
          >
            <List size={13} />
          </button>
          <button
            type="button"
            className={`segmented-btn ${viewMode === "detailed" ? "active" : ""}`}
            onClick={() => onChangeViewMode("detailed")}
            title={t.filters.detailedView}
          >
            <LayoutGrid size={13} />
          </button>
        </div>

        <button type="button" className="btn btn-sm" onClick={onAddSingleFolder}>
          <Plus size={14} />
          <span>{t.filters.addFolder}</span>
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="glass-card empty-state">
          <FolderOpen size={28} />
          <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
            {t.scan.emptyResults}
          </div>
        </div>
      ) : viewMode === "compact" ? (
        <div className="project-list">
          {projects.map((project) => (
            <div
              key={project.id}
              className={`glass-card interactive project-row ${
                selectedId === project.id ? "selected" : ""
              }`}
              onClick={() => onSelectProject(project.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") onSelectProject(project.id);
              }}
            >
              <div className="tech-badge-icon" title={project.project_type}>
                <TechIcon projectType={project.project_type} />
              </div>

              <div className="row-main">
                <div className="row-title-line">
                  <span className="row-title">{project.title}</span>
                  <span className="badge">{translateCategory(project.category, language)}</span>
                  <span className="badge badge-accent">{project.project_type}</span>
                </div>
                <div className="row-meta">
                  <span className={`sync-dot ${project.sync_state}`} title={t.sync[project.sync_state]} />
                  <span>{formatBytes(project.size_bytes)}</span>
                  <span>•</span>
                  <span className="mono-path">{project.original_path}</span>
                </div>
              </div>

              {renderStatusPill(project)}
              <button type="button" className="icon-btn" title={language === "fa" ? "حذف از فهرست" : "Remove from list"} aria-label={language === "fa" ? "حذف از فهرست" : "Remove from list"} onClick={(e) => { e.stopPropagation(); onDelete(project.id); }}><Trash2 size={14} /></button>
              <button
                type="button"
                className="icon-btn"
                title={t.inspector.zipBackup}
                disabled={busyId === project.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickBackup(project);
                }}
              >
                <Archive size={14} />
              </button>

              <button
                type="button"
                className="icon-btn"
                title={t.inspector.explorer}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenExplorer(project.copied_path || project.original_path);
                }}
              >
                <FolderOpen size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((project) => (
            <div
              key={project.id}
              className={`glass-card interactive project-card ${
                selectedId === project.id ? "selected" : ""
              }`}
              onClick={() => onSelectProject(project.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") onSelectProject(project.id);
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                  <div className="tech-badge-icon">
                    <TechIcon projectType={project.project_type} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="row-title">{project.title}</div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {project.project_type}
                    </div>
                  </div>
                </div>
                {renderStatusPill(project)}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                <span className="badge">{translateCategory(project.category, language)}</span>
                {project.tech_tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="badge badge-accent">
                    {tag}
                  </span>
                ))}
              </div>

              <button type="button" className="btn btn-danger btn-sm" onClick={(e) => { e.stopPropagation(); onDelete(project.id); }}><Trash2 size={14} />{language === "fa" ? "حذف از فهرست" : "Remove from list"}</button>
              <div className="path-box">
                <span className="path-text">{project.original_path}</span>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: 11,
                  color: "var(--text-secondary)",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span className={`sync-dot ${project.sync_state}`} />
                  {t.sync[project.sync_state]}
                </span>
                <span>
                  {formatBytes(project.size_bytes)} • {project.file_count} {t.inspector.filesCount}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
