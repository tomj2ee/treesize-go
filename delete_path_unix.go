//go:build !windows

package main

// DeletePath 递归删除文件/目录（非 Windows 平台无回收站，直接永久删除）。
// 删除大目录时先统计文件数，再逐文件删除，通过 `delete-progress` /
// `delete-done` 事件向前端上报进度（前端显示进度条）。
func (s *ShellService) DeletePath(path string) error {
	if err := deleteRecursiveWithProgress(path, func(p DeleteProgress) {
		if s.emit != nil {
			s.emit("delete-progress", p)
		}
	}); err != nil {
		if s.emit != nil {
			s.emit("delete-done", DeleteDone{Key: path, Error: err.Error()})
		}
		return err
	}
	if s.emit != nil {
		s.emit("delete-done", DeleteDone{Key: path})
	}
	return nil
}
