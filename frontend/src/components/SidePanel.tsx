import { Tabs } from "antd";
import type { TabsProps } from "antd";
import { BarChartOutlined, TrophyOutlined } from "@ant-design/icons";
import { TypeStats } from "./TypeStats";
import { TopFilesPane } from "./TopFilesPane";
import { useApp } from "../state";

// 右侧面板：类型统计 ｜ 最大文件 两侧签，数据联动当前选中目录
export function SidePanel() {
  const { t } = useApp();
  const items: TabsProps["items"] = [
    { key: "types", label: <span><BarChartOutlined /> {t("类型统计")}</span>, children: <TypeStats /> },
    { key: "topfiles", label: <span><TrophyOutlined /> {t("最大文件")}</span>, children: <TopFilesPane /> },
  ];

  return (
    <aside className="side-panel">
      <Tabs className="side-tabs" items={items} defaultActiveKey="types" />
    </aside>
  );
}