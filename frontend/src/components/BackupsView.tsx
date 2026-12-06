import { Archive, FolderOpen, Trash2 } from "lucide-react";
import { formatBytes, formatDateTime, getCopy } from "../i18n";
import type { BackupRecord, LanguageCode, ProjectItem } from "../types";

interface BackupsViewProps {
  language: LanguageCode;
  backups: BackupRecord[];
  projects: ProjectItem[];
  onCreateBackup: (projectId: string) => Promise<void>;
  onOpenExplorer: (path: string) => Promise<void>;
  onDeleteBackup: (backupId: string, deleteFile: boolean) => Promise<void>;
  busyAction: string | null;
}

export function BackupsView({
  language,
  backups,
  projects,
  onCreateBackup,
  onOpenExplorer,
  onDeleteBackup,
  busyAction,
}: BackupsViewProps) {
  const t = getCopy(language);

  const getParentDir = (filePath: string) => {
    const idx = Math.max(filePath.lastIndexOf("\\"), filePath.lastIndexOf("/"));
    return idx > 0 ? filePath.slice(0, idx) : filePath;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="glass-card section-card">
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{t.backups.title}</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
            {t.backups.subtitle}
          </div>
        </div>

        {projects.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {projects.slice(0, 8).map((p) => (
              <button
                key={p.id}
                type="button"
                className="btn btn-emerald btn-sm"
                disabled={busyAction === `backup-${p.id}`}
                onClick={() => onCreateBackup(p.id)}
              >
                <Archive size={13} />
                <span>
                  {t.backups.createForProject}: {p.title}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card section-card">
        {backups.length === 0 ? (
          <div className="empty-state">
            <Archive size={28} />
            <div>{t.backups.empty}</div>
          </div>
        ) : (
          <div className="project-list">
            {backups.map((b) => (
              <div key={b.id} className="glass-card project-row" style={{ cursor: "default" }}>
                <div className="tech-badge-icon" style={{ color: "var(--emerald)" }}>
                  <Archive size={17} />
                </div>
                <div className="row-main">
                  <div className="row-title-line">
                    <span className="row-title">{b.zip_name}</span>
                    <span className="badge">{b.project_title}</span>
                    <span className="badge badge-accent">
                      {b.excluded_heavy ? t.backups.excludedHeavy : t.backups.includedAll}
                    </span>
                    {b.exists_on_disk === false && (
                      <span
                        className="badge"
                        style={{
                          color: "var(--rose)",
                          borderColor: "var(--rose-border)",
                          background: "var(--rose-soft)",
                        }}
                      >
                        {t.backups.missingOnDisk}
                      </span>
                    )}
                  </div>
                  <div className="row-meta">
                    <span>{formatBytes(b.size_bytes)}</span>
                    <span>•</span>
                    <span>{formatDateTime(b.created_at, language)}</span>
                    <span>•</span>
                    <span className="mono-path">{b.zip_path}</span>
                  </div>
                </div>

                {b.exists_on_disk !== false && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenExplorer(getParentDir(b.zip_path))}
                  >
                    <FolderOpen size={13} />
                    <span>{t.backups.openLocation}</span>
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => onDeleteBackup(b.id, Boolean(b.exists_on_disk))}
                >
                  <Trash2 size={13} />
                  <span>
                    {b.exists_on_disk ? t.backups.deleteFile : t.backups.deleteRecord}
                  </span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
