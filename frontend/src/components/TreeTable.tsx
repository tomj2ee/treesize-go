import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Dropdown, Empty, Table, Tooltip, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  FolderOpenOutlined,
  InfoCircleOutlined,
  MinusOutlined,
  PlusOutlined,
  VerticalAlignTopOutlined,
} from "@ant-design/icons";
import { useApp } from "../state";
import type { NodeDTO } from "../types";
import { iconFor } from "../icons";
import { formatBytes, formatCount, formatPct } from "../fmt";
import { MicroBar, RelativeBar } from "../bars";
import { confirmDeletePath } from "../actions";
import { ShellService } from "../../bindings/treesize-go";

type SortKey = "name" | "size" | "allocated" | "percent" | "items";

// 平铺行：整棵树按展开状态展平成列表 + 深度缩进，展开层级完全自主控制，
// 天然支持任意层数（不依赖 antd 的嵌套 children 渲染）。
type FlatRow = NodeDTO & { depth: number };

function matchFilter(n: NodeDTO, text: string): boolean {
  if (!text) return true;
  const q = text.trim().toLowerCase();
  return n.name.toLowerCase().includes(q) || n.ext.toLowerCase().replace(/^\./, "").includes(q.replace(/^\./, ""));
}

export function TreeTable() {
  const { config, rows, status, loadChildren, patchChildren, dropTreeItem, selected, select, searchText, expandedKeys, setExpandedKeys, refreshLayer, reloadSide, t, ft } = useApp();
  const [sorted, setSorted] = useState<NodeDTO[]>([]);
  const userSortRef = useRef(false); // 用户手动点过表头排序 → 行刷新不被重置

  const dataSource = useMemo<FlatRow[]>(() => {
    const base = sorted.length ? sorted : rows;
    // 每层目录都按默认排序展开（默认大小降序）：子目录/文件不再保持磁盘原始次序
    const orderList = (list: NodeDTO[]): NodeDTO[] =>
      [...list].sort((a, b) => {
        const dir = config.defaultOrder === "asc" ? 1 : -1;
        const c = cmpBy((config.defaultSort || "size") as SortKey, a, b) || (a.name || "").localeCompare(b.name || "");
        return c * dir;
      });
    const out: FlatRow[] = [];
    const walk = (list: NodeDTO[], depth: number) => {
      // 顶层若用户手动排过序则保留；其它层一律按默认排序
      const src = depth === 0 && userSortRef.current ? list : orderList(list);
      for (const n of src) {
        out.push({ ...n, depth, children: undefined });
        if (n.isDir && n.children && expandedKeys.includes(n.key)) {
          walk(n.children, depth + 1);
        }
      }
    };
    walk(base, 0);
    return searchText ? out.filter((r) => matchFilter(r, searchText)) : out;
  }, [sorted, rows, searchText, expandedKeys, config.defaultSort, config.defaultOrder]);

  const maxSize = useMemo(() => dataSource.reduce((m, r) => Math.max(m, r.size), 0), [dataSource]);

  // 行数据变化时同步展示；若用户手动排过序则保持其顺序
  useEffect(() => {
    if (!userSortRef.current) setSorted(rows);
  }, [rows]);

  // 默认排序配置变化时，重置用户的手动排序
  useEffect(() => {
    userSortRef.current = false;
    setSorted(rows);
  }, [config.defaultSort, config.defaultOrder]);

  const onExpand = async (expanded: boolean, record: NodeDTO) => {
    if (!expanded) {
      setExpandedKeys((prev) => prev.filter((k) => k !== record.key));
      return;
    }
    // 树节点已带 children（扫描推送 / 曾展开加载过）直接展示；否则懒加载
    if (record.children) {
      setExpandedKeys((prev) => [...new Set([...prev, record.key])]);
      return;
    }
    try {
      const kids = await loadChildren(record.key);
      patchChildren(record.key, kids);
      setExpandedKeys((prev) => [...new Set([...prev, record.key])]);
    } catch (err) {
      console.error("展开失败:", record.key, err);
    }
  };

  const confirmDelete = (row: NodeDTO) => {
    confirmDeletePath(row, { t, ft }, () => {
      dropTreeItem(row.key);
      // 侧栏类型统计同步刷新，避免残留已删内容
      void reloadSide();
    });
  };

  // 名称行内的 +/-：目录行点击切换展开；与行单击（select + 自动展开）互不冲突
  const toggleExpand = (rec: NodeDTO) => {
    void onExpand(!expandedKeys.includes(rec.key), rec);
  };

  const columns = useMemo<ColumnsType<FlatRow>>(
    () => buildColumns(config, dataSource, maxSize, expandedKeys, confirmDelete, toggleExpand, t, ft),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config, dataSource, maxSize, expandedKeys, t, ft]
  );

  if (status === "idle") return null;

  const menuItems = selected
    ? [
        { key: "open", label: t("打开") },
        { key: "reveal", label: t("在文件管理器中显示") },
        { key: "copy", label: t("复制选中项路径") },
        { key: "delete", label: t("删除到回收站"), danger: true },
      ]
    : [{ key: "refresh", label: t("刷新当前层") }];

  const table = (
    <Table<FlatRow>
      rowKey="key"
      size={config.density === "comfortable" ? "middle" : "small"}
      columns={columns}
      dataSource={dataSource}
      pagination={false}
      scroll={{ x: "max-content", y: "calc(100vh - 305px)" }}
      sticky
      onChange={(_p, _f, sorter) => {
        const s = Array.isArray(sorter) ? sorter[0] : sorter;
        if (!s || !s.order) return;
        const field = String(s.field || "size") as SortKey;
        const dir = s.order === "ascend" ? 1 : -1;
        const cpy = rows.slice();
        cpy.sort((a, b) => cmpBy(field, a, b) * dir || a.name.localeCompare(b.name || ""));
        userSortRef.current = true;
        setSorted(cpy);
      }}
      onRow={(record) => ({
        onClick: () => {
          select(record);
          // 单击目录即展开子项；文件行仅选中
          if (record.isDir && !expandedKeys.includes(record.key)) {
            void onExpand(true, record);
          }
        },
        style: selected?.key === record.key ? { background: "var(--ts-row-selected, rgba(56,189,248,0.10))" } : undefined,
      })}
      locale={{
        emptyText: searchText ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("无匹配项")} />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("该目录为空")} />
        ),
      }}
    />
  );

  const handleMenu = (key: string) => {
    if (key === "refresh") {
      refreshLayer();
      return;
    }
    if (!selected) return;
    if (key === "open") void ShellService.OpenPath(selected.key);
    if (key === "reveal") void ShellService.OpenInExplorer(selected.key);
    if (key === "copy") void navigator.clipboard.writeText(selected.key);
    if (key === "delete") confirmDelete(selected);
  };

  return (
    <Dropdown trigger={["contextMenu"]} menu={{ items: menuItems, onClick: ({ key }) => handleMenu(key) }}>
      <div className="tree-wrap">{table}</div>
    </Dropdown>
  );
}

