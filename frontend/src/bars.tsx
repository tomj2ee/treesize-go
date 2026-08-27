import { Tooltip } from "antd";
import { heatColor } from "./fmt";

// 行内微条：高 6px、两端圆角，用于"父目录百分比"与"本层相对大小"列。
// 全自绘 div，保证大树表格性能；条色按占比分级（0-10 青 / 10-25 黄 / 25-50 琥珀 / 50+ 红）。

export function MicroBar({
  pct,
  label,
  height = 6,
  width = 90,
}: {
  pct: number; // 0..1
  label: string;
  height?: number;
  width?: number;
}) {
  const clamped = Math.min(Math.max(pct, 0), 1) * 100;
  return (
    <Tooltip title={label}>
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          width,
          cursor: "default",
        }}
      >
        <span
          style={{
            position: "relative",
            flex: 1,
            height,
            background: "var(--ts-track, rgba(139,148,158,0.16))",
            borderRadius: height / 2,
            overflow: "hidden",
          }}
        >
          <span
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: `${clamped}%`,
              background: heatColor(clamped / 100),
              borderRadius: height / 2,
              transition: "width 160ms ease",
            }}
          />
        </span>
      </div>
    </Tooltip>
  );
}

// 占本层最大项的相对条（不含数字，纯目测相对大小）
export function RelativeBar({ ratio, max, label }: { ratio: number; max: number; label: string }) {
  if (max <= 0) return <span style={{ color: "var(--ts-dim)" }}>—</span>;
  const pct = ratio / max;
  const height = 5;
  return (
    <Tooltip title={label}>
      <div
        style={{
          width: 70,
          height,
          background: "var(--ts-track, rgba(139,148,158,0.16))",
          borderRadius: height / 2,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${Math.min(pct, 1) * 100}%`,
            height,
            background: heatColor(pct),
            borderRadius: height / 2,
            transition: "width 160ms ease",
          }}
        />
      </div>
    </Tooltip>
  );
}