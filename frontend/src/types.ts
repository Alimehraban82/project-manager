export type ThemeMode = "dark" | "light";
export type LanguageCode = "en" | "fa";
export type ProjectStatus = "in_progress" | "completed";
export type ViewMode = "compact" | "detailed";
export type NavSection = "dashboard" | "scan" | "destination" | "backups" | "settings";

export type SyncState =
  | "up_to_date"
  | "changes_detected"
  | "not_copied"
  | "original_missing"
  | "copied_missing";

export interface AppConfig {
  onboarding_completed: boolean;
  scan_formats: string[];
  theme: ThemeMode;
  language: LanguageCode;
  destination_path: string;
  backup_exclude_heavy: boolean;
  backup_use_subfolder: boolean;
  excluded_folders: string[];
  scan_max_depth: number;
  last_scan_paths: string[];
  custom_categories: string[];
  default_view_mode: ViewMode;
}

export interface ProjectItem {
  id: string;
  title: string;
  clean_folder_name: string;
  original_path: string;
  copied_path: string;
  project_type: string;
  tech_tags: string[];
  category: string;
  status: ProjectStatus;
  size_bytes: number;
  file_count: number;
  original_mtime: number;
  copied_mtime: number;
  sync_state: SyncState;
  sync_diff_count: number;
  last_checked_at: string;
  last_synced_at: string;
  last_backup_path: string;
  last_backup_at: string;
  notes: string;
  created_at: string;
  updated_at: string;
  original_exists?: boolean;
  copied_exists?: boolean;
}

export interface ScanCandidate {
  title: string;
  clean_folder_name: string;
  original_path: string;
  project_type: string;
  tech_tags: string[];
  category: string;
  status: ProjectStatus;
  size_bytes: number;
  file_count: number;
  original_mtime: number;
  already_tracked: boolean;
  existing_id: string | null;
}

export interface DriveInfo {
  path: string;
  label: string;
  fstype: string;
  total_bytes: number;
  free_bytes: number;
  used_bytes: number;
}

export interface SyncDiffResult {
  sync_state: SyncState;
  sync_diff_count: number;
  added: string[];
  modified: string[];
  removed: string[];
  added_count?: number;
  modified_count?: number;
  removed_count?: number;
  last_checked_at: string;
}

export interface BackupRecord {
  id: string;
  project_id: string;
  project_title: string;
  zip_path: string;
  zip_name: string;
  size_bytes: number;
  excluded_heavy: boolean;
  created_at: string;
  exists_on_disk?: boolean;
}
