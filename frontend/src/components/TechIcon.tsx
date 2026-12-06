import {
  Box,
  Code2,
  Cpu,
  FileText,
  Folder,
  Gamepad2,
  Globe,
  GraduationCap,
  Layers,
  Palette,
  Terminal,
} from "lucide-react";

interface TechIconProps {
  projectType: string;
  size?: number;
}

export function TechIcon({ projectType, size = 17 }: TechIconProps) {
  const t = projectType.toLowerCase();

  if (t.includes("react") || t.includes("next") || t.includes("web") || t.includes("vue")) {
    return <Globe size={size} />;
  }
  if (t.includes("electron")) {
    return <Layers size={size} />;
  }
  if (t.includes("python")) {
    return <Terminal size={size} />;
  }
  if (t.includes("blender") || t.includes("3d")) {
    return <Box size={size} />;
  }
  if (t.includes("university") || t.includes("academic")) {
    return <GraduationCap size={size} />;
  }
  if (t.includes("game")) {
    return <Gamepad2 size={size} />;
  }
  if (t.includes("design") || t.includes("media")) {
    return <Palette size={size} />;
  }
  if (t.includes("rust") || t.includes("go") || t.includes("c++") || t.includes(".net") || t.includes("java")) {
    return <Cpu size={size} />;
  }
  if (t.includes("doc")) {
    return <FileText size={size} />;
  }
  if (t.includes("general")) {
    return <Folder size={size} />;
  }
  return <Code2 size={size} />;
}
