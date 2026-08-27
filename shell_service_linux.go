//go:build linux

package main

import "os/exec"

// GetDrives 无盘符概念，返回空（前端切换为手动路径输入）。
func (s *ShellService) GetDrives() []string {
	return []string{}
}

// OpenPath 用 xdg-open 按系统默认关联打开路径。
func (s *ShellService) OpenPath(path string) error {
	return exec.Command("xdg-open", path).Start()
}

// OpenInExplorer Linux 下尽力在文件管理器中定位：
// 优先 dolphin/nautilus 的参数化选中，退化为打开所在目录。
func (s *ShellService) OpenInExplorer(path string) error {
	if cmd := exec.Command("dolphin", "--select", path); existsInPATH("dolphin") {
		return cmd.Start()
	}
	if cmd := exec.Command("nautilus", "--select", path); existsInPATH("nautilus") {
		return cmd.Start()
	}
	return exec.Command("xdg-open", dirOf(path)).Start()
}

func existsInPATH(name string) bool {
	_, err := exec.LookPath(name)
	return err == nil
}

func dirOf(path string) string {
	for i := len(path) - 1; i >= 0; i-- {
		if path[i] == '/' {
			if i == 0 {
				return "/"
			}
			return path[:i]
		}
	}
	return "/"
}
