// 轻量 i18n：以中文原文为 key，en 字典提供英文翻译。
// 组件里文案统一写作 ft("中文原文", { 变量 })，语言切到 en 时查表，
// 未收录的词条原样回退中文，确保不会出现空窗。

export type Lang = "zh" | "en";

const en: Record<string, string> = {
  /* 标题栏 */
  "TreeSize Go — 磁盘空间分析": "TreeSize Go — Disk Space Analyzer",
  最小化: "Minimize",
  最大化: "Maximize",
  还原: "Restore",
  关闭: "Close",
  "切换界面语言": "Switch UI language",

  /* 顶部工具栏 */
  极速: "Fast",
  磁盘空间分析: "Disk Space Analyzer",
  "极速 · 磁盘空间分析": "Fast · Disk Space Analyzer",
  "选择盘符，或输入路径…": "Pick a drive, or type a path…",
  "输入要分析的路径…": "Type a folder path…",
  扫描: "Scan",
  取消: "Cancel",
  "过滤当前目录…": "Filter current folder…",
  "搜索当前目录（支持 * 通配）": "Search current folder (supports * wildcard)",
  "二进制单位（KiB/MiB/GiB）": "Binary units (KiB/MiB/GiB)",
  "十进制单位（KB/MB/GB）": "Decimal units (KB/MB/GB)",
  "显示 / 排序 / 扫描选项": "Display / Sort / Scan options",
  打开: "Open",
  在文件管理器中显示: "Reveal in File Explorer",
  "打开所在目录": "Open containing folder",
  "在文件管理器中打开": "Open in File Explorer",
  "打开到文件管理器": "Open in File Explorer",

  /* 首页 */
  "快速揪出磁盘空间大户": "Find Disk Space Hogs Fast",
  "选择盘符或输入路径开始扫描 —— 大小、磁盘占用、占比、类型与最大文件，一处尽览。":
    "Pick a drive or type a path to scan — sizes, allocated space, shares, file types and top files, all in one view.",
  "在顶栏输入路径后点“扫描”，或直接选择盘符开始。": "Type a path in the top bar and click Scan, or pick a drive.",
  "也可直接输入路径（如 {p}）。": "You can also type a path (e.g. {p}).",

  /* 顶部视图切换 */
  树形表格: "Tree Table",
  最大文件: "Top Files",
  全局图表: "Global View",

  /* 扫描进度 */
  "已统计 {n} 项 · 累积 {size}": "{n} items counted · {size} accrued",

  /* 统计卡片 */
  逻辑大小: "Logical Size",
  磁盘占用: "Disk Usage",
  占扫描目标: "of Scan Target",
  文件字节数之和: "Sum of file sizes",
  按分配大小统计: "By allocated size",
  递归统计: "Recursive",
  递归占比: "Recursive share",
  占扫描目标比例: "Share of scan target",
  "正在扫描中 —— 目录与大小随扫描实时填充…": "Scanning — folders & sizes fill in live…",
  "选择目标后扫描，空间占用一目了然。扫完默认按“大小”降序展示该层。":
    "Scan a target to see space usage at a glance. Results are sorted by Size desc by default.",

  /* 侧栏 */
  类型统计: "File Types",
  全部分析: "Everything",
  类型占用: "by type",
  暂无数据: "No data",
  类型: "Type",
  "文件数": "Files",
  合计: "Total",
  "(无扩展名)": "(no extension)",
  "{n} 个文件": "{n} files",
  "(其他)": "(other)",
  "占最大类型 {pct}": "{pct} of largest type",
  "全部分析占比": "share of all",

  /* 最大文件 */
  "全局 Top-K": "Global Top-K",
  "扫描结束后在此显示最大的文件": "Top files will appear here after a scan.",

  /* 树形表格 */
  名称: "Name",
  大小: "Size",
  占用: "Allocated",
  项目数: "Items",
  操作: "Actions",
  "父目录 %": "Parent %",
  跳过: "Skipped",
  "读取时出错（可能无权限）": "Error reading (check permissions)",
  "本层最大项": "largest in this level",
  "分配到整簇，数据仅 {size}": "Whole cluster allocated, data only {size}",
  "占父目录 {pct}": "{pct} of parent",
  "无匹配项": "No matches",
  "该目录为空": "This folder is empty",
  "复制选中项路径": "Copy selected path",
  "刷新当前层": "Refresh this level",

  /* 全局图表 */
  顶层目录占比: "Top-level folders",
  目录占比: "Folder share",
  根目录: "Root",
  返回: "Back",
  回到根目录: "Back to root",
  类型构成: "File Types",
  "全局": "Global",
  "当前目录 · {name}": "Current: {name}",
  "该目录没有直接子目录": "No direct subfolders",
  "累积 {size}": "Accumulated {size}",
  根目录没有直接子项: "No direct children in root",
  "点击目录行继续下钻": "Click a row to drill into it",
  "当前：{p} · 点击目录行继续下钻": "Current: {p} · click a row to drill in",
  "当前：": "Current: ",
  "完成扫描后查看全局视图": "The global view is available after a scan.",
  文件总量: "Total file size",
  磁盘总量: "Total size",
  "该目录内未统计到文件": "No file type stats in this folder",

  /* 删除确认 */
  确定删除: "Delete",
  "删除到回收站": "Move to Recycle Bin",
  删除: "Delete",
  "确定删除{kind}「{name}」？删除后可撤销移入回收站。":
    "Delete {kind} “{name}”? It will be moved to the Recycle Bin (undoable).",
  目录: "folder",
  文件: "file",
  已移入回收站: "Moved to Recycle Bin",
  "正在删除…": "Deleting…",
  "正在统计待删除文件…": "Counting files to delete…",
  "正在删除：{path}": "Deleting: {path}",
  "已删除 {done}/{total} 项": "{done}/{total} items deleted",
  删除失败: "Delete failed",

  /* 设置 */
  设置: "Settings",
  保存: "Save",
  显示: "Display",
  主题: "Theme",
  皮肤: "Skin",
  界面皮肤: "Skin",
  翡翠绿: "Emerald",
  星河蓝: "Ocean",
  浪漫紫: "Violet",
  落日橙: "Sunset",
  樱粉: "Rose",
  清理: "Utilities",
  单位进制: "Units",
  "二进制 1024（KiB/MiB）": "Binary 1024 (KiB/MiB)",
  "十进制 1000（KB/MB）": "Decimal 1000 (KB/MB)",
  字节小数位: "Decimals",
  "0 位": "0 digits",
  "1 位": "1 digit",
  "2 位": "2 digits",
  列表行密度: "Row density",
  紧凑: "Compact",
  舒适: "Comfortable",
  默认排序: "Default sort",
  磁盘占用排序: "sort by allocated",
  升序: "Ascending",
  降序: "Descending",
  "大小列": "Size column",
  "占用列": "Allocated column",
  "父目录%列": "Parent % column",
  "项目数列": "Items column",
  "跳过这些目录（按名字，不区分大小写）": "Skip these folders (by name, case-insensitive)",
  "跟随符号链接 / Junction（可能产生死循环，谨慎开启）":
    "Follow symlinks / junctions (may loop forever — use with care)",
  并发扫描目录数: "Concurrent scan dirs",
  "精确统计磁盘占用（关闭则按簇大小估算，速度更快）":
    "Exact disk usage (off = estimate by cluster, faster)",
  项目数统计口径: "Items counting",
  递归总数: "Recursive total",
  直接子项: "Direct children",
  最大文件列表数量: "Top files list size",
  外观: "Appearance",
  跟随系统: "System",
  暗色: "Dark",
  亮色: "Light",
  切换即时生效: "Applies instantly",
  "删除到回收站项": "Recycle Bin",
  "开启后，树形表格 / 最大文件列表会出现删除按钮；删除前会二次确认，并移入回收站可撤销。":
    "When enabled, delete buttons appear in the tree table / top-files list; deletion asks for confirmation and moves items to the Recycle Bin (undoable).",
  设置已保存: "Settings saved",
  "正在扫描": "Scanning",
  "扫描中": "Scanning…",
  "已完成": "Done",
  "已取消": "Cancelled",
  "扫描出错": "Scan failed",

  /* 后端错误 */
  用户取消: "User cancelled",
  已有扫描正在进行中: "A scan is already running",
};

const zhDict: Record<string, string> = {};

export function makeT(lang: Lang): (s: string) => string {
  if (lang === "zh") return (s: string) => zhDict[s] ?? s;
  return (s: string) => en[s] ?? s;
}

export function makeFt(lang: Lang): (s: string, vars?: Record<string, string | number>) => string {
  const t = makeT(lang);
  return (s: string, vars?: Record<string, string | number>) => {
    let out = t(s);
    if (vars) {
      for (const k of Object.keys(vars)) {
        out = out.split(`{${k}}`).join(String(vars[k]));
      }
    }
    return out;
  };
}