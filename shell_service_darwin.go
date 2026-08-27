//go:build darwin

package main

import "os/exec"

// GetDrives 在 Unix 上无盘符概念，返回空（前端切换为手动路径输入）。
func (s *ShellService) GetDrives() []string {
	return []string{}
}

// OpenInExplorer 在 Finder 中定位并选中路径。
func (s *ShellService) OpenInExplorer(path string) error {
	return exec.Command("open", "-R", path).Start()
}

// OpenPath 用系统默认关联打开路径（目录或文件）。
func (s *ShellService) OpenPath(path string) error {
	return exec.Command("open", path).Start()
}
