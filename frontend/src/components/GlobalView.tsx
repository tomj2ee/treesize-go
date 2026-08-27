import { useEffect, useMemo, useState } from "react";
import { Breadcrumb, Button, Empty, Skeleton, Tooltip } from "antd";
import { ArrowLeftOutlined, DeleteOutlined, FolderOpenOutlined, HomeOutlined } from "@ant-design/icons";
import { useApp } from "../state";
import type { ExtStat, NodeDTO } from "../types";
import { groupOf } from "../icons";
import { ACCENT, formatBytes, formatPct, HEAT_AMBER, HEAT_RED } from "../fmt";
import { confirmDeletePath } from "../actions";
import { ScanService, ShellService } from "../../bindings/treesize-go";

const GROUP_ORDER: Record<string, string> = {
  image: "#16a34a",
  video: "#ec4899",
  audio: "#a855f7",
  archive: "#d97706",
  doc: "#3b82f6",
  excel: "#10b981",
  pdf: "#ef4444",
  code: "#0891b2",
  exec: "#fb7185",
  font: "#22d3ee",
  other: "#94a3b8",
};

// 全局图表视图：可直接逐级下钻目录（占位条列表，不再跳转到树形视图），
// 顶部面包屑 + 返回 / 回到根目录按钮；右侧类型构成环形图为全局维度，保持不动。
export function GlobalView() {
  const { rows, root, config, status, loadChildren, patchChildren, dropTreeItem, deletedKeys, t, ft } = useApp();
  const [extStats, setExtStats] = useState<ExtStat[]>([]);
  // 当前下钻链（祖先目录 → 当前目录）；空 = 顶层（根目录直接子项）
  const [dirStack, setDirStack] = useState<NodeDTO[]>([]);
  const [loading, setLoading] = useState(false);

  // 当前下钻目录（栈顶）；空 = 顶层（根目录直接子项）
  const cur = dirStack.length ? dirStack[dirStack.length - 1] : null;
  const dirs = cur ? cur.children ?? [] : rows;

  // 新扫描 / 根变化 → 回到顶层
  useEffect(() => {
    setDirStack([]);
    setLoading(false);
  }, [root?.key]);

  // 环形图跟随当前目录：顶层取全局统计，下钻后取该目录子树的文件类型聚合
  const [donutLoading, setDonutLoading] = useState(false);
  useEffect(() => {
    if (status !== "done") return;
    const key = cur ? cur.key : "";
    let alive = true;
    setDonutLoading(true);
    ScanService.GetDirExtStats(key)
      .then((list) => {
        if (alive) {
          setExtStats(list || []);
          setDonutLoading(false);
        }
      })
      .catch(() => {
        if (alive) {
          setExtStats([]);
          setDonutLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [status, root?.key, cur?.key]);

  // 点击目录行 → 就地进入该目录（无 children 时懒加载后进入）
  const enterDir = async (d: NodeDTO) => {
    if (loading) return;
    if (d.children) {
      setDirStack((prev) => [...prev, d]);
      return;
    }
    setLoading(true);
    try {
      const kids = await loadChildren(d.key);
      patchChildren(d.key, kids);
      setDirStack((prev) => [...prev, { ...d, children: kids }]);
    } catch (err) {
      console.error("下钻加载失败:", d.key, err);
    } finally {
      setLoading(false);
    }
  };

  // 跳回面包屑中的某一层（含该层）
  const jumpTo = (depth: number) => () => setDirStack((prev) => prev.slice(0, depth + 1));

  const crumbItems = [
    { title: <span className="gv-crumb" onClick={() => setDirStack([])}>{t("根目录")}</span> },
    ...dirStack.map((d, i) => ({
      title:
        i === dirStack.length - 1 ? (
          <span className="gv-crumb gv-crumb-cur">{d.name}</span>
        ) : (
          <span className="gv-crumb" onClick={jumpTo(i)}>{d.name}</span>
        ),
    })),
  ];

  const topDirs = useMemo(() => {
    return dirs
      .filter((n) => n.isDir && !deletedKeys.includes(n.key))
      .slice()
      .sort((a, b) => b.size - a.size)
      .slice(0, 12);
  }, [dirs, deletedKeys]);

  // 删除后：统一登记 deletedKeys 并同步移除展示树，各视图同步隐藏
  const removeDir = (d: NodeDTO) => (e: React.MouseEvent) => {
    e.stopPropagation();
    confirmDeletePath(d, { t, ft }, () => dropTreeItem(d.key));
  };

  const donut = useMemo(() => {
    const map = new Map<string, ExtStat>();
    for (const s of extStats) {
      const g = groupOf(s.ext);
      const cur2 = map.get(g);
      if (cur2) cur2.size += s.size;
      else map.set(g, { ...s, ext: g });
    }
    return Array.from(map.values()).sort((a, b) => b.size - a.size);
  }, [extStats]);

  const totalSize = donut.reduce((m, s) => m + s.size, 0);
  const maxDir = topDirs.length ? topDirs[0].size : 0;
  const rootSize = root?.size || 1;

  if (status !== "done" || !root) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("完成扫描后查看全局视图")} style={{ marginTop: 48 }} />;
  }

  return (
    <div className="global-view">
      <section className="gv-block">
        <div className="gv-head">
          <h3>
            {cur ? t("目录占比") : t("顶层目录占比")} <span className="dim">Top 12</span>
          </h3>
          <div className="gv-nav">
            <Breadcrumb items={crumbItems} />
          </div>
          <div className="gv-actions">
            <Button size="small" icon={<ArrowLeftOutlined />} disabled={!dirStack.length || loading} onClick={() => setDirStack((prev) => prev.slice(0, -1))}>
              {t("返回")}
            </Button>
            <Button size="small" icon={<HomeOutlined />} disabled={!dirStack.length || loading} onClick={() => setDirStack([])}>
              {t("回到根目录")}
            </Button>
          </div>
        </div>

        {loading ? (
          <Skeleton active paragraph={{ rows: 6 }} title={false} />
        ) : topDirs.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={cur ? t("该目录没有直接子目录") : t("根目录没有直接子项")} />
        ) : (
          <div className="gv-dirs">
            {topDirs.map((d: NodeDTO, i) => {
              const frac = d.size / (maxDir || 1);
              const rootFrac = d.size / rootSize;
              return (
                <div className="gv-dir" key={d.key} onClick={() => enterDir(d)}>
                  <div className="gv-dir-meta">
                    <span className="gv-dir-idx">{String(i + 1).padStart(2, "0")}</span>
                    <Tooltip title={d.key}>
                      <span className="gv-dir-name">{d.name}</span>
                    </Tooltip>
                    <span className="gv-dir-size num">{formatBytes(d.size, config.unitBase, config.decimals)}</span>
                    <span className="gv-dir-pct">{formatPct(rootFrac * 100)}</span>
                    <span className="gv-acts" onClick={(e) => e.stopPropagation()}>
                      <Tooltip title={t("在文件管理器中打开")}>
                        <button className="gv-act" onClick={() => void ShellService.OpenInExplorer(d.key)}>
                          <FolderOpenOutlined />
                        </button>
                      </Tooltip>
                      <Tooltip title={t("删除到回收站")}>
                        <button className="gv-act gv-act-danger" onClick={removeDir(d)}>
                          <DeleteOutlined />
                        </button>
                      </Tooltip>
                    </span>
                  </div>
                  <div className="gv-dir-bar">
                    <div
                      className="gv-dir-bar-fill"
                      style={{
                        width: `${Math.min(frac, 1) * 100}%`,
                        background: rootFrac > 0.5 ? HEAT_RED : rootFrac > 0.25 ? HEAT_AMBER : ACCENT,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {cur && !loading && (
          <div className="gv-hint dim">{ft("当前：{p} · 点击目录行继续下钻", { p: cur.key })}</div>
        )}
      </section>

      <section className="gv-block gv-donut-block">
        <h3>
          {t("类型构成")}{" "}
          <span className="dim">{cur ? ft("当前目录 · {name}", { name: cur.name }) : t("全局")}</span>
        </h3>
        {donutLoading ? (
          <Skeleton active paragraph={{ rows: 5, width: "80%" }} title={false} />
        ) : donut.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("该目录内未统计到文件")} />
        ) : (
          <Donut
            data={donut.map((s) => ({ label: s.ext || t("(其他)"), value: s.size, color: GROUP_ORDER[s.ext] || "#94a3b8" }))}
            totalLabel={formatBytes(totalSize, config.unitBase, config.decimals)}
            totalCaption={t("文件总量")}
          />
        )}
      </section>
    </div>
  );
}

function Donut({ data, totalLabel, totalCaption }: { data: { label: string; value: number; color: string }[]; totalLabel: string; totalCaption: string }) {
  const R = 72;
  const C = 2 * Math.PI * R;
  const total = data.reduce((m, d) => m + d.value, 0);
  let acc = 0;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 200 200" width={190} height={190}>
        <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(0,185,107,0.12)" strokeWidth="20" />
        {total > 0 &&
          data.map((d) => {
            const frac = d.value / total;
            const seg = (
              <circle
                key={d.label}
                cx="100"
                cy="100"
                r={R}
                fill="none"
                stroke={d.color}
                strokeWidth="20"
                strokeDasharray={`${Math.max(frac * C - 1.5, 0.001)} ${C}`}
                strokeDashoffset={-acc * C}
                transform="rotate(-90 100 100)"
                style={{ opacity: frac > 0.25 ? 1 : 0.85 }}
              />
            );
            acc += frac;
            return seg;
          })}
        <text x="100" y="96" textAnchor="middle" className="donut-total-num">
          {totalLabel}
        </text>
        <text x="100" y="114" textAnchor="middle" className="donut-total-label">
          {totalCaption}
        </text>
      </svg>
      <div className="donut-legend">
        {data.slice(0, 8).map((d) => (
          <Tooltip key={d.label} title={`${d.label} · ${formatPct((d.value / (total || 1)) * 100, 2)}`}>
            <div className="legend-row">
              <span className="legend-dot" style={{ background: d.color }} />
              <span className="legend-label">{d.label}</span>
              <span className="legend-pct">{formatPct((d.value / (total || 1)) * 100, 0)}</span>
            </div>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}