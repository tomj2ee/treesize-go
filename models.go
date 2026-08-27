package main

import "sync/atomic"

// scanResult 是一次扫描的输出汇总。
type scanResult struct {
	root *Node
	done bool // false 表示被取消
}

// Node 是内存树中的一个节点：可以是文件，也可以是目录。
// Size      —— 逻辑大小（目录为子树内所有文件的字节数之和）
// Allocated —— 磁盘实际占用（目录为子树聚合值）
// ItemCount —— 递归子项总数（文件为 1，目录不含自身）
// FileCount —— 递归文件数（目录聚合）
type Node struct {
	Key       string  `json:"key"`  // 完整路径，全局唯一
	Name      string  `json:"name"` // 文件名或目录名
	IsDir     bool    `json:"isDir"`
	HasError  bool    `json:"hasError"` // 读取失败（无权限等）
	Skipped   bool    `json:"skipped"`  // 被跳过统计的目录（系统保留等）
	Size      int64   `json:"size"`
	Allocated int64   `json:"allocated"`
	ItemCount int64   `json:"itemCount"`
	FileCount int64   `json:"fileCount"`
	Ext       string  `json:"ext"` // 文件扩展名（含点，小写）
	Children  []*Node `json:"-"`
	parent    *Node   // 非序列化

	depth  int         // 距扫描根目录的层级（0=根），枚举时写入
	synced atomic.Bool // 该目录已枚举完成并做了即时聚合，子树可直接读取
}

// TreeSync 是扫描中实时推送的单个目录更新：节点自身 + 其直接子项，
// 前端据此增量构建正在生长的树。Size 等为当时已扫到的部分（非最终值）。
type TreeSync struct {
	Node     *NodeDTO   `json:"node"`
	Children []*NodeDTO `json:"children"`
}

// NodeDTO 是发送给前端的裁剪版本，不含 children（前端按需懒加载）。
type NodeDTO struct {
	Key         string `json:"key"`
	Name        string `json:"name"`
	IsDir       bool   `json:"isDir"`
	HasError    bool   `json:"hasError"`
	Skipped     bool   `json:"skipped"`
	Size        int64  `json:"size"`
	Allocated   int64  `json:"allocated"`
	ItemCount   int64  `json:"itemCount"`
	FileCount   int64  `json:"fileCount"`
	Ext         string `json:"ext"`
	HasChildren bool   `json:"hasChildren"`
}

func (n *Node) toDTO() *NodeDTO {
	return &NodeDTO{
		Key:         n.Key,
		Name:        n.Name,
		IsDir:       n.IsDir,
		HasError:    n.HasError,
		Skipped:     n.Skipped,
		Size:        n.Size,
		Allocated:   n.Allocated,
		ItemCount:   n.ItemCount,
		FileCount:   n.FileCount,
		Ext:         n.Ext,
		HasChildren: n.IsDir && len(n.Children) > 0,
	}
}

// ChildrenDTO 是某一层的完整返回：该层的 children + 便于前端计算百分比的总量。
type ChildrenDTO struct {
	Key        string     `json:"key"`
	TotalSize  int64      `json:"totalSize"`
	TotalAlloc int64      `json:"totalAllocated"`
	TotalItems int64      `json:"totalItems"`
	TotalFiles int64      `json:"totalFiles"`
	ParentKey  string     `json:"parentKey"`
	Children   []*NodeDTO `json:"children"`
}

func childrenDTO(node *Node) *ChildrenDTO {
	if node == nil {
		return &ChildrenDTO{Children: []*NodeDTO{}}
	}
	dto := &ChildrenDTO{
		Key:        node.Key,
		TotalSize:  node.Size,
		TotalAlloc: node.Allocated,
		TotalItems: node.ItemCount,
		TotalFiles: node.FileCount,
		Children:   make([]*NodeDTO, 0, len(node.Children)),
	}
	if node.parent != nil {
		dto.ParentKey = node.parent.Key
	}
	for _, c := range node.Children {
		dto.Children = append(dto.Children, c.toDTO())
	}
	return dto
}

// ExtStat 是扩展名聚合统计结果。
type ExtStat struct {
	Ext       string `json:"ext"`
	Count     int64  `json:"count"`
	Size      int64  `json:"size"`
	Allocated int64  `json:"allocated"`
}

// TopFile 是全局最大文件列表中的一项。
type TopFile struct {
	Path      string `json:"path"`
	Name      string `json:"name"`
	Ext       string `json:"ext"`
	Size      int64  `json:"size"`
	Allocated int64  `json:"allocated"`
}

// ScanProgress 扫描进度事件负载。
type ScanProgress struct {
	ScannedFiles int64  `json:"scannedFiles"`
	CurrentPath  string `json:"currentPath"`
	SizeSoFar    int64  `json:"sizeSoFar"`
}

// ScanDone 扫描完成事件负载。
type ScanDone struct {
	RootKey    string `json:"rootKey"`
	TotalSize  int64  `json:"totalSize"`
	TotalAlloc int64  `json:"totalAllocated"`
	TotalFiles int64  `json:"totalFiles"`
	TotalDirs  int64  `json:"totalDirs"`
	DurationMs int64  `json:"durationMs"`
	Error      string `json:"error"`
}
