package main

import (
	"os"
	"path/filepath"
	"time"
)

// DeleteProgress 是删除进度事件负载（非 Windows 平台自实现删除时上报）。
type DeleteProgress struct {
	Total   int64  `json:"total"`   // 预计待删文件数（0 表示未知）
	Done    int64  `json:"done"`    // 已删除文件数
	Stage   string `json:"stage"`   // "counting" | "deleting"
	Current string `json:"current"` // 正在删除的路径
}

// DeleteDone 是删除完成事件负载。
type DeleteDone struct {
	Key   string `json:"key"`
	Error string `json:"error"`
}

// deleteRecursiveWithProgress 递归永久删除 path。先统计文件总数作为进度基准，
// 再逐个删除文件并定期（80ms 节流）上报进度，目录骨架最后清除。
// 单个文件场景直接删除并上报一次完成，不产生任何中间进度。
func deleteRecursiveWithProgress(path string, emit func(p DeleteProgress)) error {
	info, err := os.Lstat(path)
	if err != nil {
		return err
	}
	// 单文件：删除 + 上报一次完成即返回。
	if !info.IsDir() {
		if err := os.Remove(path); err != nil {
			return err
		}
		if emit != nil {
			emit(DeleteProgress{Total: 1, Done: 1, Current: path})
		}
		return nil
	}

	// 阶段 1：统计待删文件数（目录骨架不计，最后整棵 RemoveAll 清除）。
	var total int64
	_ = filepath.WalkDir(path, func(p string, d os.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			total++
		}
		return nil
	})
	if emit != nil {
		emit(DeleteProgress{Total: total, Stage: "counting"})
	}

	// 阶段 2：逐个删除文件并上报进度。
	var done int64
	var firstErr error
	lastNotify := time.Now()
	notify := func(current string) {
		if emit == nil {
			return
		}
		if done < total && time.Since(lastNotify) < 80*time.Millisecond {
			return
		}
		lastNotify = time.Now()
		emit(DeleteProgress{Total: total, Done: done, Stage: "deleting", Current: current})
	}
	_ = filepath.WalkDir(path, func(p string, d os.DirEntry, err error) error {
		if err != nil {
			return nil // 权限等问题跳过单个文件，避免一处失败终止全部删除
		}
		if d.IsDir() {
			return nil
		}
		if err := os.Remove(p); err != nil && firstErr == nil {
			firstErr = err
		}
		done++
		notify(p)
		return nil
	})
	if done >= total {
		notify("")
	}

	// 阶段 3：清除剩余目录骨架（文件已删光，空目录删除非常快）。
	if err := os.RemoveAll(path); err != nil && firstErr == nil {
		firstErr = err
	}
	if emit != nil {
		emit(DeleteProgress{Total: total, Done: done, Stage: "deleting"})
	}
	return firstErr
}
