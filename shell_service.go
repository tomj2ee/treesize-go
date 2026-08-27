package main

// ShellService 提供操作系统 Shell 集成。盘符、资源管理器等平台相关方法在
// shell_service_{windows,linux,darwin}.go 中实现；删除在 delete_path_*.go 中实现。
type ShellService struct {
	// emit 向前端发送 `delete-progress` / `delete-done` 事件。Windows 删除走系统
	// 进度框（SHFileOperationW），不发事件；非 Windows 平台自实现删除时使用。
	emit func(name string, data any)
}

// NewShellService 构造 ShellService 并注入事件发射器。
func NewShellService(emit func(name string, data any)) *ShellService {
	return &ShellService{emit: emit}
}
