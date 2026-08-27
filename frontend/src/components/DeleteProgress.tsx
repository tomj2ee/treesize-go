import { useEffect, useRef, useState } from "react";
import { Events } from "@wailsio/runtime";
import { Modal, Progress, Typography } from "antd";
import { DeleteOutlined, LoadingOutlined } from "@ant-design/icons";
import type { DeleteDone, DeleteProgress as DP } from "../types";
import { useApp } from "../state";
import { formatCount } from "../fmt";

/**
 * 非 Windows 平台删除大目录时的进度浮层。
 * 订阅后端 `delete-progress` / `delete-done` 事件（Windows 走系统进度框，不发事件，
 * 因此本组件在 Windows 上永远不会弹出，不影响原行为）。
 */
export function DeleteProgressHost() {
  const { ft, t } = useApp();
  const [p, setP] = useState<DP | null>(null);
  const [err, setErr] = useState("");
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    const off1 = Events.On("delete-progress", (e: { data: DP }) => {
      if (e.data && typeof e.data.total === "number") {
        setP(e.data);
        setErr("");
      }
    });
    const off2 = Events.On("delete-done", (e: { data: DeleteDone }) => {
      setErr(e.data?.error || "");
      // 完成后停留约 1.2s（显示 100% / 错误横条），再自动关闭
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
      closeTimer.current = window.setTimeout(() => setP(null), 1200);
    });
    return () => {
      off1();
      off2();
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  if (!p) return null;
  const counting = p.stage !== "deleting";
  const percent = p.total > 0 ? Math.min(100, Math.round((p.done / p.total) * 100)) : 0;

  return (
    <Modal
      open={!!p}
      closable={false}
      maskClosable={false}
      keyboard={false}
      footer={null}
      centered
      width={540}
      title={null}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, fontSize: 15, fontWeight: 600 }}>
        {err ? (
          <DeleteOutlined style={{ color: "#ff4d4f" }} />
        ) : counting ? (
          <LoadingOutlined />
        ) : (
          <DeleteOutlined style={{ color: "#ff4d4f" }} />
        )}
        <span>{err ? t("删除失败") : counting ? t("正在统计待删除文件…") : t("正在删除…")}</span>
      </div>

      <Progress
        percent={percent}
        status={err ? "exception" : counting ? "active" : "active"}
        strokeColor={err ? undefined : "var(--ts-primary, #00b96b)"}
      />

      {!err && p.current && (
        <Typography.Text
          type="secondary"
          ellipsis={{ tooltip: p.current }}
          style={{ display: "block", marginTop: 8, fontSize: 12 }}
        >
          {ft("正在删除：{path}", { path: p.current })}
        </Typography.Text>
      )}

      <div style={{ marginTop: 8, fontSize: 12, color: "rgba(128,128,128,.9)" }}>
        {ft("已删除 {done}/{total} 项", { done: formatCount(p.done), total: formatCount(p.total) })}
      </div>
    </Modal>
  );
}