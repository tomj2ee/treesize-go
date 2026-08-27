//go:build !windows

package main

import (
	"os"
	"syscall"

	"golang.org/x/sys/unix"
)

// fileAllocationSize 通过 stat().st_blocks 获取真实磁盘占用：
// Linux 与 macOS 均返回 512 字节块数，正确处理稀疏文件。
func fileAllocationSize(path string) (int64, bool) {
	fi, err := os.Stat(path)
	if err != nil {
		return 0, false
	}
	if st, ok := fi.Sys().(*syscall.Stat_t); ok && st.Blocks > 0 {
		return st.Blocks * 512, true
	}
	return fi.Size(), false
}

// clusterSizeFor 通过 statfs 获取文件系统块大小（用于估算模式）。
func clusterSizeFor(root string) (uint32, bool) {
	var st unix.Statfs_t
	if err := unix.Statfs(root, &st); err != nil {
		return 0, false
	}
	bsize := int64(st.Bsize)
	if bsize <= 0 {
		return 0, false
	}
	return uint32(bsize), true
}

// volumeRootOf 在 Unix 上总是根目录 "/"。
func volumeRootOf(path string) string {
	return "/"
}
