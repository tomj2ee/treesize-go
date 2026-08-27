import { useEffect, useMemo } from "react";
import { Button, Empty, Skeleton, Tooltip } from "antd";
import { DeleteOutlined, FolderOpenOutlined } from "@ant-design/icons";
import { useApp } from "../state";
import type { TopFile } from "../types";
import { fileIconFor } from "../icons";
import { formatBytes } from "../fmt";
import { confirmDeletePath } from "../actions";
import { ShellService } from "../../bindings/treesize-go";

// 侧栏 · 全局最大文件（Top-K，来自扫描期间的 min-heap）
export function TopFilesPane() {
  const { topFiles, reloadTopFiles, dropTreeItem, deletedKeys, status, config, t, ft } = useApp();

  useEffect(() => {
    if (status === "done" || status === "scanning") reloadTopFiles();
  }, [status, reloadTopFiles]);

  // 已被删除的文件直接过滤掉（后端 Top-K 堆不会即同步删除）
  const files = useMemo(() => topFiles.filter((f) => !deletedKeys.includes(f.path)), [topFiles, deletedKeys]);

  return (
    <div className="top-files">
      <div className="panel-title">
        <span className="b">{t("最大文件")}</span>
        <span className="dim">{t("全局 Top-K")}</span>
      </div>
      {files.length === 0 ? (
        status === "scanning" ? (
          <Skeleton active paragraph={{ rows: 8 }} title={false} />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("扫描结束后在此显示最大的文件")} style={{ marginTop: 32 }} />
        )
      ) : (
        <div className="tf-list">
          {files.map((f: TopFile, i) => (
            <div className="tf-row" key={f.path}>
              <span className="tf-rank">{String(i + 1).padStart(2, "0")}</span>
              <span className="tf-ico">{fileIconFor(f.ext)}</span>
              <div className="tf-main">
                <Tooltip title={f.path}>
                  <div className="tf-name">{f.name}</div>
                </Tooltip>
                <div className="tf-path dim">{f.path}</div>
              </div>
              <span className="tf-size num">{formatBytes(f.size, config.unitBase, config.decimals)}</span>
              <Tooltip title={t("打开所在目录")}>
                <Button
                  className="tf-open"
                  type="text"
                  size="small"
                  icon={<FolderOpenOutlined />}
                  onClick={() => void ShellService.OpenInExplorer(f.path)}
                />
              </Tooltip>
              <Tooltip title={t("删除到回收站")}>
                <Button
                  className="tf-open tf-danger"
                  type="text"
                  size="small"
                  icon={<DeleteOutlined />}
                  onClick={() => confirmDeletePath({ name: f.name, key: f.path, isDir: false }, { t, ft }, () => { dropTreeItem(f.path); void reloadTopFiles(); })}
                />
              </Tooltip>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}