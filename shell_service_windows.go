//go:build windows

package main

import (
	"os/exec"
	"sort"

	"golang.org/x/sys/windows"
)

// GetDrives 返回本机可用盘符列表，如 ["C:", "D:", "E:"]。
func (s *ShellService) GetDrives() []string {
	mask, err := windows.GetLogicalDrives()
	if err != nil {
		return []string{}
	}
	drives := make([]string, 0, 26)
	for i := 0; i < 26; i++ {
		if mask&(1<<uint(i)) != 0 {
			drives = append(drives, string(rune('A'+i))+":")
		}
	}
	sort.Strings(drives)
	return drives
}

// OpenInExplorer 在资源管理器中定位并选中指定路径。
func (s *ShellService) OpenInExplorer(path string) error {
	return exec.Command("explorer.exe", "/select,"+path).Start()
}

// OpenPath 用系统默认关联打开路径（目录或文件）。
func (s *ShellService) OpenPath(path string) error {
	return exec.Command("explorer.exe", path).Start()
}
