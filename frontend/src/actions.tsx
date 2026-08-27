import { message, Modal } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { ShellService } from "../bindings/treesize-go";

// 删除确认弹窗 + 回收站删除。删除成功后回调 onDeleted（用于本地树摘除 / 列表刷新）。
// i18n：文字随语言切换，这里无法用 hook，由调用方注入已绑定 lang 的 t / ft。
export function confirmDeletePath(
  item: { name: string; key: string; isDir?: boolean },
  i18n: { t: (s: string) => string; ft: (s: string, vars?: Record<string, string | number>) => string },
  onDeleted?: () => void
): void {
  const { t, ft } = i18n;
  Modal.confirm({
    title: t("删除到回收站"),
    icon: <DeleteOutlined style={{ color: "#ff4d4f" }} />,
    centered: true,
    okText: t("删除"),
    okButtonProps: { danger: true },
    cancelText: t("取消"),
    content: (
      <div>
        {ft("确定删除{kind}「{name}」？删除后可撤销移入回收站。", {
          kind: item.isDir ? t("目录") : t("文件"),
          name: item.name,
        })}
        <div className="dim" style={{ wordBreak: "break-all", marginTop: 6 }}>
          {item.key}
        </div>
      </div>
    ),
    onOk: async () => {
      // 大目录删除交给 Windows 系统进度框（含进度与当前文件），这里给一个
      // 常驻 loading 提示兜底，避免等待期间看起来“没有反应”。
      const hide = message.loading(t("正在删除…"), 0);
      try {
        await ShellService.DeletePath(item.key);
        hide();
        message.success(t("已移入回收站"));
        onDeleted?.();
      } catch (err) {
        hide();
        message.error(String(err));
      }
    },
  });
}