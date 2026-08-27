# TreeSize Go — Disk Space Analyzer

A DuckDisk-style disk space analysis tool built with **Go + Wails3 + React(TS) + Ant Design**.
All data is packed into a single "information-dense" tree table: each row shows **logical Size**, **Allocated Space**, **Parent %**, and **recursive Item Counts** at the same time, together with **file type statistics** and a global **Top-K biggest files** list — sort, compare, and hunt down space hogs in seconds.

## Screenshots

![Main UI](imgs/1.png)

![Type statistics & sidebar](imgs/2.png)

![File type donut chart](imgs/3.png)

**📬 Contact Us**

![Contact Us](imgs/6.png)

> [!TIP]
> 💬 Running into issues or have feature ideas? Feel free to reach out — your feedback makes TreeSize Go even better!

## Features

- **Tree table main view** (antd Table, lazy-loading on expand)
  - Columns: folder/file name (with extension icon), size, allocated space, parent %, item count
  - Inline micro bar chart per row; double-click a row to open its folder, right-click menu (open / show in explorer / copy path)
- **Type statistics**: sidebar aggregates usage by extension (globally or for the currently selected folder)
- **Biggest files**: Top-K list maintained streaming during the scan (click to locate in the file explorer)
- **Global charts**: Top-12 folder share bars + type-grouped donut chart (SVG)
- **Settings center** (persisted config stored in the user config directory)
  - Unit base 1024/1000, decimal places, row density, default sort
  - Column visibility toggles; skip-directory pattern; concurrency level; exact-usage vs cluster estimate; item count semantics; Top-K size; theme (dark / light / follow system)
- **Cross-platform**: Windows / macOS / Linux (allocated size uses `GetFileInformationByHandleEx(FileStandardInfo)` on Windows, `st_blocks×512` on Unix; cluster size is fetched per-platform)

## Build

Prerequisites: Go 1.25+, Node.js 20+, Wails3 CLI (`go install github.com/wailsapp/wails/v3/cmd/wails3@latest`, CLI at `$(go env GOPATH)/bin`).

```bash
# Production build (output: bin/treesize-go.exe)
PATH="$PATH:$(go env GOPATH)/bin" && wails3 build

# Development mode (hot reload)
wails3 dev
```

Full GUI linking must be done on the corresponding platform (build macOS on macOS, Linux on Linux or with a matching Docker cross toolchain).

## Headless CLI Scan (debugging / automation)

The app supports `-scan <path>` headless mode: scans once using the current config, outputs a JSON summary (root node with full tree, type aggregation, Top-K) and exits without opening a window.

```bash
bin/treesize-go -scan "C:\Users" > result.json
```

## Project structure

- `main.go` — app entry; `-scan` headless mode entry
- `scanner.go` — concurrent scanner: fixed worker pool + task queue (stage 1 concurrent enumeration, stage 2 bottom-up aggregation), streaming Top-K and extension aggregation
- `scan_service.go` / `config_service.go` / `topfiles.go` — Wails3 services and config persistence
- `disk_alloc_{windows,unix,common}.go` — cross-platform disk allocated-size accounting
- `shell_service_{windows,darwin,linux}.go` — drive enumeration and file-explorer integration
- `frontend/` — React + TS + Antd frontend