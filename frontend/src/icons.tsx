import React from "react";
import {
  AudioOutlined,
  CodeOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  FileZipOutlined,
  FolderFilled,
  FolderOpenFilled,
  PlayCircleOutlined,
  QuestionCircleOutlined,
  AppstoreOutlined,
  FontSizeOutlined,
} from "@ant-design/icons";

// 扩展名 → 使用统一的分类图标 + 分类色。
type IconSpec = { Icon: React.FC<{ style?: React.CSSProperties }>; color: string };

const GROUP_ICONS: Record<string, IconSpec> = {
  image: { Icon: FileImageOutlined, color: "#16a34a" }, // 绿
  video: { Icon: PlayCircleOutlined, color: "#ec4899" }, // 粉
  audio: { Icon: AudioOutlined, color: "#a855f7" }, // 紫
  archive: { Icon: FileZipOutlined, color: "#d97706" }, // 黄
  doc: { Icon: FileTextOutlined, color: "#3b82f6" }, // 蓝
  excel: { Icon: FileExcelOutlined, color: "#10b981" },
  pdf: { Icon: FilePdfOutlined, color: "#ef4444" },
  code: { Icon: CodeOutlined, color: "#0891b2" },
  exec: { Icon: AppstoreOutlined, color: "#fb7185" },
  font: { Icon: FontSizeOutlined, color: "#22d3ee" },
  other: { Icon: QuestionCircleOutlined, color: "#64748b" },
};

const EXT_VIDEO = ["mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "m4v", "ts", "m2ts", "3gp"];
const EXT_AUDIO = ["mp3", "wav", "flac", "aac", "ogg", "opus", "wma", "m4a", "ape", "mid", "midi"];
const EXT_ARCHIVE = ["zip", "rar", "7z", "tar", "gz", "bz2", "xz", "iso", "cab", "zipx", "zst", "tgz"];
const EXT_IMAGE = ["jpg", "jpeg", "png", "gif", "bmp", "webp", "svg", "ico", "tif", "tiff", "raw", "heic", "avif"];
const EXT_DOC = ["txt", "log", "doc", "docx", "odt", "rtf", "wpd", "pages", "md", "markdown"];
const EXT_EXCEL = ["xls", "xlsx", "csv", "ods", "tsv", "numbers"];
const EXT_PDF = ["pdf", "epub", "mobi", "azw3"];
const EXT_CODE = ["go", "rs", "c", "cpp", "h", "java", "kt", "swift", "py", "js", "ts", "tsx", "jsx", "json", "yaml", "yml", "toml", "xml", "html", "css", "scss", "sh", "bat", "ps1", "sql", "proto", "vue", "rb", "php", "lua"];
const EXT_EXEC = ["exe", "dll", "msi", "bat", "cmd", "app", "deb", "rpm", "apk", "appx"];
const EXT_FONT = ["ttf", "otf", "woff", "woff2", "eot"];

export function groupOf(ext: string): keyof typeof GROUP_ICONS {
  const e = (ext || "").toLowerCase().replace(/^\./, "");
  if (EXT_IMAGE.includes(e)) return "image";
  if (EXT_VIDEO.includes(e)) return "video";
  if (EXT_AUDIO.includes(e)) return "audio";
  if (EXT_ARCHIVE.includes(e)) return "archive";
  if (EXT_DOC.includes(e)) return "doc";
  if (EXT_EXCEL.includes(e)) return "excel";
  if (EXT_PDF.includes(e)) return "pdf";
  if (EXT_CODE.includes(e)) return "code";
  if (EXT_EXEC.includes(e)) return "exec";
  if (EXT_FONT.includes(e)) return "font";
  return "other";
}

export function fileIconFor(ext: string, size = 15): React.ReactElement {
  const spec = GROUP_ICONS[groupOf(ext)];
  const Icon = spec.Icon;
  return <Icon style={{ fontSize: size, color: spec.color }} />;
}

export function dirIcon(expanded: boolean, skipped: boolean, size = 15): React.ReactElement {
  if (skipped) {
    return <FolderFilled style={{ fontSize: size, color: "#94a3b8" }} />;
  }
  return expanded ? (
    <FolderOpenFilled style={{ fontSize: size, color: "#00b96b" }} />
  ) : (
    <FolderFilled style={{ fontSize: size, color: "#55c99a" }} />
  );
}

export function iconFor(node: { isDir: boolean; ext: string; skipped?: boolean }, expanded = false): React.ReactElement {
  return node.isDir ? dirIcon(expanded, !!node.skipped) : fileIconFor(node.ext);
}