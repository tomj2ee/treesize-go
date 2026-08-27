import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Events } from "@wailsio/runtime";
import { ScanService, ConfigService, ShellService } from "../bindings/treesize-go";
import type { ChildrenDTO, Config, LayerTotals, NodeDTO, ScanDone, TopFile, ExtStat, TreeSync, ViewKey } from "./types";
import { defaultConfig } from "./defaultConfig";
import type { Lang } from "./i18n";
import { makeFt, makeT } from "./i18n";
import { presetFor, PRESETS, type ThemePreset, type ThemePresetKey } from "./theme";

export type ScanStatus = "idle" | "scanning" | "done" | "cancelled";

interface AppState {
  config: Config;
  setConfig: (c: Config) => void;
  saveConfig: (c: Config) => Promise<void>;
  mode: "dark" | "light";

  drives: string[];
  target: string;
  setTarget: (t: string) => void;
  history: string[];

  status: ScanStatus;
  scanDone: ScanDone | null;
  startScan: (path: string) => Promise<void>;
  cancelScan: () => void;

  root: NodeDTO | null;
  rows: NodeDTO[];
  totals: LayerTotals | null;
  layerKey: string | null;
  refreshLayer: () => void;

  selected: NodeDTO | null;
  select: (n: NodeDTO | null) => void;

  expandedKeys: React.Key[];
  setExpandedKeys: React.Dispatch<React.SetStateAction<React.Key[]>>;

  loadChildren: (parentKey: string) => Promise<NodeDTO[]>;
  patchChildren: (parentKey: string, children: NodeDTO[]) => void;
  dropTreeItem: (key: string) => void;

  searchText: string;
  setSearchText: (t: string) => void;

  dirExtStats: ExtStat[];
  topFiles: TopFile[];
  deletedKeys: string[];
  reloadSide: () => void;
  reloadTopFiles: () => void;

  view: ViewKey;
  setView: (v: ViewKey) => void;

  lang: Lang;
  setLang: (l: Lang) => void;
  t: (s: string) => string;
  ft: (s: string, vars?: Record<string, string | number>) => string;

  presetKey: ThemePresetKey;
  setPreset: (k: ThemePresetKey) => void;
  preset: ThemePreset;
}

const Ctx = createContext<AppState | null>(null);

