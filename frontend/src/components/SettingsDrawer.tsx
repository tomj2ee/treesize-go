import { useEffect } from "react";
import { Button, Divider, Drawer, Form, InputNumber, message, Radio, Segmented, Select, Slider, Switch, Tooltip } from "antd";
import type { Config } from "../types";
import { useApp } from "../state";
import { PRESETS } from "../theme";

// 自绘标题栏高度（app.css .titlebar 的 40px）。
// Drawer 全屏 fixed top:0 会把右上角关闭按钮压在标题栏的
// --wails-non-client-region: caption 拖动区里，点击被系统当作拖窗口拦截，
// 所以整个抽屉必须从标题栏下方开始渲染。
const TITLEBAR_H = 40;

// 设置中心：分组配置项，保存后持久化到后端（下次扫描参数生效的后端字段会自动读取新快照）
export function SettingsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { config, saveConfig, t, presetKey, setPreset } = useApp();
  const [form] = Form.useForm<Config>();

  useEffect(() => {
    if (open) form.setFieldsValue(config);
  }, [open, config, form]);

  const onSave = (values: Config) => {
    const next = { ...config, ...values };
    void saveConfig(next);
    message.success(t("设置已保存"));
  };

  return (
    <Drawer
      title={t("设置")}
      placement="right"
      width={420}
      open={open}
      onClose={onClose}
      // 整层下移避开标题栏 caption 拖动区，否则右上角 X 点击被 Wails 当作拖窗口
      styles={{ wrapper: { top: TITLEBAR_H } }}
      footer={
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <Button onClick={onClose}>{t("取消")}</Button>
          <Button type="primary" onClick={() => form.submit()}>
            {t("保存")}
          </Button>
        </div>
      }
    >
      <Form form={form} layout="vertical" onFinish={onSave} initialValues={config} size="small">
        <Divider>{t("显示")}</Divider>
        <Form.Item label={t("单位进制")} name="unitBase">
          <Segmented
            options={[
              { label: t("二进制 1024（KiB/MiB）"), value: "1024" },
              { label: t("十进制 1000（KB/MB）"), value: "1000" },
            ]}
          />
        </Form.Item>
        <Form.Item label={t("字节小数位")} name="decimals">
          <Radio.Group
            options={[
              { label: t("0 位"), value: 0 },
              { label: t("1 位"), value: 1 },
              { label: t("2 位"), value: 2 },
            ]}
          />
        </Form.Item>
        <Form.Item label={t("列表行密度")} name="density">
          <Radio.Group
            options={[
              { label: t("紧凑"), value: "compact" },
              { label: t("舒适"), value: "comfortable" },
            ]}
          />
        </Form.Item>
        <Form.Item label={t("默认排序")} style={{ marginBottom: 8 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <Form.Item name="defaultSort" noStyle>
              <Select
                style={{ flex: 1 }}
                options={[
                  { label: t("大小"), value: "size" },
                  { label: t("磁盘占用"), value: "allocated" },
                  { label: t("项目数"), value: "items" },
                  { label: t("名称"), value: "name" },
                ]}
              />
            </Form.Item>
            <Form.Item name="defaultOrder" noStyle>
              <Select
                style={{ width: 110 }}
                options={[
                  { label: t("降序"), value: "desc" },
                  { label: t("升序"), value: "asc" },
                ]}
              />
            </Form.Item>
          </div>
        </Form.Item>
        <Form.Item style={{ marginBottom: 4 }}>
          <div className="settings-grid">
            <Form.Item name="showSize" valuePropName="checked" noStyle>
              <Switch size="small" /> <span className="dim">{t("大小列")}</span>
            </Form.Item>
            <Form.Item name="showAllocated" valuePropName="checked" noStyle>
              <Switch size="small" /> <span className="dim">{t("占用列")}</span>
            </Form.Item>
            <Form.Item name="showPercent" valuePropName="checked" noStyle>
              <Switch size="small" /> <span className="dim">{t("父目录%列")}</span>
            </Form.Item>
            <Form.Item name="showItems" valuePropName="checked" noStyle>
              <Switch size="small" /> <span className="dim">{t("项目数列")}</span>
            </Form.Item>
          </div>
        </Form.Item>

        <Divider>{t("扫描")}</Divider>
        <Form.Item label={t("跳过这些目录（按名字，不区分大小写）")} name="skipDirs">
          <Select mode="tags" tokenSeparators={[","]} placeholder="$recycle.bin / windows.old …" />
        </Form.Item>
        <Form.Item label={t("跟随符号链接 / Junction（可能产生死循环，谨慎开启）")} name="followSymlinks" valuePropName="checked">
          <Switch size="small" />
        </Form.Item>
        <Form.Item label={t("并发扫描目录数")} name="workers">
          <Slider min={1} max={32} marks={{ 1: "1", 16: "16", 32: "32" }} />
        </Form.Item>
        <Form.Item label={t("精确统计磁盘占用（关闭则按簇大小估算，速度更快）")} name="exactAlloc" valuePropName="checked">
          <Switch size="small" />
        </Form.Item>
        <Form.Item label={t("项目数统计口径")} name="itemsMode">
          <Radio.Group
            options={[
              { label: t("递归总数"), value: "recursive" },
              { label: t("直接子项"), value: "direct" },
            ]}
          />
        </Form.Item>
        <Form.Item label={t("最大文件列表数量")} name="topFilesCount">
          <Radio.Group
            options={[
              { label: "100", value: 100 },
              { label: "200", value: 200 },
              { label: "500", value: 500 },
              { label: "1000", value: 1000 },
            ]}
          />
        </Form.Item>

        <Divider>{t("主题")}</Divider>
        <Form.Item label={t("皮肤")} extra={t("切换即时生效")}>
          <Select
            value={presetKey}
            style={{ width: "100%" }}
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
        </Form.Item>

        <Divider>{t("清理")}</Divider>
        <Form.Item
          label={<Tooltip title={t("开启后，树形表格 / 最大文件列表会出现删除按钮；删除前会二次确认，并移入回收站可撤销。")}>{t("删除到回收站")}</Tooltip>}
          name="enableDelete"
          valuePropName="checked"
        >
          <Switch size="small" />
        </Form.Item>
        <InputNumber hidden name="__guard" />
      </Form>
    </Drawer>
  );
}