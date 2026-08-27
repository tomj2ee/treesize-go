import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { ConfigProvider, App as AntApp } from "antd";
import zhCN from "antd/es/locale/zh_CN";
import enUS from "antd/es/locale/en_US";
import { presetFor, themeFor, resolveTheme } from "./theme";
import { AppStateProvider, useApp } from "./state";
import App from "./App";
import "./app.css";

// 全局未捕获错误 -> 界面弹红字提示，并阻止崩溃时整个界面静默僵死
// （此前"点了没反应"类问题难以定位，亏在没有把 JS 报错暴露出来）
function GlobalErrorCatcher() {
  const { message } = AntApp.useApp();
  useEffect(() => {
    const show = (text: string) => message.error(text, 8);
    const onErr = (ev: ErrorEvent) => {
      show((ev.message || "Uncaught Error") + (ev.filename ? ` @ ${ev.filename.split("/").pop()}` : ""));
    };
    const onRej = (ev: PromiseRejectionEvent) => {
      const r = ev.reason as { message?: string } | undefined;
      show(r?.message ?? String(ev.reason));
    };
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onRej);
    return () => {
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onRej);
    };
  }, [message]);
  return null;
}

function ThemedApp() {
  const { config, lang, presetKey } = useApp();
  const mode = resolveTheme(config.theme);
  // antd 内置文案（空态占位、分页等）跟随界面语言
  const antdLocale = lang === "en" ? enUS : zhCN;
  return (
    <ConfigProvider locale={antdLocale} theme={themeFor(mode, presetFor(presetKey))}>
      <AntApp>
        <GlobalErrorCatcher />
        <App />
      </AntApp>
    </ConfigProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AppStateProvider>
      <ThemedApp />
    </AppStateProvider>
  </React.StrictMode>
);