import { useEffect, useState } from "react";
import { api } from "../api";
import { Save } from "lucide-react";
import { FormatSelector } from "./FormatSelector";
import { getCopy } from "../i18n";
import type { AppConfig, LanguageCode, ThemeMode } from "../types";

interface SettingsViewProps {
  config: AppConfig;
  dataDir: string;
  onShowTour: () => void;
  onUpdateConfig: (patch: Partial<AppConfig>) => Promise<void>;
}

export function SettingsView({ config, dataDir, onUpdateConfig, onShowTour }: SettingsViewProps) {
  const t = getCopy(config.language);
  const [excludedText, setExcludedText] = useState(config.excluded_folders.join(", "));
  const [categoriesText, setCategoriesText] = useState(config.custom_categories.join(", "));
  const [scanDepth, setScanDepth] = useState(config.scan_max_depth);

  useEffect(() => {
    setExcludedText(config.excluded_folders.join(", "));
    setCategoriesText(config.custom_categories.join(", "));
    setScanDepth(config.scan_max_depth);
  }, [config]);

  const handleSaveLists = async () => {
    const excluded = excludedText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const categories = categoriesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await onUpdateConfig({
      excluded_folders: excluded,
      custom_categories: categories.length > 0 ? categories : ["Personal", "Other"],
      scan_max_depth: scanDepth,
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="glass-card section-card">
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{t.settings.title}</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
            {t.settings.subtitle}
          </div>
        </div>

        <div className="field-label">{t.settings.appearance}</div>

        <div className="control-row">
          <div>
            <div style={{ fontWeight: 600 }}>{t.controls.theme}</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t.settings.themeDesc}</div>
          </div>
          <div className="segmented">
            {(["dark", "light"] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`segmented-btn ${config.theme === mode ? "active" : ""}`}
                onClick={() => onUpdateConfig({ theme: mode })}
              >
                {mode === "dark" ? t.controls.dark : t.controls.light}
              </button>
            ))}
          </div>
        </div>

        <div className="control-row">
          <div>
            <div style={{ fontWeight: 600 }}>{t.controls.language}</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{t.settings.langDesc}</div>
          </div>
          <div className="segmented">
            {(["en", "fa"] as LanguageCode[]).map((lang) => (
              <button
                key={lang}
                type="button"
                className={`segmented-btn ${config.language === lang ? "active" : ""}`}
                onClick={() => onUpdateConfig({ language: lang })}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Backup Rules */}
      <div className="glass-card section-card">
        <div className="field-label">{t.settings.backupRules}</div>

        <div className="control-row">
          <div>
            <div style={{ fontWeight: 600 }}>{t.settings.excludeHeavyLabel}</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {t.settings.excludeHeavyDesc}
            </div>
          </div>
          <button
            type="button"
            className={`toggle-switch ${config.backup_exclude_heavy ? "on" : ""}`}
            onClick={() =>
              onUpdateConfig({ backup_exclude_heavy: !config.backup_exclude_heavy })
            }
            aria-pressed={config.backup_exclude_heavy}
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div className="control-row">
          <div>
            <div style={{ fontWeight: 600 }}>{t.settings.useSubfolderLabel}</div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
              {t.settings.useSubfolderDesc}
            </div>
          </div>
          <button
            type="button"
            className={`toggle-switch ${config.backup_use_subfolder ? "on" : ""}`}
            onClick={() =>
              onUpdateConfig({ backup_use_subfolder: !config.backup_use_subfolder })
            }
            aria-pressed={config.backup_use_subfolder}
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div>
          <div className="field-label" style={{ marginBottom: 5 }}>
            {t.settings.excludedListLabel}
          </div>
          <input
            type="text"
            className="input-field mono-path"
            value={excludedText}
            onChange={(e) => setExcludedText(e.target.value)}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 160px", gap: 10 }}>
          <div>
            <div className="field-label" style={{ marginBottom: 5 }}>
              {t.settings.categoriesLabel}
            </div>
            <input
              type="text"
              className="input-field"
              value={categoriesText}
              onChange={(e) => setCategoriesText(e.target.value)}
            />
          </div>
          <div>
            <div className="field-label" style={{ marginBottom: 5 }}>
              {t.settings.maxDepthLabel}
            </div>
            <select
              className="input-field"
              value={scanDepth}
              onChange={(e) => setScanDepth(Number(e.target.value))}
            >
              {[2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d} style={{ background: "var(--bg-base)" }}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveLists}>
            <Save size={14} />
            <span>{t.settings.saveSettings}</span>
          </button>
        </div>
      </div>

      <div className="glass-card section-card"><FormatSelector language={config.language} value={config.scan_formats} onChange={(v) => void onUpdateConfig({ scan_formats: v })} /></div>
      <div className="glass-card section-card">
        <div className="field-label">{config.language === "fa" ? "آموزش و درباره سازنده" : "Help & About"}</div>
        <button type="button" className="btn" onClick={onShowTour}>{config.language === "fa" ? "مشاهده دوباره آموزش" : "Replay walkthrough"}</button>
        <div><strong>DevVault</strong> · v1.0.0</div>
        <div>{config.language === "fa" ? "سازنده" : "Developer"}: <span dir="ltr">Ali Mehraban</span></div>
        <button className="telegram-button" type="button" onClick={() => void api.contactDeveloper().catch(() => window.alert(config.language === "fa" ? "مرورگر باز نشد. آدرس تلگرام: t.me/alimehraban2237" : "Could not open the browser. Telegram: t.me/alimehraban2237"))}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M21.85 4.67 18.66 19.7c-.24 1.06-.87 1.32-1.76.82l-4.85-3.58-2.34 2.25c-.26.26-.48.48-.98.48l.35-4.94 8.99-8.13c.39-.35-.08-.55-.61-.2L6.35 13.4l-4.79-1.5c-1.04-.32-1.06-1.04.22-1.54L20.5 3.13c.87-.32 1.62.2 1.35 1.54Z" /></svg>
          {config.language === "fa" ? "گفتگو در تلگرام" : "Chat on Telegram"}
        </button>
        <div>Python · FastAPI · PyWebView · React · TypeScript · Vite</div>
      </div>
      {/* Local Storage Info */}
      <div className="glass-card section-card">
        <div className="field-label">{t.settings.storageInfo}</div>
        <div className="path-box">
          <span className="path-text">{dataDir || "%APPDATA%\\AntigravityDevTools"}</span>
        </div>
      </div>
    </div>
  );
}