function applyDefaultSort(children: NodeDTO[], cfg: Config): NodeDTO[] {
  const key = cfg.defaultSort || "size";
  const order = cfg.defaultOrder === "asc" ? 1 : -1;
  const cpy = children.slice();
  cpy.sort((a, b) => {
    let cmp = 0;
    switch (key) {
      case "allocated":
        cmp = a.allocated - b.allocated;
        break;
      case "items":
        cmp = a.itemCount - b.itemCount;
        break;
      case "name":
        cmp = (a.name || "").localeCompare(b.name || "");
        break;
      default: // size / percent 都按大小近似
        cmp = a.size - b.size;
    }
    return (cmp * order) || (a.name || "").localeCompare(b.name || "");
  });
  return cpy;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<Config>(defaultConfig);
  const [mode, setMode] = useState<"dark" | "light">("light");
  const [drives, setDrives] = useState<string[]>([]);
  const [target, setTarget] = useState<string>("");
  const [history, setHistory] = useState<string[]>([]);

  const [status, setStatus] = useState<ScanStatus>("idle");
  const [scanDone, setScanDone] = useState<ScanDone | null>(null);

  const [root, setRoot] = useState<NodeDTO | null>(null);
  // rootNode 是整棵展示树（扫描中由 tree-sync 事件实时生长，结束后由 GetChildren 刷新）；
  // rows 由它派生，供列表 / 全局视图使用。
  const [rootNode, setRootNode] = useState<NodeDTO | null>(null);
  const [totals, setTotals] = useState<LayerTotals | null>(null);
  const [layerKey, setLayerKey] = useState<string | null>(null);

  const [selected, setSelected] = useState<NodeDTO | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);
  const [searchText, setSearchText] = useState("");
  const [dirExtStats, setDirExtStats] = useState<ExtStat[]>([]);
  const [topFiles, setTopFiles] = useState<TopFile[]>([]);
  // 已删除项的 key 全集：删除动作统一在此登记，所有展示列表（树表 / 最大文件 /
  // 全局图表）一律过滤，保证「删了就消失」，不依赖后端扫描树是否已同步。
  const [deletedKeys, setDeletedKeys] = useState<string[]>([]);
  const [view, setView] = useState<ViewKey>("tree");
  // 界面语言：本地持久化（仅影响 UI 文案，不进后端配置快照）
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem("ts.lang") === "en" ? "en" : "zh"));
  // 语言切换即时生效：t/ft 在 provider value 中随 lang 变化，全局重渲染即可
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("ts.lang", l);
    } catch {}
  }, []);

  // 皮肤预设：localStorage 持久化；外观即时生效
  const [presetKey, setPresetKeyState] = useState<ThemePresetKey>(() => {
    const saved = localStorage.getItem("ts.preset");
    return saved && PRESETS.some((p) => p.key === saved) ? (saved as ThemePresetKey) : "emerald";
  });
  const setPreset = useCallback((k: ThemePresetKey) => {
    setPresetKeyState(k);
    try {
      localStorage.setItem("ts.preset", k);
    } catch {}
  }, []);
  const preset = useMemo(() => presetFor(presetKey), [presetKey]);

  const totalsRef = useRef<Map<string, ChildrenDTO>>(new Map());
  const sortingRef = useRef<Config>(defaultConfig);

  const applyConfig = useCallback((c: Config) => {
    setConfig(c);
    sortingRef.current = c;
  }, []);

  // 初始加载配置 / 盘符 / 历史
  useEffect(() => {
    ConfigService.GetConfig().then((c: any) => {
      if (c && c.decimals !== undefined) {
        applyConfig({ ...defaultConfig, ...c, skipDirs: c.skipDirs || [] });
      }
    }).catch(() => {});
    ShellService.GetDrives().then((d: string[] | null) => setDrives(d ?? [])).catch(() => {});
    try {
      setHistory(JSON.parse(localStorage.getItem("ts.history") || "[]") as string[]);
    } catch {
      setHistory([]);
    }
  }, [applyConfig]);

  // 事件订阅：实时树 / 完成
  // 注意：scan-progress 高频（120ms）事件不进 context，由顶部进度条组件独立订阅，
  // 避免 120ms 一次的全 app 重渲染拖慢扫描期间表格的实时更新。
  useEffect(() => {
    const offT = Events.On("tree-sync", (e) => {
      // bindings 事件负载字段为 nullable，映射为内部 TreeSync
      const list: TreeSync[] = (Array.isArray(e.data) ? e.data : []).map((s) => ({
        node: s.node ?? (({ key: "", name: "", isDir: false, hasError: false, skipped: false, size: 0, allocated: 0, itemCount: 0, fileCount: 0, ext: "", hasChildren: false } as unknown) as NodeDTO),
        children: (s.children || []).filter((c) => c != null),
      }));
      if (list.length) setRootNode((prev) => mergeSyncIntoTree(prev, list));
    });
    const offD = Events.On("scan-done", (e: { data: ScanDone }) => {
      setScanDone(e.data);
      if (e.data.error) {
        setStatus("cancelled");
        return;
      }
      setStatus("done");
      const key = e.data.rootKey;
      setTarget(key);
      // 重新拉根层（此时后端已 finalize，数值精确，覆盖实时构建的树）
      ScanService.GetChildren(key)
        .then((dto: any) => {
          totalsRef.current.set(key, dto);
          setTotals(pickTotals(dto));
          setLayerKey(key);
          const node = {
            key,
            name: key,
            isDir: true,
            hasError: false,
            skipped: false,
            size: dto.totalSize,
            allocated: dto.totalAllocated,
            itemCount: dto.totalItems,
            fileCount: dto.totalFiles,
            ext: "",
            hasChildren: (dto.children || []).length > 0,
            children: applyDefaultSort(dto.children || [], sortingRef.current),
          } as NodeDTO;
          setRootNode(node);
          setRoot(node);
          setExpandedKeys([key]);
          setSelected(null);
          setDirExtStats([]);
        })
        .catch(() => {});
    });
    return () => {
      offT();
      offD();
    };
  }, []);

  const startScan = useCallback(async (path: string) => {
    if (!path) return;
    setStatus("scanning");
    setScanDone(null);
    setRoot(null);
    setRootNode({
      key: path,
      name: path,
      isDir: true,
      hasError: false,
      skipped: false,
      size: 0,
      allocated: 0,
      itemCount: 0,
      fileCount: 0,
      ext: "",
      hasChildren: true,
      children: [],
    } as NodeDTO);
    totalsRef.current.clear();
    try {
      await ScanService.StartScan(path);
    } catch (err) {
      setStatus("idle");
      setRootNode(null);
      console.error(err);
    }
  }, []);

  const cancelScan = useCallback(() => {
    ScanService.CancelScan();
  }, []);

  const refreshLayer = useCallback(() => {
    if (!layerKey) return;
    ScanService.GetChildren(layerKey)
      .then((dto: any) => {
        totalsRef.current.set(layerKey, dto);
        setTotals(pickTotals(dto));
        const kids = applyDefaultSort(dto.children || [], sortingRef.current);
        setRootNode((prev) => (prev ? { ...prev, children: kids, hasChildren: kids.length > 0 } : prev));
      })
      .catch(() => {});
  }, [layerKey]);

  const expandNode = useCallback((parentKey: string): Promise<NodeDTO[]> => {
    return ScanService.GetChildren(parentKey).then((dto: any) => {
      totalsRef.current.set(parentKey, dto);
      const parentTotal = dto.totalSize || 0;
      return (dto.children || []).map((c) => ({ ...c, percent: parentTotal > 0 ? c.size / parentTotal : 0 }));
    });
  }, []);

  // 删除成功后从展示树摘除该节点（含整棵子树），并把子树体量从所有祖先与
