import {
  CheckCircle2,
  FolderOpen,
  FolderPlus,
  FolderSync,
  RefreshCw,
} from "lucide-react";
import { formatBytes, getCopy, translateCategory } from "../i18n";
import type { LanguageCode, ProjectItem } from "../types";
import { TechIcon } from "./TechIcon";

interface DestinationViewProps {
  language: LanguageCode;
  destinationPath: string;
  projects: ProjectItem[];
  onChooseDestination: () => Promise<void>;
  onOpenExplorer: (path: string) => Promise<void>;
  onCopyOne: (id: string) => Promise<void>;
  onCopyAllPending: (ids: string[]) => Promise<void>;
  onCheckChanges: (id: string) => Promise<void>;
  onSyncUpdates: (id: string) => Promise<void>;
  onSelectProject: (id: string) => void;
  busyAction: string | null;
}

export function DestinationView({
  language,
  destinationPath,
  projects,
  onChooseDestination,
  onOpenExplorer,
  onCopyOne,
  onCopyAllPending,
  onCheckChanges,
  onSyncUpdates,
  onSelectProject,
  busyAction,
}: DestinationViewProps) {
  const t = getCopy(language);
  const pending = projects.filter((p) => !p.copied_path);
  const organized = projects.filter((p) => Boolean(p.copied_path));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="glass-card section-card">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{t.destination.title}</div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
              {t.destination.subtitle}
            </div>
          </div>
          <div style={{ display: "flex", gap: 7 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={onChooseDestination}>
              <FolderPlus size={14} />
              <span>{t.destination.chooseFolder}</span>
            </button>
            {destinationPath && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenExplorer(destinationPath)}
              >
                <FolderOpen size={14} />
                <span>{t.destination.openFolder}</span>
              </button>
            )}
          </div>
        </div>

        <div className="field-label">{t.destination.currentPath}</div>
        <div className="path-box">
          <span className="path-text">
            {destinationPath || t.destination.notConfigured}
          </span>
        </div>

        {destinationPath && (
          <div
            style={{
              fontSize: 11.5,
              color: "var(--text-muted)",
              background: "var(--bg-input)",
              border: "1px solid var(--border-glass)",
              borderRadius: 8,
              padding: "8px 10px",
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 4, color: "var(--text-secondary)" }}>
              {t.destination.structurePreview}
            </div>
            <div className="mono-path">
              {destinationPath}\Personal\&lt;Project_Name&gt; | {destinationPath}\University\&lt;Project_Name&gt;
            </div>
          </div>
        )}
      </div>

      {/* Pending Copies */}
      <div className="glass-card section-card">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5 }}>
            {t.destination.pendingHeading} ({pending.length})
          </div>
          {pending.length > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!destinationPath || busyAction === "copy-bulk"}
              onClick={() => onCopyAllPending(pending.map((p) => p.id))}
            >
              <FolderSync size={14} />
              <span>{t.destination.copyAllPending}</span>
            </button>
          )}
        </div>

        {pending.length === 0 ? (
          <div style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 7 }}>
            <CheckCircle2 size={15} style={{ color: "var(--emerald)" }} />
            <span>{t.destination.noPending}</span>
          </div>
        ) : (
          <div className="project-list">
            {pending.map((proj) => (
              <div
                key={proj.id}
                className="glass-card interactive project-row"
                onClick={() => onSelectProject(proj.id)}
              >
                <div className="tech-badge-icon">
                  <TechIcon projectType={proj.project_type} />
                </div>
                <div className="row-main">
                  <div className="row-title-line">
                    <span className="row-title">{proj.title}</span>
                    <span className="badge">{translateCategory(proj.category, language)}</span>
                  </div>
                  <div className="row-meta">
                    <span>{formatBytes(proj.size_bytes)}</span>
                    <span>•</span>
                    <span className="mono-path">{proj.original_path}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!destinationPath || busyAction === `copy-${proj.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopyOne(proj.id);
                  }}
                >
                  <FolderSync size={13} />
                  <span>{t.destination.copyOne}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Organized Copies */}
      <div className="glass-card section-card">
        <div style={{ fontWeight: 700, fontSize: 13.5 }}>
          {t.destination.organizedHeading} ({organized.length})
        </div>

        <div className="project-list">
          {organized.map((proj) => (
            <div
              key={proj.id}
              className="glass-card interactive project-row"
              onClick={() => onSelectProject(proj.id)}
            >
              <div className="tech-badge-icon">
                <TechIcon projectType={proj.project_type} />
              </div>
              <div className="row-main">
                <div className="row-title-line">
                  <span className="row-title">{proj.title}</span>
                  <span className="badge">{translateCategory(proj.category, language)}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11 }}>
                    <span className={`sync-dot ${proj.sync_state}`} />
                    <span>{t.sync[proj.sync_state]}</span>
                  </span>
                </div>
                <div className="row-meta">
                  <span className="mono-path">{proj.copied_path}</span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-sm"
                disabled={busyAction === `check-${proj.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCheckChanges(proj.id);
                }}
              >
                <RefreshCw
                  size={13}
                  className={busyAction === `check-${proj.id}` ? "spin" : ""}
                />
                <span>{t.sync.checkForChanges}</span>
              </button>

              {proj.sync_state === "changes_detected" && (
                <button
                  type="button"
                  className="btn btn-amber btn-sm"
                  disabled={busyAction === `sync-${proj.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSyncUpdates(proj.id);
                  }}
                >
                  <FolderSync size={13} />
                  <span>{t.sync.syncUpdates}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
