import { useState } from "react";
import {
  Check,
  FolderPlus,
  FolderSync,
  HardDrive,
  Loader2,
  Plus,
  Radar,
  X,
} from "lucide-react";
import { formatBytes, getCopy, translateCategory } from "../i18n";
import type { DriveInfo, LanguageCode, ScanCandidate } from "../types";
import { FormatSelector } from "./FormatSelector";
import { TechIcon } from "./TechIcon";

interface ScannerViewProps {
  language: LanguageCode;
  drives: DriveInfo[];
  hasDestination: boolean;
  defaultDepth: number;
  formats: string[];
  onFormatsChange: (formats: string[]) => Promise<void>;
  onPickFolder: () => Promise<string | null>;
  onRunScan: (roots: string[], depth: number, formats: string[]) => Promise<ScanCandidate[]>;
  onImportCandidates: (candidates: ScanCandidate[], copyToDest: boolean) => Promise<void>;
}

export function ScannerView({
  language,
  drives,
  hasDestination,
  defaultDepth,
  formats,
  onFormatsChange,
  onPickFolder,
  onRunScan,
  onImportCandidates,
}: ScannerViewProps) {
  const t = getCopy(language);
  const [selectedRoots, setSelectedRoots] = useState<string[]>([]);
  const [maxDepth, setMaxDepth] = useState<number>(defaultDepth);
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [candidates, setCandidates] = useState<ScanCandidate[]>([]);
  const [pickedPaths, setPickedPaths] = useState<Set<string>>(new Set());

  const toggleRoot = (path: string) => {
    setSelectedRoots((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const handleAddCustomFolder = async () => {
    const picked = await onPickFolder();
    if (picked && !selectedRoots.includes(picked)) {
      setSelectedRoots((prev) => [...prev, picked]);
    }
  };

  const handleScan = async () => {
    if (selectedRoots.length === 0) return;
    setScanning(true);
    try {
      const found = await onRunScan(selectedRoots, maxDepth, formats);
      setCandidates(found);
      const autoPick = new Set(
        found.filter((c) => !c.already_tracked).map((c) => c.original_path)
      );
      setPickedPaths(autoPick);
    } finally {
      setScanning(false);
    }
  };

  const toggleCandidate = (path: string) => {
    setPickedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleSelectAllNew = () => {
    setPickedPaths(
      new Set(candidates.filter((c) => !c.already_tracked).map((c) => c.original_path))
    );
  };

  const handleImport = async (copyToDest: boolean) => {
    const chosen = candidates.filter((c) => pickedPaths.has(c.original_path));
    if (chosen.length === 0) return;
    setImporting(true);
    try {
      await onImportCandidates(chosen, copyToDest);
      setCandidates((prev) =>
        prev.map((c) =>
          pickedPaths.has(c.original_path) ? { ...c, already_tracked: true } : c
        )
      );
      setPickedPaths(new Set());
    } finally {
      setImporting(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="glass-card section-card">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>{t.scan.title}</div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
              {t.scan.subtitle}
            </div>
          </div>

        </div>

        <div className="field-label">{t.scan.drivesHeading}</div>
        <div className="drive-grid">
          <button type="button" className="drive-tile custom-folder-tile" onClick={handleAddCustomFolder}>
            <FolderPlus size={22} /><strong>{t.scan.customFolderBtn}</strong>
          </button>
          {drives.map((drive) => {
            const selected = selectedRoots.includes(drive.path);
            const usedPct =
              drive.total_bytes > 0
                ? Math.round((drive.used_bytes / drive.total_bytes) * 100)
                : 0;
            return (
              <button
                key={drive.path}
                type="button"
                className={`drive-tile ${selected ? "selected" : ""}`}
                onClick={() => toggleRoot(drive.path)}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 700 }}>
                    <HardDrive size={15} />
                    <span>{drive.label}</span>
                  </span>
                  <span className="badge">{drive.fstype}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${usedPct}%` }} />
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  {formatBytes(drive.free_bytes)} {t.scan.freeOf} {formatBytes(drive.total_bytes)}
                </div>
              </button>
            );
          })}
        </div>

        <FormatSelector language={language} value={formats} onChange={(v) => void onFormatsChange(v)} />
        <div className="field-label">{t.scan.selectedTargets}</div>
        {selectedRoots.length === 0 ? (
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t.scan.noTargets}</div>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {selectedRoots.map((root) => (
              <span key={root} className="badge badge-accent" style={{ padding: "4px 9px" }}>
                <span className="mono-path">{root}</span>
                <button
                  type="button"
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    display: "inline-flex",
                    padding: 0,
                  }}
                  onClick={() => toggleRoot(root)}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              {t.scan.scanDepth}:
            </span>
            <select
              className="input-field"
              style={{ width: 74, padding: "5px 8px" }}
              value={maxDepth}
              onChange={(e) => setMaxDepth(Number(e.target.value))}
            >
              {[2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d} style={{ background: "var(--bg-base)" }}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            disabled={selectedRoots.length === 0 || scanning}
            onClick={handleScan}
          >
            {scanning ? <Loader2 size={15} className="spin" /> : <Radar size={15} />}
            <span>{scanning ? t.scan.scanning : t.scan.scanNowBtn}</span>
          </button>
        </div>
      </div>

      {/* Scan Results */}
      <div className="glass-card section-card">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {t.scan.resultsHeading} ({candidates.length})
          </div>
          {candidates.length > 0 && (
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-sm" onClick={handleSelectAllNew}>
                {t.scan.selectAllNew}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={pickedPaths.size === 0 || importing}
                onClick={() => handleImport(false)}
              >
                <Plus size={14} />
                <span>
                  {t.scan.importSelected} ({pickedPaths.size})
                </span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={pickedPaths.size === 0 || !hasDestination || importing}
                onClick={() => handleImport(true)}
              >
                <FolderSync size={14} />
                <span>{t.scan.importAndCopy}</span>
              </button>
            </div>
          )}
        </div>

        {candidates.length === 0 ? (
          <div className="empty-state">
            <Radar size={26} />
            <div>{t.scan.emptyResults}</div>
          </div>
        ) : (
          <div className="project-list">
            {candidates.map((cand) => {
              const checked = pickedPaths.has(cand.original_path);
              return (
                <div
                  key={cand.original_path}
                  className={`glass-card interactive project-row ${checked ? "selected" : ""}`}
                  onClick={() => toggleCandidate(cand.original_path)}
                  role="button"
                  tabIndex={0}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {}}
                    style={{ cursor: "pointer" }}
                  />
                  <div className="tech-badge-icon">
                    <TechIcon projectType={cand.project_type} />
                  </div>
                  <div className="row-main">
                    <div className="row-title-line">
                      <span className="row-title">{cand.title}</span>
                      <span className="badge">{translateCategory(cand.category, language)}</span>
                      <span className="badge badge-accent">{cand.project_type}</span>
                      {cand.already_tracked && (
                        <span
                          className="badge"
                          style={{
                            color: "var(--emerald)",
                            borderColor: "var(--emerald-border)",
                            background: "var(--emerald-soft)",
                          }}
                        >
                          <Check size={11} />
                          {t.scan.alreadyTracked}
                        </span>
                      )}
                    </div>
                    <div className="row-meta">
                      <span>{formatBytes(cand.size_bytes)}</span>
                      <span>•</span>
                      <span>
                        {cand.file_count} {t.inspector.filesCount}
                      </span>
                      <span>•</span>
                      <span className="mono-path">{cand.original_path}</span>
                    </div>
                  </div>
                  <span className={`status-pill ${cand.status}`}>
                    {cand.status === "completed" ? t.status.completed : t.status.in_progress}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
