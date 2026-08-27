import { useEffect, useMemo, useState } from "react";
import { AutoComplete, Button, Input, Select, Tooltip } from "antd";
import { SettingOutlined, ThunderboltOutlined, StopOutlined, SearchOutlined } from "@ant-design/icons";
import { useApp } from "../state";
import { PRESETS } from "../theme";

export function TopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { drives, history, target, setTarget, status, startScan, cancelScan, searchText, setSearchText, lang, setLang, presetKey, setPreset, t } = useApp();
  const [input, setInput] = useState(target);

  useEffect(() => setInput(target), [target]);

  const options = useMemo(() => {
    // 盘符统一格式为 "X:\"（大写）再与历史记录合并去重，避免同一个盘符因
    // 写法不同（C: / c:\ / C:\）在下拉里重复出现
    const norm = (p: string): string => (/^[A-Za-z]:\s*$/.test(p) ? p.trim().toUpperCase() + "\\" : p);
    const seen = new Set<string>();
    const opts: { value: string }[] = [];
    const pushItem = (v: string) => {
      const n = norm(v);
      if (!seen.has(n)) {
        seen.add(n);
        opts.push({ value: n });
      }
    };
    for (const d of drives) pushItem(d);
    for (const h of history) pushItem(h);
    return opts;
  }, [drives, history]);

  const doScan = () => {
    const p = input.trim();
    if (!p) return;
    setTarget(p);
    try {
      const saved = JSON.parse(localStorage.getItem("ts.history") || "[]") as string[];
      if (!saved.includes(p)) {
        const next = [p, ...saved].slice(0, 8);
        localStorage.setItem("ts.history", JSON.stringify(next));
      }
    } catch {
      /* 忽略 */
    }
    void startScan(p);
  };

  const scanning = status === "scanning";

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark"><img src="/icon.svg" alt="TreeSize Go" width="26" height="26" /></span>
        <span className="brand-titles">
          <span className="brand-title">TreeSize Go</span>
          <span className="brand-sub">{t("极速 · 磁盘空间分析")}</span>
        </span>
      </div>

      <div className="topbar-tools">
        {/* 路径输入：弹性宽度，窗口变窄时优先收缩以容纳扫描按钮，避免互相遮挡 */}
        <div className="topbar-holder">
          <AutoComplete
            value={input}
            options={options}
            onChange={(v) => setInput(String(v))}
            onSelect={(v) => setTarget(String(v))}
            placeholder={drives.length ? t("选择盘符，或输入路径…") : t("输入要分析的路径…")}
            size="small"
            style={{ width: "100%" }}
            allowClear
          />
        </div>
        {scanning ? (
          <Button size="small" danger icon={<StopOutlined />} onClick={cancelScan}>
            {t("取消")}
          </Button>
        ) : (
          <Button size="small" type="primary" icon={<ThunderboltOutlined />} onClick={doScan}>
            {t("扫描")}
          </Button>
        )}
      </div>

      <div className="topbar-spacer" />

      <Tooltip title={t("搜索当前目录（支持 * 通配）")}>
        <Input
          className="topbar-search"
          size="small"
          allowClear
          prefix={<SearchOutlined style={{ opacity: 0.5 }} />}
          placeholder={t("过滤当前目录…")}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ width: 140 }}
        />
      </Tooltip>

      {/*<Segmented*/}
      {/*  size="small"*/}
      {/*  value={config.unitBase}*/}
      {/*  options={[*/}
      {/*    { label: "1024", value: "1024", title: t("二进制单位（KiB/MiB/GiB）") },*/}
      {/*    { label: "1000", value: "1000", title: t("十进制单位（KB/MB/GB）") },*/}
      {/*  ]}*/}
      {/*  onChange={(v) => saveConfig({ ...config, unitBase: String(v) })}*/}
      {/*/>*/}

      {/*<Segmented*/}
      {/*  size="small"*/}
      {/*  value={config.theme}*/}
      {/*  options={[*/}
      {/*    { value: "dark", icon: <MoonOutlined />, title: t("暗色") },*/}
      {/*    { value: "light", icon: <SunOutlined />, title: t("亮色") },*/}
      {/*  ]}*/}
      {/*  onChange={(v) => saveConfig({ ...config, theme: String(v) })}*/}
      {/*/>*/}

      {/* 皮肤预设：下拉切换，即时生效 */}
      <Select
        className="topbar-skin"
        size="small"
        variant="filled"
        value={presetKey}
        popupMatchSelectWidth={false}
        style={{ width: 118 }}
        options={PRESETS.map((p) => ({
          value: p.key,
          label: (
            <span className="skin-opt">
              <span className="skin-dot" style={{ background: p.primary }} />
              <span>{t(p.name)}</span>
            </span>
          ),
        }))}
        onChange={(v) => setPreset(v)}
      />

      {/* 语言切换：仅 UI 文案，立即可用 */}
      <Tooltip title={t("切换界面语言")}>
        <Button
          className="toolbar-setting"
          size="small"
          type="text"
          onClick={() => setLang(lang === "zh" ? "en" : "zh")}
        >
          <span className="lang-switch">{lang === "zh" ? "中 / EN" : "EN / 中"}</span>
        </Button>
      </Tooltip>

      <Tooltip title={t("显示 / 排序 / 扫描选项")}>
        <Button className="toolbar-setting" size="small" type="text" icon={<SettingOutlined />} onClick={onOpenSettings} />
      </Tooltip>
    </header>
  );
}