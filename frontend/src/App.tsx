import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "./api";
import { BackupsView } from "./components/BackupsView";
import { DestinationView } from "./components/DestinationView";
import { InspectorPanel } from "./components/InspectorPanel";
import { ProjectList } from "./components/ProjectList";
import { ScannerView } from "./components/ScannerView";
import { SettingsView } from "./components/SettingsView";
import { Sidebar } from "./components/Sidebar";
import { SummaryCards } from "./components/SummaryCards";
import { getCopy } from "./i18n";
import type {
  AppConfig,
  BackupRecord,
  DriveInfo,
  LanguageCode,
  NavSection,
  ProjectItem,
  ProjectStatus,
  ScanCandidate,
  ThemeMode,
  ViewMode,
} from "./types";

const FALLBACK_CONFIG: AppConfig = {
  theme: "dark",
  language: "en",
  destination_path: "",
  backup_exclude_heavy: true,
  backup_use_subfolder: true,
  excluded_folders: ["node_modules", ".venv", "__pycache__", ".git", "dist", "build"],
  scan_max_depth: 4,
  last_scan_paths: [],
  custom_categories: ["Personal", "University", "Other"],
  default_view_mode: "compact",
};

export function App() {
  const [config, setConfig] = useState<AppConfig>(FALLBACK_CONFIG);
  const [dataDir, setDataDir] = useState<string>("");
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [activeNav, setActiveNav] = useState<NavSection>("dashboard");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("compact");
  const [statusFilter, setStatusFilter] = useState<"all" | ProjectStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  const notify = useCallback((msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3200);
  }, []);

  // Apply theme and RTL/LTR direction dynamically
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", config.theme);
    document.documentElement.lang = config.language;
    document.documentElement.dir = config.language === "fa" ? "rtl" : "ltr";
  }, [config.theme, config.language]);

  const loadAll = useCallback(async () => {
    try {
      const [cfg, projList, driveList, backupList, healthInfo] = await Promise.all([
        api.getConfig(),
        api.listProjects(),
        api.listDrives(),
        api.listBackups(),
        api.health(),
      ]);
      setConfig(cfg);
      setViewMode(cfg.default_view_mode || "compact");
      setProjects(projList);
      setDrives(driveList);
      setBackups(backupList);
      setDataDir(healthInfo.data_dir);
      setSelectedId((prev) => prev ?? (projList[0]?.id || null));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to connect to local backend", "error");
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const t = getCopy(config.language);

  const handleUpdateConfig = async (patch: Partial<AppConfig>) => {
    try {
      const updated = await api.updateConfig(patch);
      setConfig(updated);
      if (patch.default_view_mode) setViewMode(patch.default_view_mode);
      if (patch.excluded_folders || patch.custom_categories || patch.scan_max_depth) {
        notify(getCopy(updated.language).settings.savedToast, "success");
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to update settings", "error");
    }
  };

  const handleChangeLanguage = (lang: LanguageCode) => {
    void handleUpdateConfig({ language: lang });
  };

  const handleChangeTheme = (theme: ThemeMode) => {
    void handleUpdateConfig({ theme });
  };

  const handleUpdateProject = async (
    id: string,
    patch: Partial<Pick<ProjectItem, "title" | "clean_folder_name" | "category" | "status" | "notes">>
  ) => {
    try {
      const updated = await api.updateProject(id, patch);
      setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
      if (patch.notes !== undefined) {
        notify(t.inspector.notesSaved, "success");
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to update project", "error");
    }
  };

  const handleToggleStatus = (project: ProjectItem) => {
    const nextStatus: ProjectStatus =
      project.status === "completed" ? "in_progress" : "completed";
    void handleUpdateProject(project.id, { status: nextStatus });
  };

  const handleCopyToWorkspace = async (id: string) => {
    setBusyAction(`copy-${id}`);
    try {
      const updated = await api.copyProject(id);
      setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
      notify(`${updated.title} -> ${updated.copied_path}`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Safe copy failed", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyBulk = async (ids: string[]) => {
    setBusyAction("copy-bulk");
    try {
      const res = await api.copyBulk(ids);
      const map = new Map(res.copied.map((p) => [p.id, p]));
      setProjects((prev) => prev.map((p) => map.get(p.id) ?? p));
      notify(`${res.copied.length} projects safely copied`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Bulk copy failed", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleCheckChanges = async (id: string) => {
    setBusyAction(`check-${id}`);
    try {
      const res = await api.checkChanges(id);
      setProjects((prev) => prev.map((p) => (p.id === id ? res.project : p)));
      const msg =
        res.diff.sync_state === "changes_detected"
          ? `${t.sync.changes_detected}: ${res.diff.sync_diff_count} ${t.sync.filesDiffer}`
          : t.sync[res.diff.sync_state];
      notify(msg, res.diff.sync_state === "changes_detected" ? "error" : "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Change check failed", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncUpdates = async (id: string) => {
    setBusyAction(`sync-${id}`);
    try {
      const res = await api.syncUpdates(id);
      setProjects((prev) => prev.map((p) => (p.id === id ? res.project : p)));
      notify(`${t.sync.up_to_date} (${res.synced_files})`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Sync failed", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateBackup = async (id: string) => {
    setBusyAction(`backup-${id}`);
    try {
      const res = await api.createBackup(id);
      setProjects((prev) => prev.map((p) => (p.id === id ? res.project : p)));
      setBackups((prev) => [{ ...res.backup, exists_on_disk: true }, ...prev]);
      notify(`${res.details.zip_name} (${res.details.archived_files} files)`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "ZIP backup failed", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenIn = async (path: string, target: "vscode" | "explorer" | "terminal") => {
    try {
      await api.openIn(path, target);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Unable to launch tool", "error");
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await api.deleteProject(id);
      setProjects((prev) => {
        const remaining = prev.filter((p) => p.id !== id);
        if (selectedId === id) {
          setSelectedId(remaining[0]?.id || null);
        }
        return remaining;
      });
      setBackups((prev) => prev.filter((b) => b.project_id !== id));
      notify(t.common.success, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to remove project", "error");
    }
  };

  const handleAddSingleFolder = async () => {
    try {
      const picked = await api.pickFolder({ title: t.filters.addFolder });
      if (!picked.selected) return;
      const proj = await api.importSingleFolder(picked.selected, false);
      setProjects((prev) => {
        const filtered = prev.filter((p) => p.id !== proj.id);
        return [proj, ...filtered];
      });
      setSelectedId(proj.id);
      notify(proj.title, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to add folder", "error");
    }
  };

  const handleChooseDestination = async () => {
    try {
      const res = await api.pickFolder({
        title: t.destination.chooseFolder,
        initial_dir: config.destination_path,
        save_as_destination: true,
      });
      if (!res.cancelled && res.selected) {
        setConfig((prev) => ({ ...prev, destination_path: res.selected! }));
        notify(res.selected, "success");
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to select destination", "error");
    }
  };

  const handlePickScanFolder = async () => {
    const res = await api.pickFolder({ title: t.scan.customFolderBtn });
    return res.selected;
  };

  const handleRunScan = async (roots: string[], depth: number): Promise<ScanCandidate[]> => {
    try {
      const res = await api.scanDirectories(roots, depth);
      return res.candidates;
    } catch (err) {
      notify(err instanceof Error ? err.message : "Scan failed", "error");
      return [];
    }
  };

  const handleImportCandidates = async (
    candidates: ScanCandidate[],
    copyToDest: boolean
  ) => {
    try {
      const res = await api.importProjects(candidates, copyToDest);
      const fresh = await api.listProjects();
      setProjects(fresh);
      if (res.imported[0]) setSelectedId(res.imported[0].id);
      notify(`${res.imported.length} ${t.common.success}`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Import failed", "error");
    }
  };

  const handleDeleteBackup = async (backupId: string, deleteFile: boolean) => {
    try {
      await api.deleteBackup(backupId, deleteFile);
      setBackups((prev) => prev.filter((b) => b.id !== backupId));
      notify(t.common.success, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Delete backup failed", "error");
    }
  };

  // Filtered projects
  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (
        categoryFilter !== "all" &&
        p.category.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.original_path.toLowerCase().includes(q) ||
        p.project_type.toLowerCase().includes(q) ||
        p.tech_tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [projects, statusFilter, categoryFilter, searchQuery]);

  const inProgressCount = useMemo(
    () => projects.filter((p) => p.status === "in_progress").length,
    [projects]
  );
  const completedCount = useMemo(
    () => projects.filter((p) => p.status === "completed").length,
    [projects]
  );
  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedId) ?? null,
    [projects, selectedId]
  );

  const BreadcrumbChevron =
    config.language === "fa" ? <ChevronLeft size={13} /> : <ChevronRight size={13} />;

  return (
    <div className="app-shell">
      {/* Subtle animated mesh background */}
      <div className="ambient-bg" aria-hidden="true">
        <div className="ambient-blob blob-1" />
        <div className="ambient-blob blob-2" />
        <div className="ambient-blob blob-3" />
      </div>

      {/* Left Sidebar */}
      <Sidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        language={config.language}
        onChangeLanguage={handleChangeLanguage}
        theme={config.theme}
        onChangeTheme={handleChangeTheme}
        projectCount={projects.length}
        backupCount={backups.length}
      />

      {/* Center Main Panel */}
      <main className="main-panel">
        <header className="main-header">
          <div className="header-titles">
            <div className="breadcrumb">
              <span>{t.appName}</span>
              {BreadcrumbChevron}
              <span>{t.nav[activeNav]}</span>
            </div>
            <h1 className="page-title">{t.headerTitle}</h1>
          </div>

          {config.destination_path && (
            <button
              type="button"
              className="badge"
              style={{ cursor: "pointer", padding: "5px 10px" }}
              onClick={() => setActiveNav("destination")}
              title={config.destination_path}
            >
              <span className="mono-path">{config.destination_path}</span>
            </button>
          )}
        </header>

        <div className="main-scroll">
          {activeNav === "dashboard" && (
            <>
              <SummaryCards
                language={config.language}
                total={projects.length}
                inProgress={inProgressCount}
                completed={completedCount}
                statusFilter={statusFilter}
                onSelectFilter={setStatusFilter}
              />
              <ProjectList
                language={config.language}
                projects={filteredProjects}
                selectedId={selectedId}
                onSelectProject={setSelectedId}
                onToggleStatus={handleToggleStatus}
                onQuickBackup={(proj) => void handleCreateBackup(proj.id)}
                onOpenExplorer={(path) => void handleOpenIn(path, "explorer")}
                viewMode={viewMode}
                onChangeViewMode={(mode) => {
                  setViewMode(mode);
                  void handleUpdateConfig({ default_view_mode: mode });
                }}
                searchQuery={searchQuery}
                onChangeSearch={setSearchQuery}
                categoryFilter={categoryFilter}
                onChangeCategory={setCategoryFilter}
                categories={config.custom_categories}
                onAddSingleFolder={() => void handleAddSingleFolder()}
                busyId={busyAction?.startsWith("backup-") ? busyAction.replace("backup-", "") : null}
              />
            </>
          )}

          {activeNav === "scan" && (
            <ScannerView
              language={config.language}
              drives={drives}
              hasDestination={Boolean(config.destination_path)}
              defaultDepth={config.scan_max_depth}
              onPickFolder={handlePickScanFolder}
              onRunScan={handleRunScan}
              onImportCandidates={handleImportCandidates}
            />
          )}

          {activeNav === "destination" && (
            <DestinationView
              language={config.language}
              destinationPath={config.destination_path}
              projects={projects}
              onChooseDestination={handleChooseDestination}
              onOpenExplorer={(path) => handleOpenIn(path, "explorer")}
              onCopyOne={handleCopyToWorkspace}
              onCopyAllPending={handleCopyBulk}
              onCheckChanges={handleCheckChanges}
              onSyncUpdates={handleSyncUpdates}
              onSelectProject={setSelectedId}
              busyAction={busyAction}
            />
          )}

          {activeNav === "backups" && (
            <BackupsView
              language={config.language}
              backups={backups}
              projects={projects}
              onCreateBackup={handleCreateBackup}
              onOpenExplorer={(path) => handleOpenIn(path, "explorer")}
              onDeleteBackup={handleDeleteBackup}
              busyAction={busyAction}
            />
          )}

          {activeNav === "settings" && (
            <SettingsView
              config={config}
              dataDir={dataDir}
              onUpdateConfig={handleUpdateConfig}
            />
          )}
        </div>
      </main>

      {/* Right Inspector Panel */}
      <InspectorPanel
        language={config.language}
        project={selectedProject}
        categories={config.custom_categories}
        hasDestination={Boolean(config.destination_path)}
        onUpdateProject={handleUpdateProject}
        onCopyToWorkspace={handleCopyToWorkspace}
        onCheckChanges={handleCheckChanges}
        onSyncUpdates={handleSyncUpdates}
        onCreateBackup={handleCreateBackup}
        onOpenIn={handleOpenIn}
        onDeleteProject={handleDeleteProject}
        onNotify={notify}
        busyAction={busyAction}
      />

      {/* Toast Notification */}
      {toast && (
        <div className={`toast-banner ${toast.type}`} role="status">
          {toast.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
export default App;
