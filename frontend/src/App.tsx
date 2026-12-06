import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "./api";
import { DEFAULT_FORMATS } from "./components/FormatSelector";
import { BackupsView } from "./components/BackupsView";
import { DestinationView } from "./components/DestinationView";
import { InspectorPanel } from "./components/InspectorPanel";
import { ProjectList } from "./components/ProjectList";
import { ScannerView } from "./components/ScannerView";
import { SettingsView } from "./components/SettingsView";
import { Sidebar } from "./components/Sidebar";
import { SummaryCards } from "./components/SummaryCards";
import { getCopy, formatBytes } from "./i18n";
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
  onboarding_completed: false,
  scan_formats: DEFAULT_FORMATS,
  theme: "dark",
  language: "en",
  destination_path: "",
  backup_exclude_heavy: true,
  backup_use_subfolder: true,
  excluded_folders: ["node_modules", ".venv", "__pycache__", ".git", "dist", "build"],
  scan_max_depth: 4,
  last_scan_paths: [],
  custom_categories: ["Personal", "Other"],
  default_view_mode: "compact",
};

export function App() {
  const [config, setConfig] = useState<AppConfig>(FALLBACK_CONFIG);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteCopy, setDeleteCopy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [contents, setContents] = useState<Awaited<ReturnType<typeof api.projectContents>> | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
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
  const [backupProgress, setBackupProgress] = useState<{title: string; state: string; processed: number; total: number} | null>(null);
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
      if (!cfg.onboarding_completed) setTourStep(0);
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
    if (backupProgress) return;
    setBusyAction(`backup-${id}`);
    setBackupProgress({title: projects.find(p => p.id === id)?.title || id, state: "preparing", processed: 0, total: 0});
    try {
      const started = await api.startBackupJob(id);
      let job = await api.backupJob(started.job_id);
      while (job.state === "preparing" || job.state === "running") {
        setBackupProgress(prev => prev ? {...prev, state: job.state, processed: job.processed, total: job.total} : prev);
        await new Promise(resolve => setTimeout(resolve, 500));
        job = await api.backupJob(started.job_id);
      }
      if (job.state === "error" || !job.result) throw new Error(job.error || "Backup failed");
      const res = job.result;
      setProjects((prev) => prev.map((p) => (p.id === id ? res.project : p)));
      setBackups((prev) => [{ ...res.backup, exists_on_disk: true }, ...prev]);
      notify(`${res.details.zip_name} (${res.details.archived_files} files)`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "ZIP backup failed", "error");
    } finally {
      setBusyAction(null);
      setBackupProgress(null);
    }
  };

  const handleOpenIn = async (path: string, target: "vscode" | "explorer" | "terminal") => {
    try {
      await api.openIn(path, target);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Unable to launch tool", "error");
    }
  };

  const handleDeleteProject = async (id: string, removeCopy = false) => {
    setDeleting(true);
    try {
      await api.deleteProject(id, removeCopy);
      setDeleteId(null);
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
    } finally { setDeleting(false); }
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

  const handleRunScan = async (roots: string[], depth: number, formats: string[]): Promise<ScanCandidate[]> => {
    try {
      const res = await api.scanDirectories(roots, depth, formats);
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
                onSelectProject={(id) => { setSelectedId(id); void api.projectContents(id).then(setContents).catch((err) => notify(err instanceof Error ? err.message : "Error", "error")); }}
                onDelete={(id) => { setDeleteCopy(false); setDeleteId(id); }}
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
              formats={config.scan_formats}
              onFormatsChange={(formats) => handleUpdateConfig({scan_formats: formats})}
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
              onShowTour={() => setTourStep(0)}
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
        onDeleteProject={async (id) => { setDeleteCopy(false); setDeleteId(id); }}
        onNotify={notify}
        busyAction={busyAction}
      />

      {deleteId && <div className="tour-overlay"><div className="glass-card tour-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title">
        <h2 id="delete-title">{config.language === "fa" ? "حذف پروژه" : "Remove project"}</h2>
        <p>{config.language === "fa" ? "پروژه از فهرست حذف می‌شود. پوشه اصلی حذف نخواهد شد." : "The project will be removed from the list. Its original folder will not be deleted."}</p>
        <div className="mono-path">{projects.find(p => p.id === deleteId)?.copied_path || (config.language === "fa" ? "نسخه کپی‌شده ندارد" : "No copied folder")}</div>
        <label><input type="checkbox" checked={deleteCopy} disabled={!projects.find(p => p.id === deleteId)?.copied_path} onChange={e => setDeleteCopy(e.target.checked)} /> {config.language === "fa" ? "نسخه کپی‌شده در فضای کار را نیز برای همیشه حذف کن" : "Also permanently delete the copied folder in the workspace"}</label>
        {deleteCopy && <p style={{color:"var(--rose)"}}>{config.language === "fa" ? "هشدار: این حذف قابل بازگردانی نیست و بکاپ‌های داخل پوشه نیز حذف می‌شوند." : "Warning: this is permanent and also removes backups inside the copied folder."}</p>}
        <div className="tour-actions"><button className="btn" disabled={deleting} onClick={() => setDeleteId(null)}>{config.language === "fa" ? "انصراف" : "Cancel"}</button><button className="btn btn-danger" disabled={deleting} onClick={() => void handleDeleteProject(deleteId, deleteCopy)}>{config.language === "fa" ? "تأیید حذف" : "Confirm removal"}</button></div>
      </div></div>}
      {contents && <div className="tour-overlay"><div className="glass-card tour-dialog contents-dialog" role="dialog" aria-modal="true" aria-labelledby="contents-title">
        <h2 id="contents-title">{contents.name}</h2><div className="mono-path">{contents.path}</div>
        <p>{config.language === "fa" ? "حجم ثبت‌شده در پروژه" : "Recorded project size"}: {formatBytes(contents.size_bytes)}</p>
        {contents.relative && <button type="button" className="btn btn-sm" onClick={() => { const parent = contents.relative.replace(/[/\\][^/\\]+$/, ""); const target = parent === contents.relative ? "" : parent; if (selectedId) void api.projectContents(selectedId, target).then(setContents).catch(err => notify(String(err), "error")); }}>{config.language === "fa" ? "پوشه بالاتر" : "Parent folder"}</button>}
        <ul>{contents.entries.map((entry) => <li key={entry.name}>{entry.is_directory ? <button type="button" className="btn btn-sm" onClick={() => { if (selectedId) void api.projectContents(selectedId, [contents.relative, entry.name].filter(Boolean).join("/")).then(setContents).catch(err => notify(String(err), "error")); }}>📁 {entry.name}</button> : <span>{entry.is_link ? "↗" : "📄"} {entry.name} {entry.size_bytes !== null ? ` · ${formatBytes(entry.size_bytes)}` : ""}</span>}</li>)}</ul>
        <button className="btn" onClick={() => setContents(null)}>{config.language === "fa" ? "بستن" : "Close"}</button>
      </div></div>}
      {tourStep !== null && (() => {
        const steps = config.language === "fa" ? [
          ["به DevVault خوش آمدید", "پروژه‌های خود را به‌صورت آفلاین مدیریت کنید. زبان و ظاهر را از نوار کناری تغییر دهید."],
          ["فضای کار", "از بخش مقصد، پوشه فضای کار خود را انتخاب کنید. نسخه اصلی پروژه‌ها دست‌نخورده می‌ماند."],
          ["اسکن پوشه", "در بخش اسکن، پوشه دلخواه را انتخاب و پروژه‌ها را پیدا کنید."],
          ["مدیریت و بکاپ", "در داشبورد وضعیت پروژه را تغییر دهید و از پروژه‌ها بکاپ ZIP بسازید."]
        ] : [
          ["Welcome to DevVault", "Manage projects offline. Change the language or theme from the sidebar."],
          ["Workspace", "Choose a destination folder. Your original projects are left untouched."],
          ["Scan a folder", "Open System Scan, choose a custom folder and discover projects."],
          ["Manage and back up", "Change project status in the dashboard and create ZIP backups."]
        ];
        return <div className="tour-overlay" role="presentation"><div className="glass-card tour-dialog" role="dialog" aria-modal="true" aria-labelledby="tour-title">
          <div className="field-label">{tourStep + 1} / {steps.length}</div>
          <h2 id="tour-title">{steps[tourStep][0]}</h2><p>{steps[tourStep][1]}</p>
          <div className="tour-actions">
            {tourStep > 0 && <button className="btn" onClick={() => setTourStep(tourStep - 1)}>{config.language === "fa" ? "قبلی" : "Back"}</button>}
            <button className="btn" onClick={() => { setTourStep(null); void handleUpdateConfig({onboarding_completed: true}); }}>{config.language === "fa" ? "بستن" : "Skip"}</button>
            <button className="btn btn-primary" onClick={() => { if (tourStep < steps.length - 1) setTourStep(tourStep + 1); else { setTourStep(null); void handleUpdateConfig({onboarding_completed: true}); } }}>{tourStep === steps.length - 1 ? (config.language === "fa" ? "پایان" : "Finish") : (config.language === "fa" ? "بعدی" : "Next")}</button>
          </div>
        </div></div>;
      })()}
      {backupProgress && <div className="backup-progress" role="status"><strong>{config.language === "fa" ? "در حال تهیه بکاپ" : "Backing up"}: {backupProgress.title}</strong><div>{backupProgress.state === "preparing" ? (config.language === "fa" ? "در حال بررسی فایل‌ها…" : "Preparing files…") : `${formatBytes(backupProgress.processed)} / ${formatBytes(backupProgress.total)}`}</div><progress max={100} value={backupProgress.total > 0 ? Math.min(100, backupProgress.processed / backupProgress.total * 100) : undefined} /></div>}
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
