package main

// estimateAllocation 在无法获得真实占用（或关闭精确模式）时，
// 按簇大小向上取整估算磁盘占用空间。
func estimateAllocation(size int64, cluster uint32) int64 {
	if size <= 0 {
		return 0
	}
	if cluster == 0 {
		return size
	}
	c := int64(cluster)
	return (size + c - 1) / c * c
}
