import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Segmented } from "antd";
import { AppstoreOutlined, BarChartOutlined, TableOutlined, RocketOutlined, SafetyCertificateFilled } from "@ant-design/icons";
import { Events } from "@wailsio/runtime";
import { AppStateProvider, useApp } from "./state";
import type { ScanProgress, ViewKey } from "./types";
import { TitleBar } from "./components/TitleBar";
import { TopBar } from "./components/TopBar";
import { TreeTable } from "./components/TreeTable";
import { StatCards } from "./components/StatCards";
import { SidePanel } from "./components/SidePanel";
import { GlobalView } from "./components/GlobalView";
import { TopFilesPane } from "./components/TopFilesPane";
import { SettingsDrawer } from "./components/SettingsDrawer";
import { DeleteProgressHost } from "./components/DeleteProgress";
import { formatBytes, formatCountFull } from "./fmt";

function Main() {
  const { view, setView, status, drives, ft, t, preset } = useApp();
  const [settingsOpen, setSettingsOpen] = useState(false);

  // 皮肤 CSS 变量：顶栏渐变 / 主色 / 强调色，供 app.css 中不能走 antd token 的部分使用
  const skinVars = {
    "--ts-grad": `linear-gradient(100deg, ${preset.gradient[0]} 0%, ${preset.gradient[1]} 45%, ${preset.gradient[2]} 100%)`,
    "--ts-primary": preset.primary,
    "--ts-accent": preset.accent,
  } as CSSProperties;

  return (
    <div className="app" style={skinVars}>
      <TitleBar />
      <TopBar onOpenSettings={() => setSettingsOpen(true)} />
      <ScanProgressBar />
      <div className="app-body">
        <main className="app-main">
          {status === "idle" && (
            <div className="hero">
              <div className="hero-info">
                <h1>{t("快速揪出磁盘空间大户")}</h1>
                <p>{t("选择盘符或输入路径开始扫描 —— 大小、磁盘占用、占比、类型与最大文件，一处尽览。")}</p>
                <div className="hero-tip">
                  <RocketOutlined /> {t("在顶栏输入路径后点“扫描”，或直接选择盘符开始。")}
                  {drives.length === 0 && <span> {ft("也可直接输入路径（如 {p}）。", { p: "/home/user" })}</span>}
                </div>
              </div>
              <div className="hero-badge">
                <SafetyCertificateFilled />
              </div>
            </div>
          )}

          <div className="app-main-head">
            <Segmented<ViewKey>
              className="view-switch"
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { value: "tree", label: <span className="view-label"><TableOutlined /> {t("树形表格")}</span> },
                { value: "topfiles", label: <span className="view-label"><AppstoreOutlined /> {t("最大文件")}</span> },
                { value: "global", label: <span className="view-label"><BarChartOutlined /> {t("全局图表")}</span> },
              ]}
            />
          </div>

          {view === "global" ? (
            <GlobalView />
          ) : view === "topfiles" ? (
            <div className="topfiles-main">
              <TopFilesPane />
            </div>
          ) : (
            <>
              {status !== "idle" && <StatCards />}
              <TreeTable />
            </>
          )}
        </main>
        <SidePanel />
      </div>
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <DeleteProgressHost />
    </div>
  );
}

function ScanProgressBar() {
  const { status, config, ft, t, scanDone } = useApp();
  // progress 事件 120ms 一推：独立订阅避免每帧全 app 重渲染，卡住实时表格
  const [prog, setProg] = useState<ScanProgress | null>(null);
  useEffect(() => Events.On("scan-progress", (e: { data: ScanProgress }) => setProg(e.data)), []);
  useEffect(() => {
    if (status !== "scanning") setProg(null);
  }, [status]);
  // 扫描被取消/出错：把后端错误转成当前界面的语言显示
  if (status === "cancelled" && scanDone?.error) {
    return (
      <div className="scan-progress scan-progress--error">
        <div className="scan-progress-meta">
          <span>{t(scanDone.error)}</span>
        </div>
      </div>
    );
  }
  if (status !== "scanning" || !prog) return null;
  return (
    <div className="scan-progress">
      <div className="scan-progress-meta">
        <span>
          {ft("已统计 {n} 项 · 累积 {size}", { n: formatCountFull(prog.scannedFiles), size: formatBytes(prog.sizeSoFar, config.unitBase, config.decimals) })}
        </span>
        <span className="scan-progress-path dim">{prog.currentPath}</span>
      </div>
      {/* 磁盘扫描无固定总量，进度条用不确定动画表达“扫描中” */}
      <div className="scan-track">
        <div className="scan-track-bar" />
      </div>
    </div>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <Main />
    </AppStateProvider>
  );
}

export default App;