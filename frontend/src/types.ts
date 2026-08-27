// 前端数据模型（与后端 Go struct 对应，避免直接依赖生成的 JS 绑定类型）

export interface NodeDTO {
  key: string;
  name: string;
  isDir: boolean;
  hasError: boolean;
  skipped: boolean;
  size: number;
  allocated: number;
  itemCount: number;
  fileCount: number;
  ext: string;
  hasChildren: boolean;
  percent?: number; // 占父目录大小的比例（前端计算填充）
  /// 树形展开时后端加载的直接子项（前端运行时填充）
  children?: NodeDTO[];
}

export interface ChildrenDTO {
  key: string;
  totalSize: number;
  totalAllocated: number;
  totalItems: number;
  totalFiles: number;
  parentKey: string;
  children: NodeDTO[];
}

export interface ExtStat {
  ext: string;
  count: number;
  size: number;
  allocated: number;
}

export interface TopFile {
  path: string;
  name: string;
  ext: string;
  size: number;
  allocated: number;
}

export interface Config {
  unitBase: string; // "1024" | "1000"
  decimals: number;
  defaultSort: string; // name|size|allocated|items|percent
  defaultOrder: string; // asc|desc
  showSize: boolean;
  showAllocated: boolean;
  showPercent: boolean;
  showItems: boolean;
  density: string; // compact|comfortable
  theme: string; // dark|light|system
  skipDirs: string[];
  followSymlinks: boolean;
  workers: number;
  exactAlloc: boolean;
  itemsMode: string; // recursive|direct
  topFilesCount: number;
  enableDelete: boolean;
}

export interface ScanProgress {
  scannedFiles: number;
  currentPath: string;
  sizeSoFar: number;
}

export interface ScanDone {
  rootKey: string;
  totalSize: number;
  totalAllocated: number;
  totalFiles: number;
  totalDirs: number;
  durationMs: number;
  error: string;
}

// 扫描中实时推送的单个目录更新（边扫描边构建的树）
export interface TreeSync {
  node: NodeDTO;
  children: NodeDTO[];
}

// 非 Windows 平台自实现删除时的事件负载
export interface DeleteProgress {
  total: number;
  done: number;
  stage: string; // "counting" | "deleting"
  current: string; // 正在删除的路径
}

export interface DeleteDone {
  key: string;
  error?: string;
}

export type ViewKey = "tree" | "topfiles" | "global";

export type LayerTotals = {
  totalSize: number;
  totalAllocated: number;
  totalItems: number;
  totalFiles: number;
  parentKey: string;
};