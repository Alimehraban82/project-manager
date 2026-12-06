import type { LanguageCode } from "./types";

export const TRANSLATIONS = {
  en: {
    appName: "Antigravity Dev Tools",
    appSubtitle: "Project Manager",
    headerTitle: "Centralized Project Management",
    offlineBadge: "100% Local & Offline",
    nav: {
      dashboard: "Dashboard",
      scan: "System Scan",
      destination: "Destination Folder",
      backups: "Manage Backups",
      settings: "Settings",
    },
    controls: {
      language: "Language",
      theme: "Theme",
      dark: "True Black",
      light: "Light",
    },
    summary: {
      totalProjects: "Total Projects",
      inProgress: "In Progress",
      completed: "Ready / Completed",
      clickToFilter: "Click to filter",
    },
    filters: {
      searchPlaceholder: "Search projects, paths, or tech...",
      all: "All",
      personal: "Personal",
      university: "University",
      other: "Other",
      compactView: "Compact List",
      detailedView: "Detailed View",
      addFolder: "Add Folder",
    },
    status: {
      in_progress: "In Progress",
      completed: "Ready / Completed",
      toggleHint: "Click to switch status",
    },
    sync: {
      up_to_date: "Up to Date",
      changes_detected: "Changes Detected",
      not_copied: "Not Copied Yet",
      original_missing: "Original Missing",
      copied_missing: "Copy Missing",
      checkForChanges: "Check for Changes",
      syncUpdates: "Sync Updates",
      copyToWorkspace: "Copy to Workspace",
      filesDiffer: "modified/added files",
    },
    inspector: {
      title: "Quick Actions",
      emptyTitle: "Select a Project",
      emptySubtitle:
        "Choose any project from the list to inspect paths, check for changes, create a ZIP backup, or open it in your tools.",
      projectTitle: "Project Title",
      cleanFolder: "Clean Folder Name",
      category: "Category",
      originalPath: "Original Path",
      copiedPath: "Copied Path",
      notCopiedHint: "Not copied to destination workspace yet",
      copyPath: "Copy path",
      copiedToast: "Copied to clipboard",
      zipBackup: "ZIP Backup",
      backingUp: "Creating ZIP...",
      openIn: "Open in",
      vscode: "VS Code",
      explorer: "File Explorer",
      terminal: "Terminal",
      quickNotes: "Quick Notes",
      notesPlaceholder: "Track remaining tasks, bugs, or AI prompt progress...",
      saveNotes: "Save Notes",
      notesSaved: "Notes saved",
      removeProject: "Remove from Tracker",
      removeConfirmHint: "Only removes from tracker — files on disk remain untouched.",
      filesCount: "files",
      sizeLabel: "Size",
    },
    scan: {
      title: "System Scanner & Local Detection",
      subtitle:
        "Select drives or folders to scan locally. Zero cloud calls — uses offline filesystem rules.",
      drivesHeading: "Available Drives",
      customFolderBtn: "Pick Custom Folder",
      scanNowBtn: "Scan Selected Paths",
      scanning: "Scanning local directories...",
      selectedTargets: "Selected Scan Targets",
      noTargets: "Pick one or more drives or folders above to start scanning.",
      scanDepth: "Max Depth",
      resultsHeading: "Detected Projects",
      importSelected: "Add Selected to Manager",
      importAndCopy: "Add & Safe-Copy to Destination",
      selectAllNew: "Select All New",
      alreadyTracked: "Tracked",
      emptyResults: "Run a scan to discover Web, Python, Blender 3D, Academic, and other local projects.",
      freeOf: "free of",
    },
    destination: {
      title: "Destination Workspace & Safe Copy",
      subtitle:
        "Original projects are never moved or deleted. Confirmed projects are safely copied into clean Category subfolders.",
      currentPath: "Active Destination Workspace",
      notConfigured: "No destination workspace selected yet.",
      chooseFolder: "Choose / Create Folder",
      openFolder: "Open Workspace",
      copyAllPending: "Safe-Copy All Pending",
      pendingHeading: "Projects Not Yet Copied",
      organizedHeading: "Organized Workspace Copies",
      copyOne: "Safe Copy",
      checkAllChanges: "Check All for Changes",
      structurePreview: "Folder Structure Preview",
      noPending: "All tracked projects have already been copied to your destination workspace.",
    },
    backups: {
      title: "Manage In-Folder ZIP Backups",
      subtitle:
        "Timestamped archives stored directly inside each project's own folder (or Backups/ subfolder).",
      createForProject: "Create Backup",
      openLocation: "Open Folder",
      deleteRecord: "Remove Record",
      deleteFile: "Delete ZIP",
      excludedHeavy: "Heavy folders excluded",
      includedAll: "Full archive",
      missingOnDisk: "File missing on disk",
      empty: "No ZIP backups created yet. Select any project and click ZIP Backup.",
    },
    settings: {
      title: "Application Settings",
      subtitle: "All preferences and project metadata are stored locally on your machine.",
      appearance: "Appearance & Language",
      themeDesc: "Switch between True Black Dark Mode and crisp Alabaster Light Mode.",
      langDesc: "Switch interface language and RTL/LTR layout direction.",
      backupRules: "ZIP Backup Rules",
      excludeHeavyLabel: "Exclude heavy/regenerable folders from ZIP backups",
      excludeHeavyDesc:
        "Skips node_modules, .venv, venv, __pycache__, .git, dist, build, and cache folders.",
      useSubfolderLabel: "Store backups inside a Backups/ subfolder per project",
      useSubfolderDesc:
        "When disabled, timestamped ZIP archives are saved directly in the project's root folder.",
      excludedListLabel: "Excluded Folder Names (comma-separated)",
      scannerSettings: "Scanner Defaults",
      maxDepthLabel: "Default Scan Depth",
      categoriesLabel: "Project Categories (comma-separated)",
      storageInfo: "Local Storage Paths",
      saveSettings: "Save Preferences",
      savedToast: "Settings saved locally",
    },
    common: {
      free: "Free",
      loading: "Loading...",
      error: "Error",
      success: "Done",
    },
  },
  fa: {
    appName: "Antigravity Dev Tools",
    appSubtitle: "مدیریت متمرکز پروژه‌ها",
    headerTitle: "مدیریت متمرکز پروژه‌ها",
    offlineBadge: "۱۰۰٪ محلی و آفلاین",
    nav: {
      dashboard: "داشبورد",
      scan: "اسکن سیستم",
      destination: "پوشه مقصد",
      backups: "مدیریت بکاپ‌ها",
      settings: "تنظیمات",
    },
    controls: {
      language: "زبان",
      theme: "تم ظاهری",
      dark: "مشکی مطلق",
      light: "روشن",
    },
    summary: {
      totalProjects: "کل پروژه‌ها",
      inProgress: "نیمه‌تمام",
      completed: "آماده / تمام‌شده",
      clickToFilter: "برای فیلتر کلیک کنید",
    },
    filters: {
      searchPlaceholder: "جستجو در نام پروژه، مسیر یا تکنولوژی...",
      all: "همه",
      personal: "شخصی",
      university: "دانشگاهی",
      other: "سایر",
      compactView: "نمای فشرده",
      detailedView: "نمای کامل",
      addFolder: "افزودن پوشه",
    },
    status: {
      in_progress: "نیمه‌تمام",
      completed: "آماده / تمام‌شده",
      toggleHint: "برای تغییر وضعیت کلیک کنید",
    },
    sync: {
      up_to_date: "به‌روز است",
      changes_detected: "تغییرات شناسایی شد",
      not_copied: "هنوز کپی نشده",
      original_missing: "مسیر اصلی یافت نشد",
      copied_missing: "کپی یافت نشد",
      checkForChanges: "بررسی تغییرات",
      syncUpdates: "همگام‌سازی تغییرات",
      copyToWorkspace: "کپی به فضای کار",
      filesDiffer: "فایل تغییر یافته/جدید",
    },
    inspector: {
      title: "اقدامات سریع",
      emptyTitle: "یک پروژه انتخاب کنید",
      emptySubtitle:
        "برای مشاهده مسیرها، بررسی تغییرات، ساخت بکاپ ZIP یا باز کردن در ابزارها، یکی از پروژه‌ها را از لیست انتخاب کنید.",
      projectTitle: "عنوان پروژه",
      cleanFolder: "نام پوشه تمیز",
      category: "دسته‌بندی",
      originalPath: "مسیر اصلی (Original)",
      copiedPath: "مسیر کپی‌شده (Destination)",
      notCopiedHint: "هنوز به پوشه مقصد کپی نشده است",
      copyPath: "کپی مسیر",
      copiedToast: "در حافظه کپی شد",
      zipBackup: "بکاپ ZIP",
      backingUp: "در حال ساخت بکاپ...",
      openIn: "باز کردن در",
      vscode: "VS Code",
      explorer: "فایل اکسپلورر",
      terminal: "ترمینال",
      quickNotes: "یادداشت سریع",
      notesPlaceholder: "کارهای باقی‌مانده، باگ‌ها یا وضعیت پرامپت‌ها را بنویسید...",
      saveNotes: "ذخیره یادداشت",
      notesSaved: "یادداشت ذخیره شد",
      removeProject: "حذف از لیست",
      removeConfirmHint: "فقط از لیست برنامه حذف می‌شود؛ فایل‌های روی دیسک دست‌نخورده می‌مانند.",
      filesCount: "فایل",
      sizeLabel: "حجم",
    },
    scan: {
      title: "اسکن سیستم و تشخیص خودکار پروژه",
      subtitle:
        "درایوها یا پوشه‌های دلخواه را برای اسکن آفلاین انتخاب کنید. تشخیص نوع پروژه بدون هیچ سرویس ابری انجام می‌شود.",
      drivesHeading: "درایوهای موجود",
      customFolderBtn: "انتخاب پوشه دلخواه",
      scanNowBtn: "شروع اسکن مسیرها",
      scanning: "در حال اسکن پوشه‌های محلی...",
      selectedTargets: "مسیرهای انتخاب‌شده برای اسکن",
      noTargets: "برای شروع اسکن، یک یا چند درایو یا پوشه را انتخاب کنید.",
      scanDepth: "حداکثر عمق اسکن",
      resultsHeading: "پروژه‌های شناسایی‌شده",
      importSelected: "افزودن انتخاب‌شده‌ها",
      importAndCopy: "افزودن و کپی امن به مقصد",
      selectAllNew: "انتخاب موارد جدید",
      alreadyTracked: "ثبت‌شده",
      emptyResults: "اسکن را اجرا کنید تا پروژه‌های وب، پایتون، بلندر، دانشگاهی و سایر پروژه‌ها پیدا شوند.",
      freeOf: "آزاد از",
    },
    destination: {
      title: "پوشه مقصد و کپی امن (غیرتخریبی)",
      subtitle:
        "فایل‌های اصلی هرگز جابجا یا حذف نمی‌شوند. پروژه‌ها با نام تمیز و بر اساس دسته‌بندی در پوشه مقصد کپی می‌شوند.",
      currentPath: "مسیر پوشه مقصد فعال",
      notConfigured: "هنوز پوشه مقصدی انتخاب نشده است.",
      chooseFolder: "انتخاب / ساخت پوشه مقصد",
      openFolder: "باز کردن پوشه",
      copyAllPending: "کپی امن همه موارد باقی‌مانده",
      pendingHeading: "پروژه‌های کپی‌نشده",
      organizedHeading: "پروژه‌های سازمان‌دهی‌شده در مقصد",
      copyOne: "کپی امن",
      checkAllChanges: "بررسی تغییرات همه",
      structurePreview: "پیش‌نمایش ساختار پوشه‌ها",
      noPending: "تمام پروژه‌های ثبت‌شده به پوشه مقصد کپی شده‌اند.",
    },
    backups: {
      title: "مدیریت بکاپ‌های ZIP درون‌پوشه‌ای",
      subtitle:
        "آرشیوهای تاریخ‌دار که مستقیماً داخل پوشه خود پروژه (یا زیرپوشه Backups) ذخیره می‌شوند.",
      createForProject: "ساخت بکاپ",
      openLocation: "باز کردن پوشه",
      deleteRecord: "حذف رکورد",
      deleteFile: "حذف فایل ZIP",
      excludedHeavy: "پوشه‌های حجیم حذف شدند",
      includedAll: "بکاپ کامل",
      missingOnDisk: "فایل روی دیسک یافت نشد",
      empty: "هنوز بکاپی ساخته نشده است. از بخش اقدامات سریع روی «بکاپ ZIP» کلیک کنید.",
    },
    settings: {
      title: "تنظیمات برنامه",
      subtitle: "تمام تنظیمات و اطلاعات پروژه‌ها به صورت محلی روی سیستم شما ذخیره می‌شوند.",
      appearance: "ظاهر و زبان",
      themeDesc: "جابجایی بین تم مشکی مطلق (Dark) و تم روشن (Light).",
      langDesc: "تغییر زبان رابط کاربری و جهت چیدمان راست‌به‌چپ / چپ‌به‌راست.",
      backupRules: "تنظیمات بکاپ ZIP",
      excludeHeavyLabel: "حذف خودکار پوشه‌های حجیم و قابل بازسازی از بکاپ ZIP",
      excludeHeavyDesc:
        "پوشه‌هایی مانند node_modules، .venv، __pycache__، .git، dist و build در فایل ZIP قرار نمی‌گیرند.",
      useSubfolderLabel: "ذخیره بکاپ‌ها در زیرپوشه Backups/ داخل هر پروژه",
      useSubfolderDesc:
        "در صورت غیرفعال کردن، فایل ZIP مستقیماً در ریشه همان پروژه ذخیره می‌شود.",
      excludedListLabel: "نام پوشه‌های مستثنی‌شده (جدا شده با کاما)",
      scannerSettings: "تنظیمات اسکنر",
      maxDepthLabel: "عمق پیش‌فرض اسکن",
      categoriesLabel: "دسته‌بندی‌های پروژه (جدا شده با کاما)",
      storageInfo: "مسیرهای ذخیره‌سازی محلی",
      saveSettings: "ذخیره تنظیمات",
      savedToast: "تنظیمات با موفقیت ذخیره شد",
    },
    common: {
      free: "آزاد",
      loading: "در حال بارگذاری...",
      error: "خطا",
      success: "انجام شد",
    },
  },
} as const;

export function getCopy(lang: LanguageCode) {
  return TRANSLATIONS[lang];
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatDateTime(iso: string, lang: LanguageCode): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  try {
    return dt.toLocaleString(lang === "fa" ? "fa-IR" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dt.toISOString().slice(0, 16).replace("T", " ");
  }
}

export function translateCategory(cat: string, lang: LanguageCode): string {
  const t = TRANSLATIONS[lang].filters;
  const key = cat.trim().toLowerCase();
  if (key === "personal") return t.personal;
  if (key === "university") return t.university;
  if (key === "other") return t.other;
  return cat;
}
