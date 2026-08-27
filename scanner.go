package main

import (
	"context"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// scanOptions 是一次扫描的可调参数（读取自配置）。
type scanOptions struct {
	workers        int      // 并发遍历的目录上限
	skipDirs       []string // 跳过统计的目录名（系统保留如 Windows / AppData）
	followSymlinks bool     // 是否跟随符号链接 / junction（默认关闭防死循环）
	exactAlloc     bool     // 是否查询真实占用空间（关闭时按簇大小估算，更快）
}

// scanStats 原子进度状态。
type scanStats struct {
	files int64 // 已处理文件数
	size  int64 // 已处理文件逻辑大小合计
	dirs  int64 // 已完成目录数
}

// Scanner 并发目录扫描器：固定 worker 池 + 任务队列。
// 第一阶段并发枚举整棵文件树（只读目录、统计文件），第二阶段自底向上做聚合。
// 用 worker 池而不是「每目录一个递归 goroutine + 信号量」——递归模型里父 goroutine
// 持有信号量槽位等待子完成、子又在排队等槽位，槽位被"等待中的父"占满时必然死锁。
type Scanner struct {
	ctx        context.Context
	cancel     context.CancelFunc
	opts       scanOptions
	cluster    uint32
	hasCluster bool

	stats scanStats

	extMu  sync.Mutex
	extAgg map[string]*ExtStat
	topK   *TopK

	onProgress func(ScanProgress)
	onSync     func([]TreeSync) // 实时树增量推送（nil 表示不推送，如 headless）

	pubCh chan TreeSync // 队列满时直接背压（阻塞），不额外创建 goroutine
}

func newScanner(opts scanOptions) *Scanner {
	if opts.workers <= 0 {
		opts.workers = 8
	}
	ctx, cancel := context.WithCancel(context.Background())
	return &Scanner{
		ctx:    ctx,
		cancel: cancel,
		opts:   opts,
		extAgg: make(map[string]*ExtStat),
		topK:   newTopK(1000),
		pubCh:  make(chan TreeSync, 8192),
	}
}

// Cancel 中止扫描。
func (s *Scanner) Cancel() { s.cancel() }

// Done 是否已中止。
func (s *Scanner) Done() bool {
	select {
	case <-s.ctx.Done():
		return true
	default:
		return false
	}
}

// scanTask 是发往 worker 队列的任务：一个待展开（枚举）的目录节点。
type scanTask struct {
	node  *Node
	depth int // 距根目录层级（0=根），决定是否实时推送
}

// 实时树推送参数：只推送前 syncMaxDepth 层的目录（其余靠展开时懒加载），
// 单目录直接子项最多推送 syncChildrenCap 条，避免超大目录刷爆 WebView。
const (
	syncMaxDepth    = 6
	syncChildrenCap = 512
)

// start 并发枚举整棵树并聚合，返回根节点与是否正常完成。
func (s *Scanner) start(rootPath string) scanResult {
	if vol := volumeRootOf(rootPath); vol != "" {
		if c, ok := clusterSizeFor(vol); ok {
			s.cluster, s.hasCluster = c, true
		}
	}

	root := &Node{Key: rootPath, Name: rootPath, IsDir: true}

	// ---- 进度节流：每 120ms 汇总一次发往前端（枚举开始前启动） ----
	done := make(chan struct{})
	if s.onProgress != nil {
		go func() {
			ticker := time.NewTicker(120 * time.Millisecond)
			defer ticker.Stop()
			for {
				select {
				case <-done:
					return
				case <-ticker.C:
					s.onProgress(ScanProgress{
						ScannedFiles: atomic.LoadInt64(&s.stats.files),
						CurrentPath:  s.currentDir(),
						SizeSoFar:    atomic.LoadInt64(&s.stats.size),
					})
				}
			}
		}()
	}

	// ---- 实时树推送：每 150ms 合并一批目录更新发往前端 ----
	if s.onSync != nil {
		go func() {
			ticker := time.NewTicker(150 * time.Millisecond)
			defer ticker.Stop()
			batch := make([]TreeSync, 0, 128)
			// flush 把批次拷贝成独立 slice 交付：wails 事件通道是异步队列，
			// onSync 同步返回后本 goroutine 会立刻复写 batch 底层数组，
			// 编码 goroutine 若拿到同一数组就会产生数据竞态 / reflect 越界 panic。
			flush := func() {
				if len(batch) == 0 {
					return
				}
				out := append(make([]TreeSync, 0, len(batch)), batch...)
				s.onSync(out)
				batch = batch[:0]
			}
			drain := func() {
				for {
					select {
					case t := <-s.pubCh:
						batch = append(batch, t)
						if len(batch) >= 64 {
							flush()
						}
						continue
					default:
						flush()
						return
					}
				}
			}
			for {
				select {
				case <-done:
					drain()
					return
				case <-ticker.C:
					drain()
				}
			}
		}()
	}

	// ---- 阶段一：并发枚举 ----
	// 终止协议：active 记录「已产生、尚未被消费完成」的任务数。
	// 任务在入队**之前**先原子 +1，消费完成后再 -1；计数归零（意味着
	// 队列已空、无在途任务）时由最后一个消费者关闭 doneCh，workers 收
	// 到后全部退出。该协议保证入队发送只发生在计数 > 0 期间，不会出现
	// 「发送与队列关闭」的竞态，也不会出现 worker 全部阻塞发送。
	queue := make(chan scanTask, 4096)
	doneCh := make(chan struct{})
	var active int64
	var once sync.Once
	var workerWG sync.WaitGroup

	s.addTask(queue, &active, scanTask{node: root, depth: 0})
	for i := 0; i < s.opts.workers; i++ {
		workerWG.Add(1)
		go func() {
			defer workerWG.Done()
			for {
				select {
				case t := <-queue:
					s.enumerate(t, queue, &active)
					if atomic.AddInt64(&active, -1) == 0 {
						once.Do(func() { close(doneCh) })
						return
					}
				case <-doneCh:
					return
				}
			}
		}()
	}
	workerWG.Wait()
	close(done)

	ok := !s.Done()

	// ---- 阶段二：自底向上聚合 ----
	if ok {
		s.finalize(root)
	}
	return scanResult{root: root, done: ok}
}

var currentPath = &atomic.Value{}

func (s *Scanner) currentDir() string {
	v := currentPath.Load()
	if v == nil {
		return ""
	}
	return v.(string)
}

// addTask 往队列投放一个目录任务：先原子 +1（保证该任务计入 active，
// doneCh 不会在此期间被关闭），再尝试非阻塞入队；队列满时另起 goroutine
// 递送——注意此时 active>0，doneCh 尚未关闭，因此那一次发送不会撞上 close。
func (s *Scanner) addTask(queue chan scanTask, active *int64, t scanTask) {
	atomic.AddInt64(active, 1)
	select {
	case queue <- t:
	default:
		go func() { queue <- t }()
	}
}

// enumerate 展开一个目录：读条目、统计文件、向队列追加子目录任务。
// 不等待任何子目录的完成——聚合放在 finalize 阶段统一做，因此不存在
// 「父等子、子等槽位」的死锁循环。当前目录枚举完后立即做一次即时聚合
// 并（可选）推送到前端，实现「边扫描边显示」。
func (s *Scanner) enumerate(t scanTask, queue chan scanTask, active *int64) {
	node := t.node
	if s.Done() {
		return
	}
	defer atomic.AddInt64(&s.stats.dirs, 1)
	node.depth = t.depth
	currentPath.Store(node.Key)

	entries, err := os.ReadDir(node.Key)
	if err != nil {
		node.HasError = true
		return
	}

	children := make([]*Node, 0, len(entries))
	for _, e := range entries {
		if s.Done() {
			break
		}
		name := e.Name()
		full := filepath.Join(node.Key, name)

		if e.Type()&fs.ModeSymlink != 0 && !s.opts.followSymlinks {
			// 符号链接 / junction：默认忽略（防死循环），仍在树中显示并标 Skipped
			children = append(children, &Node{
				Key: full, Name: name, IsDir: e.IsDir(), Skipped: true, Ext: filepath.Ext(name),
			})
			atomic.AddInt64(&s.stats.files, 1)
			continue
		}

		if e.IsDir() {
			child := &Node{Key: full, Name: name, IsDir: true}
			child.parent = node
			if s.shouldSkip(name) {
				child.Skipped = true
				children = append(children, child)
				continue
			}
			children = append(children, child)
			s.addTask(queue, active, scanTask{node: child, depth: t.depth + 1})
			continue
		}

		// 普通文件
		child := s.statFile(full, name, e)
		children = append(children, child)
		atomic.AddInt64(&s.stats.files, 1)
		atomic.AddInt64(&s.stats.size, child.Size)
	}
	node.Children = children
	s.syncNode(node)
}

// syncNode 对「已枚举完成」的目录做一次即时聚合（文件精确、已完成的子树
// 计入，尚未枚举的后代暂为 0），并把该目录及其直接子项推送到前端实时树。
// 该节点聚合值（Size 等）随后由其父节点的 syncNode 读取；用 atomic.Store
// 保证写入对其他 worker 立即可见。最终精确值由 finalize 阶段统一计算。
func (s *Scanner) syncNode(node *Node) {
	var size, alloc, items, files int64
	for _, c := range node.Children {
		if c.IsDir {
			if c.Skipped {
				continue // 跳过目录不参与聚合（与 finalize 一致）
			}
			if c.synced.Load() {
				size += c.Size
				alloc += c.Allocated
				items += 1 + c.ItemCount
				files += c.FileCount
			}
			// 尚未枚举完成的子目录：当前不占位，父值只含已扫部分
		} else {
			size += c.Size
			alloc += c.Allocated
			items += 1
			files += 1
		}
	}
	node.Size = size
	node.Allocated = alloc
	node.ItemCount = items
	node.FileCount = files
	node.synced.Store(true)

	// 根节点（depth=0）也要推送：否则前端初始树只有空壳，永远长不出子项。
	if s.onSync == nil || s.Done() || node.depth > syncMaxDepth {
		return
	}
	sync := TreeSync{Node: node.toDTO(), Children: make([]*NodeDTO, 0, len(node.Children))}
	for _, c := range node.Children {
		sync.Children = append(sync.Children, c.toDTO())
		if len(sync.Children) >= syncChildrenCap {
			break
		}
	}
	s.pubCh <- sync // 直接入队；publisher 持续消费，队列满时背压暂缓
}

// finalize 后序遍历聚合：先聚合所有子目录，再把子节点尺寸累加进当前节点。
func (s *Scanner) finalize(node *Node) {
	if !node.IsDir || node.Skipped {
		return
	}
	for _, c := range node.Children {
		if c.IsDir {
			s.finalize(c)
		}
	}
	var sumSize, sumAlloc, sumItems, sumFiles int64
	for _, c := range node.Children {
		sumSize += c.Size
		sumAlloc += c.Allocated
		sumFiles += c.FileCount
		if c.IsDir {
			// 目录子项计入 1 个「项目」，其下层项目见 c.ItemCount
			sumItems += 1 + c.ItemCount
		} else {
			sumItems += 1
		}
	}
	node.Size = sumSize
	node.Allocated = sumAlloc
	node.ItemCount = sumItems
	node.FileCount = sumFiles
}

// statFile 统计单个文件并流入 Top-K / 扩展名聚合。
func (s *Scanner) statFile(full, name string, e fs.DirEntry) *Node {
	child := &Node{Key: full, Name: name}
	child.Ext = strings.ToLower(strings.TrimPrefix(filepath.Ext(name), "."))
	fi, err := e.Info()
	var size int64
	if err == nil {
		size = fi.Size()
	}
	child.Size = size
	if s.opts.exactAlloc {
		if a, ok := fileAllocationSize(full); ok {
			child.Allocated = a
		} else {
			child.Allocated = estimateAllocation(size, s.cluster)
		}
	} else {
		child.Allocated = estimateAllocation(size, s.cluster)
	}
	child.ItemCount = 1
	child.FileCount = 1

	s.extMu.Lock()
	es := s.extAgg[child.Ext]
	if es == nil {
		es = &ExtStat{Ext: child.Ext}
		s.extAgg[child.Ext] = es
	}
	es.Count++
	es.Size += child.Size
	es.Allocated += child.Allocated
	s.extMu.Unlock()

	s.topK.Add(TopFile{
		Path:      full,
		Name:      name,
		Ext:       child.Ext,
		Size:      child.Size,
		Allocated: child.Allocated,
	})
	return child
}

// shouldSkip 目录名是否命中跳过白名单。
func (s *Scanner) shouldSkip(name string) bool {
	if len(s.opts.skipDirs) == 0 {
		return false
	}
	n := strings.ToLower(name)
	for _, d := range s.opts.skipDirs {
		if n == strings.ToLower(d) {
			return true
		}
	}
	return false
}

// sortedExtStats 从聚合 map 生成按 Size 降序的列表。
func (s *Scanner) sortedExtStats() []ExtStat {
	s.extMu.Lock()
	defer s.extMu.Unlock()
	out := make([]ExtStat, 0, len(s.extAgg))
	for _, es := range s.extAgg {
		out = append(out, *es)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Size > out[j].Size })
	return out
}
