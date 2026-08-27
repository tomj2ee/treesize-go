package main

import (
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

// TestSyncEvents 验证：扫描中 onSync 会收到目录更新（实时树事件），
// 事件里目录聚合值包含已完成子子树的大小。
func TestSyncEvents(t *testing.T) {
	dir := t.TempDir()
	sub := filepath.Join(dir, "sub")
	if err := os.MkdirAll(sub, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(sub, "a.bin"), make([]byte, 2000), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "top.bin"), make([]byte, 500), 0o644); err != nil {
		t.Fatal(err)
	}

	sc := newScanner(scanOptions{workers: 4})
	var mu sync.Mutex
	var received []TreeSync
	sc.onSync = func(list []TreeSync) {
		mu.Lock()
		received = append(received, list...)
		mu.Unlock()
	}

	res := sc.start(dir)
	if !res.done {
		t.Fatal("scan did not complete")
	}

	deadline := time.Now().Add(2 * time.Second)
	for {
		mu.Lock()
		n := len(received)
		mu.Unlock()
		if n > 0 {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("no sync events received")
		}
		time.Sleep(10 * time.Millisecond)
	}

	foundSub := false
	mu.Lock()
	for _, s := range received {
		if s.Node.Name == "sub" {
			foundSub = true
			if s.Node.Size != 2000 {
				t.Fatalf("sub partial size = %d, want 2000", s.Node.Size)
			}
		}
	}
	mu.Unlock()
	if !foundSub {
		t.Fatal("sub directory was not pushed")
	}
}

// TestGetTopFilesAfterScan 验证：扫描完成（scanner 释放）后，
// GetTopFiles 仍能返回完整 Top-K，且按大小降序、首位为最大文件。
func TestGetTopFilesAfterScan(t *testing.T) {
	dir := t.TempDir()

	sizes := map[string]int64{"a.dat": 100, "b.dat": 2000, "c.dat": 300}
	for name, n := range sizes {
		p := filepath.Join(dir, name)
		if err := os.WriteFile(p, make([]byte, n), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	done := make(chan ScanDone, 1)
	svc := NewScanService(func(name string, data any) {
		if name == "scan-done" {
			if d, ok := data.(ScanDone); ok {
				done <- d
			}
		}
	})

	if err := svc.StartScan(dir); err != nil {
		t.Fatal(err)
	}

	select {
	case <-done:
	case <-time.After(30 * time.Second):
		t.Fatal("scan did not complete in time")
	}

	list := svc.GetTopFiles()
	if len(list) == 0 {
		t.Fatal("GetTopFiles returned empty after scan completed")
	}
	for i := 1; i < len(list); i++ {
		if list[i-1].Size < list[i].Size {
			t.Fatalf("not sorted desc: %d then %d", list[i-1].Size, list[i].Size)
		}
	}
	if list[0].Size != sizes["b.dat"] {
		t.Fatalf("largest = %d, want %d", list[0].Size, sizes["b.dat"])
	}
}
