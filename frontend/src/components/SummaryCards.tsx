import { CheckCircle2, Clock3, FolderKanban } from "lucide-react";
import { getCopy } from "../i18n";
import type { LanguageCode, ProjectStatus } from "../types";

interface SummaryCardsProps {
  language: LanguageCode;
  total: number;
  inProgress: number;
  completed: number;
  statusFilter: "all" | ProjectStatus;
  onSelectFilter: (filter: "all" | ProjectStatus) => void;
}

export function SummaryCards({
  language,
  total,
  inProgress,
  completed,
  statusFilter,
  onSelectFilter,
}: SummaryCardsProps) {
  const t = getCopy(language);

  return (
    <div className="summary-grid">
      <button
        type="button"
        className={`glass-card interactive summary-card ${statusFilter === "all" ? "selected" : ""}`}
        onClick={() => onSelectFilter("all")}
        title={t.summary.clickToFilter}
      >
        <div>
          <div className="summary-label">{t.summary.totalProjects}</div>
          <div className="summary-value">{total}</div>
        </div>
        <div className="summary-icon total">
          <FolderKanban size={18} />
        </div>
      </button>

      <button
        type="button"
        className={`glass-card interactive summary-card ${
          statusFilter === "in_progress" ? "selected" : ""
        }`}
        onClick={() =>
          onSelectFilter(statusFilter === "in_progress" ? "all" : "in_progress")
        }
        title={t.summary.clickToFilter}
      >
        <div>
          <div className="summary-label">{t.summary.inProgress}</div>
          <div className="summary-value">{inProgress}</div>
        </div>
        <div className="summary-icon progress">
          <Clock3 size={18} />
        </div>
      </button>

      <button
        type="button"
        className={`glass-card interactive summary-card ${
          statusFilter === "completed" ? "selected" : ""
        }`}
        onClick={() => onSelectFilter(statusFilter === "completed" ? "all" : "completed")}
        title={t.summary.clickToFilter}
      >
        <div>
          <div className="summary-label">{t.summary.completed}</div>
          <div className="summary-value">{completed}</div>
        </div>
        <div className="summary-icon completed">
          <CheckCircle2 size={18} />
        </div>
      </button>
    </div>
  );
}
