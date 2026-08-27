//go:build windows

package main

import (
	"path/filepath"
	"strings"
	"unsafe"

	"golang.org/x/sys/windows"
)

// FILE_STANDARD_INFO 对应 Win32 FILE_STANDARD_INFO，含文件真实磁盘占用。
// x/sys 未提供该结构，按 SDK 布局手写。
type FILE_STANDARD_INFO struct {
	AllocationSize int64 // 实际占用字节数
	EndOfFile      int64 // 逻辑大小
	NumberOfLinks  uint32
	DeletePending  byte
	Directory      byte
}

// fileAllocationSize 通过 GetFileInformationByHandleEx(FileStandardInfo)
// 获取真实磁盘占用（AllocationSize），与资源管理器"占用空间"一致，
// 正确处理稀疏文件与压缩 NTFS 文件。
func fileAllocationSize(path string) (int64, bool) {
	ptr, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return 0, false
	}
	h, err := windows.CreateFile(
		ptr,
		0,
		windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE,
		nil,
		windows.OPEN_EXISTING,
		windows.FILE_FLAG_BACKUP_SEMANTICS, // 允许打开目录
		0,
	)
	if err != nil {
		return 0, false
	}
	defer windows.CloseHandle(h)
	var info FILE_STANDARD_INFO
	err = windows.GetFileInformationByHandleEx(
		h,
		windows.FileStandardInfo,
		(*byte)(unsafe.Pointer(&info)),
		uint32(unsafe.Sizeof(info)),
	)
	if err != nil {
		return 0, false
	}
	return info.AllocationSize, true
}

// procGetDiskFreeSpace: kernel32.GetDiskFreeSpaceW 未在 x/sys 绑定，用 lazy DLL 调用。
// （kernel32 仅导出 GetDiskFreeSpaceA / GetDiskFreeSpaceW，无无后缀版本。）
var procGetDiskFreeSpace = windows.NewLazySystemDLL("kernel32.dll").NewProc("GetDiskFreeSpaceW")

// clusterSizeFor 返回 root（形如 "C:\"）所在卷的簇大小（字节）。
func clusterSizeFor(root string) (uint32, bool) {
	ptr, err := windows.UTF16PtrFromString(root)
	if err != nil {
		return 0, false
	}
	var spc, bps, free, total uint32
	r1, _, _ := procGetDiskFreeSpace.Call(
		uintptr(unsafe.Pointer(ptr)),
		uintptr(unsafe.Pointer(&spc)),
		uintptr(unsafe.Pointer(&bps)),
		uintptr(unsafe.Pointer(&free)),
		uintptr(unsafe.Pointer(&total)),
	)
	if r1 == 0 || spc == 0 || bps == 0 {
		return 0, false
	}
	return spc * bps, true
}

// volumeRootOf 解析卷根（如 "C:\"、"\\server\share\"）。
func volumeRootOf(path string) string {
	vol := filepath.VolumeName(path)
	if vol == "" {
		return ""
	}
	if strings.HasPrefix(vol, `\\`) {
		return vol + `\`
	}
	return vol + `\`
}
