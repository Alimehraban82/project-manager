import type {
  AppConfig,
  BackupRecord,
  DriveInfo,
  ProjectItem,
  ScanCandidate,
  SyncDiffResult,
} from "./types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    ...options,
  });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      message = data.detail || data.message || message;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{ status: string; offline: boolean; frozen: boolean; data_dir: string }>("/api/health"),

  getConfig: () => request<AppConfig>("/api/config"),

  updateConfig: (patch: Partial<AppConfig>) =>
    request<AppConfig>("/api/config", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  listDrives: () => request<DriveInfo[]>("/api/system/drives"),

  pickFolder: (payload: { title?: string; initial_dir?: string; save_as_destination?: boolean }) =>
    request<{ selected: string | null; cancelled: boolean }>("/api/system/pick-folder", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  openIn: (path: string, target: "vscode" | "explorer" | "terminal") =>
    request<{ ok: boolean }>("/api/system/open", {
      method: "POST",
      body: JSON.stringify({ path, target }),
    }),

  scanDirectories: (roots: string[], max_depth?: number) =>
    request<{ count: number; candidates: ScanCandidate[] }>("/api/scan", {
      method: "POST",
      body: JSON.stringify({ roots, max_depth }),
    }),

  listProjects: () => request<ProjectItem[]>("/api/projects"),

  importProjects: (
    projects: Array<
      Pick<
        ScanCandidate,
        | "title"
        | "clean_folder_name"
        | "original_path"
        | "project_type"
        | "tech_tags"
        | "category"
        | "status"
        | "size_bytes"
        | "file_count"
        | "original_mtime"
      >
    >,
    copy_to_destination: boolean
  ) =>
    request<{ imported: ProjectItem[]; errors: Array<{ project: string; error: string }> }>(
      "/api/projects",
      {
        method: "POST",
        body: JSON.stringify({ projects, copy_to_destination }),
      }
    ),

  importSingleFolder: (folder_path: string, copy_to_destination: boolean) =>
    request<ProjectItem>("/api/projects/import-folder", {
      method: "POST",
      body: JSON.stringify({ folder_path, copy_to_destination }),
    }),

  updateProject: (
    id: string,
    patch: Partial<Pick<ProjectItem, "title" | "clean_folder_name" | "category" | "status" | "notes">>
  ) =>
    request<ProjectItem>(`/api/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  deleteProject: (id: string) =>
    request<{ deleted: boolean }>(`/api/projects/${id}`, {
      method: "DELETE",
    }),

  copyProject: (id: string) =>
    request<ProjectItem>(`/api/projects/${id}/copy`, {
      method: "POST",
    }),

  copyBulk: (project_ids: string[]) =>
    request<{ copied: ProjectItem[]; errors: Array<{ id: string; title: string; error: string }> }>(
      "/api/projects/copy-bulk",
      {
        method: "POST",
        body: JSON.stringify({ project_ids }),
      }
    ),

  checkChanges: (id: string) =>
    request<{ project: ProjectItem; diff: SyncDiffResult }>(`/api/projects/${id}/check-changes`, {
      method: "POST",
    }),

  syncUpdates: (id: string) =>
    request<{ project: ProjectItem; synced_files: number }>(`/api/projects/${id}/sync`, {
      method: "POST",
    }),

  createBackup: (id: string, payload?: { exclude_heavy?: boolean; prefer_copied?: boolean }) =>
    request<{
      backup: BackupRecord;
      details: { zip_path: string; zip_name: string; archived_files: number; size_bytes: number };
      project: ProjectItem;
    }>(`/api/projects/${id}/backup`, {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    }),

  listBackups: (projectId?: string) =>
    request<BackupRecord[]>(
      projectId ? `/api/backups?project_id=${encodeURIComponent(projectId)}` : "/api/backups"
    ),

  deleteBackup: (backupId: string, deleteFile: boolean) =>
    request<{ deleted: boolean }>(
      `/api/backups/${backupId}?delete_file=${deleteFile ? "true" : "false"}`,
      {
        method: "DELETE",
      }
    ),
};
