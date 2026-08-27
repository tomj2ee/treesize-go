// 字节与计数的显示格式化（单位进制 / 小数位均可配置）

const UNITS_1024 = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"];
const UNITS_1000 = ["B", "KB", "MB", "GB", "TB", "PB"];

export function formatBytes(n: number, base: string = "1024", decimals: number = 1): string {
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  const kb = base === "1000" ? 1000 : 1024;
  const units = base === "1000" ? UNITS_1000 : UNITS_1024;
  const i = Math.min(Math.floor(Math.log(n) / Math.log(kb)), units.length - 1);
  if (i === 0) return `${n} B`;
  const val = n / Math.pow(kb, i);
  // 值越大小数位越少，保证可读性
  const dec = val >= 100 ? Math.max(0, decimals - 1) : decimals;
  return `${val.toFixed(dec)} ${units[i]}`;
}

export function formatCount(n: number): string {
  if (!Number.isFinite(n)) return "-";
  if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return String(n);
}

// 完整数字（千分位），不用 K/M 缩写：用于扫描进度等需要精确文件数的场景
export function formatCountFull(n: number): string {
  if (!Number.isFinite(n)) return "-";
  return Math.round(n).toLocaleString("en-US");
}

export function formatPct(pct: number, decimals = 1): string {
  if (!Number.isFinite(pct) || pct <= 0) return "0%";
  if (pct < 0.01) return "<0.1%";
  return pct.toFixed(decimals) + "%";
}

// 语义色：值越大条越暖（警告），用于空间占用分级
// 常规档跟随皮肤主色，警报档依次黄 / 琥珀 / 红。
export function heatColor(pct: number): string {
  if (pct >= 0.5) return "#ff4d4f"; // 红：大户
  if (pct >= 0.25) return "#ff7d00"; // 琥珀
  if (pct >= 0.1) return "#ffc53d"; // 黄
  return "var(--ts-primary, #00b96b)"; // 常规：皮肤主色
}

export const ACCENT = "var(--ts-primary, #00b96b)";
export const HEAT_RED = "#ff4d4f";
export const HEAT_AMBER = "#ff7d00";