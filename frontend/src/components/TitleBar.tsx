import { useEffect, useState } from "react";
import { System, Window } from "@wailsio/runtime";
import { useApp } from "../state";

// 自绘标题栏（Frameless 窗口）：
//  - 整个标题栏用 --wails-non-client-region: caption 标记为可拖动区域，
//    由 Wails runtime 计算位置并上报原生层处理拖动/双击最大化/resize 边缘命中。
//  - Windows 上最右侧渲染 最小化 / 最大化（还原） / 关闭 三个原生语义按钮，
//    点击动作由原生 caption 按钮直接完成，无需 JS 干预。
//  - macOS 上保留系统 AppKit 边框，红黄绿交通灯按钮由系统绘制在左上角，
//    因此只在左侧预留空间并把标题居中，不再绘制自绘按钮。
export function TitleBar() {
  const { t } = useApp();
  const isMac = System.IsMac();
  const [maximised, setMaximised] = useState(false);

  // 同步窗口最大化状态：进入时查询一次，并监听窗口尺寸变化（还原/最大化都会触发 resize）
  useEffect(() => {
    let alive = true;
    void Window.IsMaximised().then((v) => {
      if (alive) setMaximised(!!v);
    });
    const onResize = () => {
      void Window.IsMaximised().then((v) => {
        if (alive) setMaximised(!!v);
      });
    };
    window.addEventListener("resize", onResize);
    return () => {
      alive = false;
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className={isMac ? "titlebar is-mac" : "titlebar"}>
      {/* macOS：左侧留出系统交通灯按钮的空间 */}
      {isMac && <div className="titlebar-spacer titlebar-traffic" />}
      <div className="titlebar-title">
        <img className="titlebar-logo" src="/icon.svg" alt="" width="18" height="18" />
        <span className="titlebar-title-text">{t("TreeSize Go — 磁盘空间分析")}</span>
      </div>
      {!isMac && (
        <div className="titlebar-controls">
          <button
            className="titlebar-btn titlebar-min"
            data-act="minimize"
            title={t("最小化")}
            aria-label={t("最小化")}
            tabIndex={-1}
            onClick={() => void Window.Minimise()}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1.1" />
            </svg>
          </button>
          <button
            className="titlebar-btn titlebar-max"
            data-act={maximised ? "restore" : "maximize"}
            title={maximised ? t("还原") : t("最大化")}
            aria-label={maximised ? t("还原") : t("最大化")}
            tabIndex={-1}
            onClick={() => void Window.ToggleMaximise()}
          >
            {maximised ? (
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden fill="none">
                <rect x="0.6" y="2.6" width="6.4" height="6.4" stroke="currentColor" strokeWidth="1.1" />
                <path d="M2.6 2.6 V1.4 H8.6 V7.4 H7.4" stroke="currentColor" strokeWidth="1.1" />
              </svg>
            ) : (
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden fill="none">
                <rect x="1" y="1" width="8" height="8" stroke="currentColor" strokeWidth="1.1" />
              </svg>
            )}
          </button>
          <button
            className="titlebar-btn titlebar-close"
            data-act="close"
            title={t("关闭")}
            aria-label={t("关闭")}
            tabIndex={-1}
            onClick={() => void Window.Close()}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path d="M1.5 1.5 L8.5 8.5 M8.5 1.5 L1.5 8.5" stroke="currentColor" strokeWidth="1.1" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}