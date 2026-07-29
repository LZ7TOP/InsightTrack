// 格式化毫秒时间为可读中文文本
export function formatDurationMs(ms: number): string {
  if (!ms || ms <= 0) return '0秒'
  const totalSec = Math.floor(ms / 1000)
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60

  if (hours > 0) return `${hours}小时 ${mins}分`
  if (mins > 0) return `${mins}分 ${secs}秒`
  return `${secs}秒`
}

// 格式化时间戳为 HH:MM:SS
export function formatTimestamp(ts: number): string {
  if (!ts) return '--:--:--'
  const d = new Date(ts)
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const seconds = String(d.getSeconds()).padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}
