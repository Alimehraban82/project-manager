import { useEffect, useState } from "react";
import type { LanguageCode } from "../types";

export const FORMAT_GROUPS: { name: string; fa: string; tokens: string[] }[] = [
  { name: "Documents", fa: "اسناد", tokens: [".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".pdf", ".odt", ".ods"] },
  { name: "Programming & web", fa: "برنامه‌نویسی و وب", tokens: [".py", ".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".java", ".cs", ".sln", ".csproj", ".c", ".cpp", ".h", ".rs", ".go", ".php", "package.json", "requirements.txt", "pyproject.toml", "pom.xml", "cargo.toml", "go.mod"] },
  { name: "3D, design & media", fa: "سه‌بعدی، طراحی و رسانه", tokens: [".blend", ".max", ".fbx", ".obj", ".ma", ".mb", ".c4d", ".3ds", ".psd", ".ai", ".fig", ".aep", ".prproj", ".uproject", "project.godot"] },
  { name: "AI & data", fa: "هوش مصنوعی و داده", tokens: [".ipynb", ".onnx", ".safetensors", ".gguf", ".pt", ".pth", ".h5", ".keras", ".tflite"] },
];
export const DEFAULT_FORMATS = FORMAT_GROUPS.flatMap(group => group.tokens);

export function FormatSelector({ language, value, onChange }: {language: LanguageCode; value: string[]; onChange: (v: string[]) => void}) {
  const [input, setInput] = useState("");
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const known = new Set(DEFAULT_FORMATS);
  const custom = draft.filter(v => !known.has(v));
  const toggle = (token: string) => setDraft(draft.includes(token) ? draft.filter(x => x !== token) : [...draft, token]);
  const add = () => {
    const tokens = input.split(/[,\s]+/).map(v => v.trim().toLowerCase()).filter(Boolean).map(v => v.includes(".") ? v : `.${v}`);
    if (tokens.some(v => !/^(\.[a-z0-9_+-]+|[a-z0-9_+-]+\.[a-z0-9_+.-]+)$/.test(v))) return;
    setDraft([...new Set([...draft, ...tokens])]); setInput("");
  };
  return <div className="format-selector">
    <strong>{language === "fa" ? "فرمت‌های شناسایی پروژه" : "Project detection formats"}</strong>
    <p>{language === "fa" ? "پس از تغییر، ذخیره فرمت‌ها را بزنید. پوشه‌ای که مستقیماً یکی از فایل‌های انتخاب‌شده را داشته باشد شناسایی می‌شود. نام‌هایی مثل package.json دقیقاً مطابقت داده می‌شوند." : "Save changes before scanning. A folder is detected when it directly contains a selected file type. Names like package.json match exactly."}</p>
    {FORMAT_GROUPS.map(group => <fieldset key={group.name}><legend>{language === "fa" ? group.fa : group.name}</legend>
      <div className="format-options">{group.tokens.map(token => <label key={token}><input type="checkbox" checked={draft.includes(token)} onChange={() => toggle(token)} /> <span dir="ltr">{token}</span></label>)}</div>
    </fieldset>)}
    {custom.length > 0 && <div className="format-options">{custom.map(token => <label key={token}><input type="checkbox" checked onChange={() => toggle(token)} /> <span dir="ltr">{token}</span></label>)}</div>}
    <div className="format-add"><input className="input-field" dir="ltr" value={input} onChange={e => setInput(e.target.value)} placeholder=".xyz, custom.json" aria-label={language === "fa" ? "پسوند دلخواه" : "Custom extensions"}/><button type="button" className="btn" onClick={add}>{language === "fa" ? "افزودن" : "Add"}</button></div>
    <button type="button" className="btn btn-primary" style={{marginTop: 8}} onClick={() => onChange(draft)}>{language === "fa" ? "ذخیره فرمت‌ها" : "Save formats"}</button>
  </div>;
}
