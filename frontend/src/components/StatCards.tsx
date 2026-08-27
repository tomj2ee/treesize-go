import { useApp } from "../state";
import { formatBytes, formatCount, formatPct } from "../fmt";

// 当前层级的总计卡片：逻辑大小 / 实际占用 / 文件数 / 项数与占比。
export function StatCards() {
  const { config, root, totals, status, t } = useApp();

  if (status === "idle" || !root) {
    return (
      <div className="stat-cards">
        <div className="stat-card stat-card-placeholder">
          {status === "scanning" ? t("正在扫描中 —— 目录与大小随扫描实时填充…") : t("选择目标后扫描，空间占用一目了然。扫完默认按“大小”降序展示该层。")}
        </div>
      </div>
    );
  }

  const tot = totals || { totalSize: 0, totalAllocated: 0, totalItems: 0, totalFiles: 0, parentKey: "" };
  const pct = tot.totalSize > 0 && root.size > 0 ? tot.totalSize / root.size : 0;

  const cards = [
    { label: t("逻辑大小"), value: formatBytes(tot.totalSize, config.unitBase, config.decimals), hint: t("文件字节数之和"), color: "green" },
    { label: t("磁盘占用"), value: formatBytes(tot.totalAllocated, config.unitBase, config.decimals), hint: t("按分配大小统计"), color: "cyan" },
    { label: t("文件数"), value: formatCount(tot.totalFiles), hint: t("递归统计"), color: "orange" },
    { label: t("占扫描目标"), value: pctToText(pct), hint: currentLabel() === "占扫描目标" ? t("占扫描目标比例") : t("递归占比"), color: "purple", accent: true },
  ];

  return (
    <div className="stat-cards">
      {cards.map((c) => (
        <div key={c.label} className={`stat-card stat-card--${c.color}${c.accent ? " stat-card-accent" : ""}`}>
          <div className="stat-label">{c.label}</div>
          <div className="stat-value">{c.value}</div>
          <div className="stat-hint">{c.hint}</div>
        </div>
      ))}
    </div>
  );
}

function currentLabel(): string {
  return "占扫描目标";
}

function pctToText(pct: number): string {
  if (pct <= 0) return "—";
  if (pct >= 0.01) return formatPct(pct * 100);
  return "<0.1%";
}