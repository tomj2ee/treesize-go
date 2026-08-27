package main

import (
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

// ScanService 是 Wails 前端的主服务：启停扫描、查询树节点、类型统计与 Top Files。
type ScanService struct {
	mu       sync.Mutex
	scanner  *Scanner
	root     *Node
	scanning bool
	topFiles *TopK // 扫描期间流式维护，结束后保留（不随 scanner 被置空而丢失）

	dirCache *dirExtCache

	emit func(name string, data any)
}

func NewScanService(emit func(name string, data any)) *ScanService {
	return &ScanService{
		dirCache: newDirExtCache(80),
		emit:     emit,
	}
}

// StartScan 对指定路径启动后台扫描。返回错误表示已在扫描或路径不可用。
func (s *ScanService) StartScan(path string) error {
	s.mu.Lock()
	if s.scanning {
		s.mu.Unlock()
		return errBusyScanning
	}
	s.scanning = true
	cfg := configNow()
	s.mu.Unlock()

	sc := newScanner(scanOptions{
		workers:        cfg.Workers,
		skipDirs:       cfg.SkipDirs,
		followSymlinks: cfg.FollowSymlinks,
		exactAlloc:     cfg.ExactAlloc,
	})
	sc.topK = newTopK(cfg.TopFilesCount)
	sc.onProgress = func(p ScanProgress) {
		if s.emit != nil {
			s.emit("scan-progress", p)
		}
	}
	sc.onSync = func(list []TreeSync) {
		if s.emit != nil {
			s.emit("tree-sync", list)
		}
	}

	s.mu.Lock()
	s.scanner = sc
	s.topFiles = sc.topK
	s.mu.Unlock()

	emitEvent := s.emit
	if emitEvent != nil {
		emitEvent("scan-start", path)
	}

	go func() {
		begin := time.Now()
		res := sc.start(path)
		s.mu.Lock()
		s.scanner = nil
		s.scanning = false
		if res.root != nil {
			s.root = res.root
		}
		s.dirCache.clear()
		scanningErr := ""
		if !res.done {
			scanningErr = "用户取消"
		}
		s.mu.Unlock()

		if emitEvent == nil {
			return
		}
		done := ScanDone{
			RootKey:    path,
			DurationMs: time.Since(begin).Milliseconds(),
			Error:      scanningErr,
			TotalFiles: sc.stats.files,
			TotalDirs:  sc.stats.dirs,
		}
		if res.root != nil {
			done.TotalSize = res.root.Size
			done.TotalAlloc = res.root.Allocated
		}
		emitEvent("scan-done", done)
	}()
	return nil
}

// CancelScan 中止当前扫描。
func (s *ScanService) CancelScan() {
	s.mu.Lock()
	if s.scanner != nil {
		s.scanner.Cancel()
	}
	s.mu.Unlock()
}

// GetRoot 返回扫描根节点。
func (s *ScanService) GetRoot() NodeDTO {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.root == nil {
		return NodeDTO{}
	}
	return *s.root.toDTO()
}

// GetChildren 返回指定节点（默认根）的直接子项及父层汇总。
func (s *ScanService) GetChildren(key string) ChildrenDTO {
	s.mu.Lock()
	defer s.mu.Unlock()
	node := s.root
	if key != "" {
		node = findNode(s.root, key)
	}
	return *childrenDTO(node)
}

// GetDirExtStats 返回某目录子树内的扩展名聚合（带 FIFO 缓存）。
func (s *ScanService) GetDirExtStats(key string) []ExtStat {
	s.mu.Lock()
	root := s.root
	if root == nil {
		s.mu.Unlock()
		return []ExtStat{}
	}
	if key == "" {
		key = root.Key
	}
	if cached, ok := s.dirCache.get(key); ok {
		s.mu.Unlock()
		return cached
	}
	node := root
	if key != root.Key {
		node = findNode(root, key)
	}
	s.mu.Unlock()
	if node == nil {
		return []ExtStat{}
	}
	stats := aggregateExt(node)
	s.dirCache.put(key, stats)
	return stats
}

// GetGlobalExtStats 返回整棵扫描树的扩展名聚合。
func (s *ScanService) GetGlobalExtStats() []ExtStat {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.root == nil {
		return []ExtStat{}
	}
	return aggregateExt(s.root)
}

// GetTopFiles 返回全局最大文件 Top-K。扫描结束（scanner 已释放）后仍保留
// s.topFiles 引用，因此完成态也能查询到完整 Top-K。
func (s *ScanService) GetTopFiles() []TopFile {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.topFiles == nil {
		return []TopFile{}
	}
	return s.topFiles.List()
}

// ---------- 内部工具 ----------

var errBusyScanning = &serviceError{"已有扫描正在进行中"}

type serviceError struct{ msg string }

func (e *serviceError) Error() string { return e.msg }

// configNow 读取当前配置（App 级单例 ConfigurationService）。
func configNow() Config {
	return configSvc.GetConfig()
}

// findNode 沿路径逐层匹配找节点（避免为百万节点建全量索引）。
func findNode(root *Node, key string) *Node {
	if root == nil {
		return nil
	}
	if root.Key == key {
		return root
	}
	rel, err := filepath.Rel(root.Key, key)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return nil
	}
	parts := strings.Split(rel, string(filepath.Separator))
	node := root
	for _, p := range parts {
		var next *Node
		for _, c := range node.Children {
			if c.Name == p {
				next = c
				break
			}
		}
		if next == nil {
			return nil
		}
		node = next
	}
	return node
}

// aggregateExt 对子树做扩展名聚合，返回按大小降序的列表。
func aggregateExt(node *Node) []ExtStat {
	agg := make(map[string]*ExtStat)
	var walk func(n *Node)
	walk = func(n *Node) {
		if !n.IsDir {
			if !n.Skipped && n.ItemCount > 0 {
				es := agg[n.Ext]
				if es == nil {
					es = &ExtStat{Ext: n.Ext}
					agg[n.Ext] = es
				}
				es.Count++
				es.Size += n.Size
				es.Allocated += n.Allocated
			}
			return
		}
		for _, c := range n.Children {
			walk(c)
		}
	}
	walk(node)
	out := make([]ExtStat, 0, len(agg))
	for _, es := range agg {
		out = append(out, *es)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Size > out[j].Size })
	return out
}

// dirExtCache 目录级扩展名统计的 FIFO 缓存。
type dirExtCache struct {
	mu      sync.Mutex
	max     int
	entries map[string][]ExtStat
	order   []string
}

func newDirExtCache(max int) *dirExtCache {
	return &dirExtCache{max: max, entries: make(map[string][]ExtStat)}
}

func (c *dirExtCache) get(key string) ([]ExtStat, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	v, ok := c.entries[key]
	return v, ok
}

func (c *dirExtCache) put(key string, v []ExtStat) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if _, ok := c.entries[key]; !ok {
		c.order = append(c.order, key)
	}
	c.entries[key] = v
	if len(c.order) > c.max {
		evict := c.order[0]
		c.order = c.order[1:]
		delete(c.entries, evict)
	}
}

func (c *dirExtCache) clear() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.entries = make(map[string][]ExtStat)
	c.order = nil
}
