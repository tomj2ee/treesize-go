import { useEffect, useMemo } from "react";
import { Empty, Skeleton, Tooltip } from "antd";
import { useApp } from "../state";
import type { ExtStat } from "../types";
import { fileIconFor } from "../icons";
import { formatBytes, formatCount, formatPct } from "../fmt";
import { MicroBar } from "../bars";

// 侧栏 · 扩展示
export function TypeStats() {
  const { dirExtStats, reloadSide, selected, status, config, t, ft } = useApp();

  useEffect(() => {
    if (status === "done" || status === "scanning") reloadSide();
  }, [selected?.key, status, reloadSide]);

  const max = useMemo(() => (dirExtStats.length ? dirExtStats[0].size : 0), [dirExtStats]);
  const shown = useMemo(() => dirExtStats.slice(0, 40), [dirExtStats]);

  const title = selected && selected.isDir ? selected.name : selected?.name || t("全部分析");
  const noExt = t("(无扩展名)");

  return (
    <div className="type-stats">
      <div className="panel-title">
        <span className="b">{title}</span>
        <span className="dim">{t("类型占用")}</span>
      </div>
      {dirExtStats.length === 0 ? (
        status === "scanning" ? (
          <Skeleton active paragraph={{ rows: 6 }} title={false} />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("暂无数据")} style={{ marginTop: 32 }} />
        )
      ) : (
        <>
          <div className="ext-row ext-head">
            <span>{t("类型")}</span>
            <span>{t("文件数")}</span>
            <span>{t("合计")}</span>
          </div>
          {shown.map((s: ExtStat) => (
            <Tooltip
              key={s.ext || noExt}
              title={`${s.ext || noExt} · ${formatBytes(s.size, config.unitBase, config.decimals)} · ${ft("{n} 个文件", { n: formatCount(s.count) })}`}
            >
              <div className="ext-row" style={{ cursor: "default" }}>
                <span className="ext-label">
                  <span className="ext-ico">{fileIconFor(s.ext)}</span>
                  <span className="ext-name">{s.ext || t("(其他)")}</span>
                </span>
                <span className="ext-count num-dim">{formatCount(s.count)}</span>
                <span className="ext-usage">
                  <span className="ext-size num">{formatBytes(s.size, config.unitBase, config.decimals)}</span>
                  <MicroBar pct={max ? s.size / max : 0} label={ft("占最大类型 {pct}", { pct: formatPct(max ? (s.size / max) * 100 : 0) })} width={44} />
                </span>
              </div>
            </Tooltip>
          ))}
        </>
      )}
    </div>
  );
}