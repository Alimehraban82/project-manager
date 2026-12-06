import { useEffect, useState } from "react";
import {
  Archive,
  Check,
  CheckCircle2,
  Clock3,
  Code2,
  Copy,
  FolderOpen,
  FolderSync,
  RefreshCw,
  Save,
  Terminal,
  Trash2,
} from "lucide-react";
import { formatBytes, getCopy, translateCategory } from "../i18n";
import type { LanguageCode, ProjectItem } from "../types";

interface InspectorPanelProps {
  language: LanguageCode;
  project: ProjectItem | null;
  categories: string[];
  hasDestination: boolean;
  onUpdateProject: (
    id: string,
    patch: Partial<Pick<ProjectItem, "title" | "clean_folder_name" | "category" | "status" | "notes">>
  ) => Promise<void>;
  onCopyToWorkspace: (id: string) => Promise<void>;
  onCheckChanges: (id: string) => Promise<void>;
  onSyncUpdates: (id: string) => Promise<void>;
  onCreateBackup: (id: string) => Promise<void>;
  onOpenIn: (path: string, target: "vscode" | "explorer" | "terminal") => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onNotify: (msg: string, type?: "success" | "error") => void;
  busyAction: string | null;
}

export function InspectorPanel({
  language,
  project,
  categories,
  hasDestination,
  onUpdateProject,
  onCopyToWorkspace,
  onCheckChanges,
  onSyncUpdates,
  onCreateBackup,
  onOpenIn,
  onDeleteProject,
  onNotify,
  busyAction,
}: InspectorPanelProps) {
  const t = getCopy(language);
  const [notesDraft, setNotesDraft] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setNotesDraft(project?.notes ?? "");
  }, [project?.id, project?.notes]);

  const handleCopyPath = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(t.inspector.copiedToast, "success");
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!project) {
    return (
      <aside className="inspector">
        <div className="inspector-header">
          <h2 className="inspector-title">{t.inspector.title}</h2>
        </div>
        <div className="empty-state" style={{ marginTop: 40 }}>
          <FolderOpen size={30} />
          <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
            {t.inspector.emptyTitle}
          </div>
          <div style={{ fontSize: 12, lineHeight: 1.6 }}>{t.inspector.emptySubtitle}</div>
        </div>
      </aside>
    );
  }

  const activePath = project.copied_path || project.original_path;
  const isDone = project.status === "completed";
  const notesDirty = notesDraft !== (project.notes ?? "");

  return (
    <aside className="inspector">
      <div className="inspector-header">
        <h2 className="inspector-title">{t.inspector.title}</h2>
        <button
          type="button"
          className={`status-pill ${project.status}`}
          onClick={() =>
            onUpdateProject(project.id, {
              status: isDone ? "in_progress" : "completed",
            })
          }
          title={t.status.toggleHint}
        >
          {isDone ? <CheckCircle2 size={12} /> : <Clock3 size={12} />}
          <span>{isDone ? t.status.completed : t.status.in_progress}</span>
        </button>
      </div>

      {/* Project Summary & Category */}
      <div className="inspector-section">
        <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary)" }}>
          {project.title}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
          <span className="badge badge-accent">{project.project_type}</span>
          <span className="badge">
            {formatBytes(project.size_bytes)} • {project.file_count} {t.inspector.filesCount}
          </span>
        </div>

        <div className="field-label" style={{ marginTop: 4 }}>
          <span>{t.inspector.category}</span>
        </div>
        <select
          className="input-field"
          value={project.category}
          onChange={(e) => onUpdateProject(project.id, { category: e.target.value })}
        >
          {Array.from(new Set([...categories, project.category])).map((cat) => (
            <option key={cat} value={cat} style={{ background: "var(--bg-base)" }}>
              {translateCategory(cat, language)}
            </option>
          ))}
        </select>
      </div>

      {/* Paths & Smart Sync */}
      <div className="inspector-section">
        <div className="field-label">
          <span>{t.inspector.originalPath}</span>
        </div>
        <div className="path-box">
          <span className="path-text" title={project.original_path}>
            {project.original_path}
          </span>
          <button
            type="button"
            className="icon-btn"
            title={t.inspector.copyPath}
            onClick={() => handleCopyPath(project.original_path, "orig")}
          >
            {copiedKey === "orig" ? <Check size={13} /> : <Copy size={13} />}
          </button>
        </div>

        <div className="field-label" style={{ marginTop: 4 }}>
          <span>{t.inspector.copiedPath}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span className={`sync-dot ${project.sync_state}`} />
            <span>{t.sync[project.sync_state]}</span>
          </span>
        </div>

        {project.copied_path ? (
          <div className="path-box">
            <span className="path-text" title={project.copied_path}>
              {project.copied_path}
            </span>
            <button
              type="button"
              className="icon-btn"
              title={t.inspector.copyPath}
              onClick={() => handleCopyPath(project.copied_path, "copy")}
            >
              {copiedKey === "copy" ? <Check size={13} /> : <Copy size={13} />}
            </button>
          </div>
        ) : (
          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
            {t.inspector.notCopiedHint}
          </div>
        )}

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
          {!project.copied_path ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ flex: 1 }}
              disabled={!hasDestination || busyAction === `copy-${project.id}`}
              onClick={() => onCopyToWorkspace(project.id)}
            >
              <FolderSync size={14} />
              <span>{t.sync.copyToWorkspace}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-sm"
                style={{ flex: 1 }}
                disabled={busyAction === `check-${project.id}`}
                onClick={() => onCheckChanges(project.id)}
              >
                <RefreshCw
                  size={13}
                  className={busyAction === `check-${project.id}` ? "spin" : ""}
                />
                <span>{t.sync.checkForChanges}</span>
              </button>

              {project.sync_state === "changes_detected" && (
                <button
                  type="button"
                  className="btn btn-amber btn-sm"
                  style={{ flex: 1 }}
                  disabled={busyAction === `sync-${project.id}`}
                  onClick={() => onSyncUpdates(project.id)}
                >
                  <FolderSync size={13} />
                  <span>
                    {t.sync.syncUpdates} ({project.sync_diff_count})
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Prominent ZIP Backup */}
      <div className="inspector-section">
        <button
          type="button"
          className="btn btn-emerald"
          style={{ width: "100%", padding: "10px 12px" }}
          disabled={busyAction === `backup-${project.id}`}
          onClick={() => onCreateBackup(project.id)}
        >
          <Archive size={16} />
          <span>
            {busyAction === `backup-${project.id}`
              ? t.inspector.backingUp
              : t.inspector.zipBackup}
          </span>
        </button>

        {project.last_backup_path && (
          <div className="path-box" style={{ marginTop: 2 }}>
            <span className="path-text" title={project.last_backup_path}>
              {project.last_backup_path}
            </span>
          </div>
        )}
      </div>

      {/* Open In Tools */}
      <div className="inspector-section">
        <div className="field-label">
          <span>{t.inspector.openIn}</span>
        </div>
        <div className="quick-open-grid">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenIn(activePath, "vscode")}
          >
            <Code2 size={13} />
            <span>{t.inspector.vscode}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenIn(activePath, "explorer")}
          >
            <FolderOpen size={13} />
            <span>{t.inspector.explorer}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenIn(activePath, "terminal")}
          >
            <Terminal size={13} />
            <span>{t.inspector.terminal}</span>
          </button>
        </div>
      </div>

      {/* Quick Notes */}
      <div className="inspector-section">
        <div className="field-label">
          <span>{t.inspector.quickNotes}</span>
          {notesDirty && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ padding: "2px 8px", fontSize: 10.5 }}
              onClick={() => onUpdateProject(project.id, { notes: notesDraft })}
            >
              <Save size={11} />
              <span>{t.inspector.saveNotes}</span>
            </button>
          )}
        </div>
        <textarea
          className="notes-area"
          placeholder={t.inspector.notesPlaceholder}
          value={notesDraft}
          onChange={(e) => setNotesDraft(e.target.value)}
          onBlur={() => {
            if (notesDirty) {
              onUpdateProject(project.id, { notes: notesDraft });
            }
          }}
        />
      </div>

      {/* Remove from Tracker (Non-destructive) */}
      <button
        type="button"
        className="btn btn-danger btn-sm"
        title={t.inspector.removeConfirmHint}
        onClick={() => onDeleteProject(project.id)}
      >
        <Trash2 size={13} />
        <span>{t.inspector.removeProject}</span>
      </button>
    </aside>
  );
}
