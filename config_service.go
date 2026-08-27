package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
)

// Config 是应用的全部可配置项，持久化到用户配置目录。
type Config struct {
	UnitBase       string   `json:"unitBase"`     // "1024" | "1000"
	Decimals       int      `json:"decimals"`     // 字节格式化小数位
	DefaultSort    string   `json:"defaultSort"`  // columnId: name|size|allocated|items|percent
	DefaultOrder   string   `json:"defaultOrder"` // asc|desc
	ShowSize       bool     `json:"showSize"`
	ShowAllocated  bool     `json:"showAllocated"`
	ShowPercent    bool     `json:"showPercent"`
	ShowItems      bool     `json:"showItems"`
	Density        string   `json:"density"` // compact|comfortable
	Theme          string   `json:"theme"`   // dark|light|system
	SkipDirs       []string `json:"skipDirs"`
	FollowSymlinks bool     `json:"followSymlinks"`
	Workers        int      `json:"workers"`
	ExactAlloc     bool     `json:"exactAlloc"`
	ItemsMode      string   `json:"itemsMode"`     // recursive|direct
	TopFilesCount  int      `json:"topFilesCount"` // 100|200|500|1000
	EnableDelete   bool     `json:"enableDelete"`
}

func defaultConfig() Config {
	return Config{
		UnitBase:       "1024",
		Decimals:       1,
		DefaultSort:    "size",
		DefaultOrder:   "desc",
		ShowSize:       true,
		ShowAllocated:  true,
		ShowPercent:    true,
		ShowItems:      true,
		Density:        "compact",
		Theme:          "dark",
		SkipDirs:       []string{"$recycle.bin", "system volume information", "windows.old"},
		FollowSymlinks: false,
		Workers:        16,
		ExactAlloc:     true,
		ItemsMode:      "recursive",
		TopFilesCount:  200,
		EnableDelete:   true,
	}
}

// configSvc 是应用级单例配置服务，供扫描等服务读取选项。
var configSvc = NewConfigService()

// ConfigService 负责配置的读取、写入与磁盘持久化。
type ConfigService struct {
	mu   sync.Mutex
	cfg  Config
	path string
}

func NewConfigService() *ConfigService {
	cfg := defaultConfig()
	path := configFilePath()
	cs := &ConfigService{cfg: cfg, path: path}
	if data, err := os.ReadFile(path); err == nil {
		var raw map[string]json.RawMessage
		hasDeleteField := json.Unmarshal(data, &raw) == nil && raw["enableDelete"] != nil
		var loaded Config
		if json.Unmarshal(data, &loaded) == nil {
			// 旧配置文件没有 enableDelete 字段（默认 false 会隐藏全部删除按钮），
			// 视为「未设置」，用默认值 true 覆盖 —— 删除是用户明确使用的功能。
			if !hasDeleteField {
				loaded.EnableDelete = true
			}
			cs.cfg = mergeConfig(cfg, loaded)
		}
	}
	return cs
}

// GetConfig 返回当前配置副本。
func (c *ConfigService) GetConfig() Config {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.cfg
}

// SetConfig 保存新配置并持久化。
func (c *ConfigService) SetConfig(cc Config) (bool, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if cc.Workers < 1 {
		cc.Workers = 1
	}
	if cc.Workers > 64 {
		cc.Workers = 64
	}
	if cc.TopFilesCount < 10 {
		cc.TopFilesCount = 10
	}
	c.cfg = cc
	if err := persistConfig(c.path, cc); err != nil {
		return false, err
	}
	return true, nil
}

func configFilePath() string {
	dir, err := os.UserConfigDir()
	if err != nil {
		dir = "."
	}
	return filepath.Join(dir, "treesize-go", "config.json")
}

func persistConfig(path string, cfg Config) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(path, data, 0o644)
}

// mergeConfig 用加载值覆盖默认值，缺失字段保持默认（向前兼容新增配置项）。
func mergeConfig(def, loaded Config) Config {
	def.UnitBase = loaded.UnitBase
	def.Decimals = loaded.Decimals
	def.DefaultSort = loaded.DefaultSort
	def.DefaultOrder = loaded.DefaultOrder
	def.ShowSize = loaded.ShowSize
	def.ShowAllocated = loaded.ShowAllocated
	def.ShowPercent = loaded.ShowPercent
	def.ShowItems = loaded.ShowItems
	def.Density = loaded.Density
	def.Theme = loaded.Theme
	def.FollowSymlinks = loaded.FollowSymlinks
	def.Workers = loaded.Workers
	def.ExactAlloc = loaded.ExactAlloc
	def.ItemsMode = loaded.ItemsMode
	def.TopFilesCount = loaded.TopFilesCount
	def.EnableDelete = loaded.EnableDelete
	if loaded.SkipDirs != nil {
		def.SkipDirs = loaded.SkipDirs
	}
	return def
}