function cmpBy(key: SortKey, a: NodeDTO, b: NodeDTO): number {
  switch (key) {
    case "name":
      return (a.name || "").localeCompare(b.name || "");
    case "allocated":
      return a.allocated - b.allocated;
    case "items":
      return a.itemCount - b.itemCount;
    case "percent":
      return (a.percent ?? 0) - (b.percent ?? 0);
    default:
      return a.size - b.size;
  }
}

function buildColumns(
  config: ReturnType<typeof useApp>["config"],
  dataSource: FlatRow[],
  maxSize: number,
  expandedKeys: React.Key[],
  onDelete: (row: FlatRow) => void,
  onToggleExpand: (row: FlatRow) => void,
  t: (s: string) => string,
  ft: (s: string, vars?: Record<string, string | number>) => string
): ColumnsType<FlatRow> {
  const dec = config.decimals;
  const unit = config.unitBase;
  const cols: ColumnsType<FlatRow> = [];

  const nameCol: ColumnsType<FlatRow>[number] = {
    key: "name",
    dataIndex: "name",
    title: t("名称"),
    sorter: (a: FlatRow, b: FlatRow) => cmpBy("name", a, b),
    ellipsis: { showTitle: false },
    render: (_v, row) => {
      const icon = iconFor(row, row.isDir ? expandedKeys.includes(row.key) : false);
      return (
        <div className="name-cell" style={{ paddingLeft: 6 + (row.depth ?? 0) * 22 }}>
          {row.depth > 0 && (
            <span className="tree-guide">
              {"└─"}
            </span>
          )}
          {row.isDir ? (
            <span
              className={"tree-expand" + (expandedKeys.includes(row.key) ? " is-expanded" : "")}
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand(row);
              }}
            >
              {expandedKeys.includes(row.key) ? <MinusOutlined /> : <PlusOutlined />}
            </span>
          ) : (
            <span className="tree-expand tree-expand--placeholder" />
          )}
          <span className="name-icon">{icon}</span>
          <Tooltip title={row.key}>
            <span className={"name-text" + (row.isDir ? " is-dir" : "")}>{row.name}</span>
          </Tooltip>
          {row.skipped && (
            <Tag style={{ marginLeft: 6, transform: "scale(0.9)", lineHeight: "16px" }} color="default">
              {t("跳过")}
            </Tag>
          )}
          {row.hasError && (
            <Tooltip title={t("读取时出错（可能无权限）")}>
              <InfoCircleOutlined style={{ marginLeft: 6, color: "var(--ts-warn, #e3b341)" }} />
            </Tooltip>
          )}
        </div>
      );
    },
  };
  cols.push(nameCol);

  if (config.showSize) {
    cols.push({
      key: "size",
      dataIndex: "size",
      title: t("大小"),
      sorter: (a: NodeDTO, b: NodeDTO) => cmpBy("size", a, b),
      align: "right",
      width: 200,
      render: (_v, row) => (
        <div className="num-cell">
          <span className="num">{formatBytes(row.size, unit, dec)}</span>
          <RelativeBar ratio={row.size} max={maxSize} label={`${formatBytes(row.size, unit, dec)} · ${maxSize ? ((row.size / maxSize) * 100).toFixed(0) : 0}% ${t("本层最大项")}`} />
        </div>
      ),
    });
  }

  if (config.showAllocated) {
    cols.push({
      key: "allocated",
      dataIndex: "allocated",
      title: t("占用"),
      sorter: (a: NodeDTO, b: NodeDTO) => cmpBy("allocated", a, b),
      align: "right",
      width: 150,
      render: (_v, row) => {
        const waste = row.allocated > row.size * 1.1;
        return (
          <div className="num-cell">
            <span className="num">{formatBytes(row.allocated, unit, dec)}</span>
            {waste && (
              <Tooltip title={ft("分配到整簇，数据仅 {size}", { size: formatBytes(row.size, unit, dec) })}>
                <VerticalAlignTopOutlined style={{ color: "#e3b341", fontSize: 11 }} />
              </Tooltip>
            )}
          </div>
        );
      },
    });
  }

  if (config.showPercent) {
    cols.push({
      key: "percent",
      dataIndex: "percent",
      title: t("父目录 %"),
      sorter: (a: NodeDTO, b: NodeDTO) => cmpBy("percent", a, b),
      align: "right",
      width: 150,
      render: (_v, row) => {
        const pct = (row.percent ?? 0) * 100;
        return (
          <div className="pct-cell">
            <span className="num" style={{ width: 40, display: "inline-block" }}>
              {formatPct(pct, config.decimals === 0 ? 0 : 1)}
            </span>
            <MicroBar pct={row.percent ?? 0} label={ft("占父目录 {pct}", { pct: formatPct(pct) })} width={72} />
          </div>
        );
      },
    });
  }

  if (config.showItems) {
    cols.push({
      key: "items",
      dataIndex: "itemCount",
      title: t("项目数"),
      sorter: (a: NodeDTO, b: NodeDTO) => cmpBy("items", a, b),
      align: "right",
      width: 96,
      render: (_v, row) => {
        const count = config.itemsMode === "direct" ? (row.children?.length ?? (row.isDir ? 0 : 1)) : row.itemCount;
        return <span className="num-dim">{formatCount(count)}</span>;
      },
    });
  }

  // 操作列：打开（始终可用）/ 删除（开关控制，悬停行时淡入）
  cols.push({
    key: "actions",
    title: t("操作"),
    align: "right",
    width: 88,
    fixed: "right",
    render: (_v, row) => (
      <span className="row-actions" onClick={(e) => e.stopPropagation()}>
        <Tooltip title={t("打开")}>
          <Button className="row-act" size="small" type="text" icon={<FolderOpenOutlined />} onClick={() => void ShellService.OpenPath(row.key)} />
        </Tooltip>
        <Tooltip title={t("删除到回收站")}>
          <Button className="row-act row-act-danger" size="small" type="text" icon={<DeleteOutlined />} onClick={() => onDelete(row)} />
        </Tooltip>
      </span>
    ),
  });

  return cols;
}