// 层统计中扣减，避免下一次 GetChildren 又把“已删”数据带回来。
  const dropTreeItem = useCallback((key: string) => {
    setDeletedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    setRootNode((prev) => {
      if (!prev) return prev;
      const findSub = (list: NodeDTO[], k: string): NodeDTO | null => {
        for (const n of list) {
          if (n.key === k) return n;
          if (n.children) {
            const r = findSub(n.children, k);
            if (r) return r;
          }
        }
        return null;
      };
      const sub = findSub(prev.children ?? [], key);
      if (!sub) return prev;
      const dSize = sub.size, dAlloc = sub.allocated, dItems = sub.itemCount, dFiles = sub.fileCount;

      const copy: NodeDTO = { ...prev, children: prev.children ? [...prev.children] : undefined };
      // 返回 true 表示「在 n 的直接子层找到了 key」：该层的 size 等需扣减，但不再继续向祖先扣（由递归返回处处理）
      const deco = (n: NodeDTO): boolean => {
        if (!n.children) return false;
        const i = n.children.findIndex((c) => c.key === key);
        if (i >= 0) {
          n.children.splice(i, 1);
          n.size -= dSize; n.allocated -= dAlloc; n.itemCount -= dItems; n.fileCount -= dFiles;
          return true;
        }
        for (const c of n.children) {
          if (deco(c)) {
            n.size -= dSize; n.allocated -= dAlloc; n.itemCount -= dItems; n.fileCount -= dFiles;
            return true;
          }
        }
        return false;
      };
      if (copy.children) {
        const i = copy.children.findIndex((c) => c.key === key);
        if (i >= 0) {
          copy.children.splice(i, 1);
          copy.size -= dSize; copy.allocated -= dAlloc; copy.itemCount -= dItems; copy.fileCount -= dFiles;
        } else {
          for (const c of copy.children) {
            if (deco(c)) {
              copy.size -= dSize; copy.allocated -= dAlloc; copy.itemCount -= dItems; copy.fileCount -= dFiles;
              break;
            }
          }
        }
      }
      setTotals((t) =>
        t ? { ...t, totalSize: t.totalSize - dSize, totalAllocated: t.totalAllocated - dAlloc, totalItems: t.totalItems - dItems, totalFiles: t.totalFiles - dFiles } : t
      );
      return copy;
    });
  }, []);

  // 展开时把后端返回的子项就地挂到 rootNode 树上（mutate，避免深拷贝大层）
  const patchChildren = useCallback((parentKey: string, children: NodeDTO[]) => {
    const parentTotal = totalsRef.current.get(parentKey)?.totalSize || 0;
    const kids = children.map((c) => ({ ...c, percent: parentTotal > 0 ? c.size / parentTotal : 0 }));
    setRootNode((prev) => {
      if (!prev) return prev;
      const decorate = (list: NodeDTO[]): boolean => {
        for (const r of list) {
          if (r.key === parentKey) {
            r.children = kids;
            return true;
          }
          if (r.children && decorate(r.children)) return true;
        }
        return false;
      };
      const copy: NodeDTO = { ...prev, children: prev.children ? [...prev.children] : undefined };
      if (copy.children) decorate(copy.children);
      return copy;
    });
  }, []);

  const reloadSide = useCallback(async () => {
    const key = selected && selected.isDir ? selected.key : "";
    try {
      const list = (await ScanService.GetDirExtStats(key)) as ExtStat[];
      setDirExtStats(list || []);
    } catch {
      setDirExtStats([]);
    }
  }, [selected]);

  const reloadTopFiles = useCallback(async () => {
    try {
      const list = (await ScanService.GetTopFiles()) as TopFile[];
      setTopFiles(list || []);
    } catch {
      setTopFiles([]);
    }
  }, []);

  const saveConfig = useCallback(async (c: Config) => {
    applyConfig(c);
    try {
      await ConfigService.SetConfig(c);
    } catch (err) {
      console.error(err);
    }
    // 主题即时生效
    const md = c.theme === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : c.theme;
    setMode(md === "light" ? "light" : "dark");
  }, [applyConfig]);

  // 初始主题
  useEffect(() => {
    const md = config.theme === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : config.theme;
    setMode(md === "light" ? "light" : "dark");
  }, []);

  const t = useMemo(() => makeT(lang), [lang]);
  const ft = useMemo(() => makeFt(lang), [lang]);

  const value = useMemo<AppState>(
    () => ({
      config,
      setConfig: applyConfig,
      saveConfig,
      mode,
      drives,
      target,
      setTarget,
      history,
      status,
      scanDone,
      startScan,
      cancelScan,
      root,
      rows: rootNode?.children ?? [],
      totals,
      layerKey,
      refreshLayer,
      selected,
      select: (n) => {
        setSelected(n);
        if (n && n.isDir) {
          setView("tree");
        }
      },
      expandedKeys,
      setExpandedKeys,
      loadChildren: expandNode,
      patchChildren,
      dropTreeItem,
      searchText,
      setSearchText,
      dirExtStats,
      topFiles,
      deletedKeys,
      reloadSide,
      reloadTopFiles,
      view,
      setView,
      lang,
      setLang,
      t,
      ft,
      presetKey,
      setPreset,
      preset,
    }),
    [config, mode, drives, target, history, status, scanDone, root, rootNode, totals, layerKey, selected, expandedKeys, searchText, dirExtStats, topFiles, deletedKeys, view, lang, presetKey, preset, applyConfig, saveConfig, startScan, cancelScan, refreshLayer, reloadSide, reloadTopFiles, expandNode, patchChildren, dropTreeItem, setLang, setPreset]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function pickTotals(dto: ChildrenDTO): LayerTotals {
  return {
    totalSize: dto.totalSize,
    totalAllocated: dto.totalAllocated,
    totalItems: dto.totalItems,
    totalFiles: dto.totalFiles,
    parentKey: dto.parentKey,
  };
}

// 把扫描中推送的目录更新按 key 合并进 rootNode。从根节点自身开始向下合并
// （根目录的 update 也要生效，否则初始树永远是空壳）。后端保证父目录在
// 其子目录之前完成同步，因此 key 一定能沿树找到；对已展开过的旧节点保留
// 其 children，避免丢掉用户在实时树里展开的子树。只有命中的分支重建引用。
function mergeSyncIntoTree(root: NodeDTO | null, updates: TreeSync[]): NodeDTO | null {
  if (!root) return root;
  const upMap = new Map<string, TreeSync>();
  for (const u of updates) {
    if (u && u.node) upMap.set(u.node.key, u);
  }
  if (upMap.size === 0) return root;

  const apply = (node: NodeDTO): NodeDTO => {
    const upd = upMap.get(node.key);
    let n = upd ? mergeNode(node, upd) : node;
    let changed = upd != null;
    if (n.children && n.children.length) {
      const kids = n.children.map(apply);
      for (let i = 0; i < kids.length; i++) {
        if (kids[i] !== n.children[i]) {
          changed = true;
          break;
        }
      }
      if (changed) n = { ...n, children: kids };
    }
    return changed ? n : node;
  };
  return apply(root);
}

function mergeNode(prev: NodeDTO, upd: TreeSync): NodeDTO {
  const merged: NodeDTO = { ...prev, ...upd.node };
  if (upd.children.length) {
    const oldKids = prev.children;
    if (oldKids && oldKids.length) {
      const map = new Map(oldKids.map((c) => [c.key, c]));
      for (const c of upd.children) {
        const existing = map.get(c.key);
        map.set(c.key, existing && existing.children ? existing : c);
      }
      merged.children = [...map.values()];
    } else {
      merged.children = upd.children;
    }
  }
  return merged;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used within AppStateProvider");
  return ctx;
}