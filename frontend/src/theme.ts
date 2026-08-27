import { theme as antdTheme, type ThemeConfig } from "antd";

// 皮肤系统：5 套配色预设。每套给出 主色(primary)/亮色强调(accent)/顶栏渐变三色。
// 亮色主题围绕 primary 构建，暗色主题用更亮的 accent 做主色保证可读性。
// 皮肤只存 localStorage（ts.preset），不进后端配置快照（同语言切换一样轻量）。

export type ThemePresetKey = "emerald" | "ocean" | "violet" | "sunset" | "rose";

export interface ThemePreset {
  key: ThemePresetKey;
  name: string; // i18n：组件里用 t(name) 显示
  primary: string; // 亮色主色
  accent: string; // 暗色主色 / 渐变末段强调
  gradient: [string, string, string]; // 顶栏渐变三色
}

export const PRESETS: ThemePreset[] = [
  { key: "emerald", name: "翡翠绿", primary: "#00b96b", accent: "#00d68f", gradient: ["#00d68f", "#00b96b", "#00994d"] },
  { key: "ocean", name: "星河蓝", primary: "#0ea5e9", accent: "#38bdf8", gradient: ["#38bdf8", "#0ea5e9", "#0369a1"] },
  { key: "violet", name: "浪漫紫", primary: "#7c3aed", accent: "#a78bfa", gradient: ["#a78bfa", "#7c3aed", "#5b21b6"] },
  { key: "sunset", name: "落日橙", primary: "#ea580c", accent: "#fb923c", gradient: ["#fb923c", "#ea580c", "#c2410c"] },
  { key: "rose", name: "樱粉", primary: "#e11d48", accent: "#fb7185", gradient: ["#fb7185", "#e11d48", "#9f1239"] },
];

export function presetFor(key: string): ThemePreset {
  return PRESETS.find((p) => p.key === key) ?? PRESETS[0];
}

// 把 #rrggbb → rgba(r,g,b,a)，用于同主色系淡色填充
function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

const baseFont =
  "'Segoe UI', 'PingFang SC', 'Microsoft YaHei UI', 'Microsoft YaHei', system-ui, -apple-system, sans-serif";

function lightTheme(preset: ThemePreset): ThemeConfig {
  const p = preset.primary;
  return {
    algorithm: antdTheme.compactAlgorithm,
    token: {
      colorPrimary: p,
      colorInfo: p,
      colorLink: p,
      colorSuccess: p,
      colorWarning: "#ffc53d",
      colorError: "#ff4d4f",
      colorBgLayout: "#f2f7f4",
      colorBgContainer: "#ffffff",
      colorBgElevated: "#ffffff",
      colorBgSpotlight: "#22342c",
      colorBorder: "#e0e9e4",
      colorBorderSecondary: "#ebf2ee",
      colorText: "#1d2b24",
      colorTextSecondary: "#57705f",
      colorTextTertiary: "#8ca096",
      colorTextQuaternary: "#b3c4ba",
      colorFillSecondary: rgba(p, 0.08),
      colorFillTertiary: rgba(p, 0.05),
      colorSplit: "#ebf2ee",
      borderRadius: 10,
      borderRadiusLG: 14,
      fontSize: 13,
      boxShadow: "0 1px 3px rgba(16,24,40,0.05)",
      boxShadowSecondary: "0 8px 24px 0 rgba(0,110,63,0.12)",
      fontFamily: baseFont,
    },
    components: {
      Table: {
        headerBg: "#f3faf6",
        headerColor: "#4d6f5e",
        borderColor: "#ebf2ee",
        rowHoverBg: "#f2faf6",
        cellPaddingBlockSM: 7,
        cellPaddingBlock: 9,
        cellPaddingInlineSM: 10,
        cellPaddingInline: 12,
      },
      Segmented: {
        itemSelectedBg: "#ffffff",
        trackBg: "#e9f3ee",
        itemSelectedColor: p,
        boxShadowTertiary: "0 1px 3px rgba(0,185,107,0.18)",
      },
      Tabs: {
        itemSelectedColor: p,
        itemActiveColor: p,
        inkBarColor: p,
      },
      Tooltip: {
        fontSize: 12,
      },
      Button: {
        fontWeight: 500,
        primaryShadow: `0 2px 6px ${rgba(p, 0.3)}`,
      },
      Tag: {
        fontSizeSM: 11,
      },
      Slider: {
        trackBg: p,
        trackHoverBg: preset.accent,
        handleColor: p,
        handleActiveColor: preset.accent,
      },
      Switch: {
        colorPrimary: p,
        colorPrimaryHover: preset.accent,
      },
    },
  };
}

function darkTheme(preset: ThemePreset): ThemeConfig {
  const p = preset.accent;
  return {
    algorithm: [antdTheme.darkAlgorithm, antdTheme.compactAlgorithm],
    token: {
      colorPrimary: p,
      colorInfo: p,
      colorLink: p,
      colorSuccess: p,
      colorWarning: "#ffc53d",
      colorError: "#ff4d4f",
      colorBgLayout: "#0d1410",
      colorBgContainer: "#0f1a14",
      colorBgElevated: "#15241c",
      colorBgSpotlight: "#1c3428",
      colorBorder: "#1f362b",
      colorBorderSecondary: "#192b22",
      colorText: "#e3f2ea",
      colorTextSecondary: "#9fbdb0",
      colorTextTertiary: "#65867a",
      colorTextQuaternary: "#47685c",
      colorFillSecondary: rgba(p, 0.1),
      colorFillTertiary: rgba(p, 0.06),
      borderRadius: 10,
      borderRadiusLG: 14,
      fontSize: 13,
      fontFamily: baseFont,
    },
    components: {
      Table: {
        headerBg: "#0c1511",
        headerColor: "#9fbdb0",
        borderColor: "#192b22",
        rowHoverBg: "#12231b",
        cellPaddingBlockSM: 7,
        cellPaddingBlock: 9,
        cellPaddingInlineSM: 10,
        cellPaddingInline: 12,
      },
      Tooltip: { colorBgSpotlight: "#1c3428" },
    },
  };
}

export function themeFor(mode: "dark" | "light", preset: ThemePreset): ThemeConfig {
  return mode === "dark" ? darkTheme(preset) : lightTheme(preset);
}

export function resolveTheme(configTheme: string): "dark" | "light" {
  if (configTheme === "light") return "light";
  if (configTheme === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "dark";
}