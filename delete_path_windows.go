//go:build windows

package main

import (
	"fmt"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

// SFILEOPSTRUCT 相关常量（见 Shlobj.h）
const (
	foDelete          = 0x0003
	fofAllowUndo      = 0x0040 // 允许撤销 => 进回收站
	fofNoConfirmation = 0x0010
	fofSilent         = 0x0004
	fofNoErrorUI      = 0x0400
)

type shfileopstruct struct {
	hwnd                  uintptr
	wFunc                 uint32
	pFrom                 *uint16
	pTo                   *uint16
	fFlags                uint16
	fAnyOperationsAborted int32
	hNameMappings         uintptr
	lpszProgressTitle     *uint16
}

var procSHFileOperationW = syscall.NewLazyDLL("shell32.dll").NewProc("SHFileOperationW")

// DeletePath 将文件/目录移入回收站（FOF_ALLOWUNDO，可撤销），失败返回错误。
// 移除 fofSilent/fofNoErrorUI：当待删项较多时 Windows 会显示原生的删除
// 进度框（含进度与正在删除的文件名），大目录删除不再“无反馈地卡住”。
func (s *ShellService) DeletePath(path string) error {
	// pFrom 需以双空字符（UTF-16）结尾
	u16 := utf16.Encode([]rune(path + "\x00"))
	u16 = append(u16, 0)
	// 进度框标题（UTF-16，双空结尾）
	title := utf16.Encode([]rune("TreeSize Go — 正在删除"))
	title = append(title, 0)
	op := shfileopstruct{
		wFunc: foDelete,
		pFrom: &u16[0],
		// fofNoConfirmation 仍保留：不做「永久删除」二次确认，维持可撤销回收站语义。
		fFlags:            fofAllowUndo | fofNoConfirmation,
		lpszProgressTitle: &title[0],
	}
	r, _, _ := procSHFileOperationW.Call(uintptr(unsafe.Pointer(&op)), 0, 0)
	if uintptr(r) != 0 {
		return fmt.Errorf("删除失败（Win32 错误 %d）", uint32(uintptr(r)))
	}
	return nil
}
