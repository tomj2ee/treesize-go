import type { Config } from "./types";

// 与 Go 端 defaultConfig 保持一致；后端启动时会覆盖为持久化配置。
export const defaultConfig: Config = {
  unitBase: "1024",
  decimals: 1,
  defaultSort: "size",
  defaultOrder: "desc",
  showSize: true,
  showAllocated: true,
  showPercent: true,
  showItems: true,
  density: "compact",
  theme: "light",
  skipDirs: ["$recycle.bin", "system volume information", "windows.old"],
  followSymlinks: false,
  workers: 16,
  exactAlloc: true,
  itemsMode: "recursive",
  topFilesCount: 200,
  enableDelete: true,
};