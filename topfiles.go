package main

import (
	"container/heap"
	"sort"
	"sync"
)

// topFileHeap 是 size 的最小堆（堆顶为当前最小项），用于维护 Top-K。
type topFileHeap []TopFile

func (h topFileHeap) Len() int            { return len(h) }
func (h topFileHeap) Less(i, j int) bool  { return h[i].Size < h[j].Size }
func (h topFileHeap) Swap(i, j int)       { h[i], h[j] = h[j], h[i] }
func (h *topFileHeap) Push(x interface{}) { *h = append(*h, x.(TopFile)) }
func (h *topFileHeap) Pop() interface{} {
	old := *h
	n := len(old)
	item := old[n-1]
	*h = old[:n-1]
	return item
}

// TopK 流式维护全局最大的 N 个文件，扫描时 O(logN) 增量，空间固定 N。
type TopK struct {
	cap int
	mu  sync.Mutex
	h   topFileHeap
}

func newTopK(cap int) *TopK {
	if cap <= 0 {
		cap = 100
	}
	return &TopK{cap: cap, h: make(topFileHeap, 0, cap)}
}

func (k *TopK) Add(f TopFile) {
	k.mu.Lock()
	defer k.mu.Unlock()
	if len(k.h) < k.cap {
		heap.Push(&k.h, f)
		return
	}
	// 堆顶是最小项：若新文件更大则替换堆顶并下沉
	if f.Size > k.h[0].Size {
		k.h[0] = f
		heap.Fix(&k.h, 0)
	}
}

// List 返回按 Size 降序排列的 Top-K 副本。
func (k *TopK) List() []TopFile {
	k.mu.Lock()
	defer k.mu.Unlock()
	out := make([]TopFile, len(k.h))
	copy(out, k.h)
	sort.Slice(out, func(i, j int) bool { return out[i].Size > out[j].Size })
	return out
}

func (k *TopK) Len() int {
	k.mu.Lock()
	defer k.mu.Unlock()
	return len(k.h)
}
