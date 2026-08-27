package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/wailsapp/wails/v3/pkg/application"
)

//go:embed all:frontend/dist
var assets embed.FS

func init() {
	// 注册事件，绑定生成器会为这些事件提供强类型前端 API。
	application.RegisterEvent[ScanProgress]("scan-progress")
	application.RegisterEvent[ScanDone]("scan-done")
	application.RegisterEvent[string]("scan-start")
	application.RegisterEvent[[]TreeSync]("tree-sync")
	application.RegisterEvent[DeleteProgress]("delete-progress")
	application.RegisterEvent[DeleteDone]("delete-done")
}

func main() {
	// 无头模式：treesize-go -scan <路径>，输出 JSON 汇总后退出（用于命令行/自动化验证）。
	if len(os.Args) >= 3 && os.Args[1] == "-scan" {
		runHeadlessScan(os.Args[2])
		return
	}

	var app *application.App
	emitFn := func(name string, data any) {
		if app != nil {
			app.Event.Emit(name, data)
		}
	}

	scanSvc := NewScanService(emitFn)

	app = application.New(application.Options{
		Name:        "treesize-go",
		Description: "TreeSize Go — 磁盘空间 / 目录大小分析工具",
		Services: []application.Service{
			application.NewService(scanSvc),
			application.NewService(configSvc),
			application.NewService(NewShellService(emitFn)),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:            "TreeSize Go — 磁盘空间分析",
		Width:            1100,
		Height:           720,
		MinWidth:         920,
		MinHeight:        600,
		BackgroundColour: application.NewRGB(13, 17, 23),
		URL:              "/",
		// 去掉系统标题栏，改用前端自绘标题栏（拖动、双击最大化、最小化/最大化/关闭按钮
		// 由 Wails 的 --wails-non-client-region hit-test 链路处理）。
		// macOS 上会保留原生 AppKit 边框与系统红黄绿按钮（位于左上角）。
		Frameless: true,
		Windows: application.WindowsWindow{
			// 用 DirectComposition 方式托管 WebView2，让前端上报的 non-client
			// region（caption/minimize/maximize/close）参与原生 hit-test，
			// 否则自绘标题栏无法拖动、按钮点击无效。
			WebView2CompositionHosting: true,
		},
		// 360 守护风格：默认窗口紧凑，开机即小窗口
	})

	err := app.Run()
	if err != nil {
		log.Fatal(err)
	}
}

// runHeadlessScan 命令行扫描入口：读取当前配置启动一次性扫描，打印 JSON 后退出。
func runHeadlessScan(path string) {
	cfg := configSvc.GetConfig()
	sc := newScanner(scanOptions{
		workers:        cfg.Workers,
		skipDirs:       cfg.SkipDirs,
		followSymlinks: cfg.FollowSymlinks,
		exactAlloc:     cfg.ExactAlloc,
	})
	sc.topK = newTopK(cfg.TopFilesCount)

	begin := time.Now()
	res := sc.start(path)
	elapsed := time.Since(begin)

	out := struct {
		Path     string    `json:"path"`
		Done     bool      `json:"done"`
		Duration string    `json:"duration"`
		Root     *dumpNode `json:"root"`
		Ext      []ExtStat `json:"ext"`
		TopFiles []TopFile `json:"topFiles"`
	}{
		Path:     path,
		Done:     res.done,
		Duration: elapsed.String(),
		Ext:      sc.sortedExtStats(),
		TopFiles: sc.topK.List(),
	}
	if res.root != nil {
		out.Root = toDump(res.root)
	}

	b, err := json.MarshalIndent(out, "", "  ")
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(string(b))
}

// dumpNode 是 headless 输出的完整树节点（Node.Children 上有 json:"-" 跳过，需单独转换）。
type dumpNode struct {
	Key       string      `json:"key"`
	Name      string      `json:"name"`
	IsDir     bool        `json:"isDir"`
	HasError  bool        `json:"hasError"`
	Skipped   bool        `json:"skipped"`
	Size      int64       `json:"size"`
	Allocated int64       `json:"allocated"`
	ItemCount int64       `json:"itemCount"`
	FileCount int64       `json:"fileCount"`
	Ext       string      `json:"ext"`
	Children  []*dumpNode `json:"children,omitempty"`
}

func toDump(n *Node) *dumpNode {
	d := &dumpNode{
		Key:       n.Key,
		Name:      n.Name,
		IsDir:     n.IsDir,
		HasError:  n.HasError,
		Skipped:   n.Skipped,
		Size:      n.Size,
		Allocated: n.Allocated,
		ItemCount: n.ItemCount,
		FileCount: n.FileCount,
		Ext:       n.Ext,
	}
	if n.IsDir && len(n.Children) > 0 {
		d.Children = make([]*dumpNode, 0, len(n.Children))
		for _, c := range n.Children {
			d.Children = append(d.Children, toDump(c))
		}
	}
	return d
}
