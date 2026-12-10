import { describe, expect, it } from 'vitest'
import { formatDurationMs, formatTimestamp } from '../format'

describe('formatDurationMs', () => {
  it('handles zero, negative, and sub-second durations', () => {
    expect(formatDurationMs(0)).toBe('0秒')
    expect(formatDurationMs(-1000)).toBe('0秒')
    expect(formatDurationMs(999)).toBe('0秒')
  })

  it('formats seconds, minutes, and hours cleanly', () => {
    expect(formatDurationMs(15_000)).toBe('15秒')
    expect(formatDurationMs(65_000)).toBe('1分 5秒')
    expect(formatDurationMs(3_661_000)).toBe('1小时 1分')
  })
})

describe('formatTimestamp', () => {
  it('returns fallback for falsy timestamp', () => {
    expect(formatTimestamp(0)).toBe('--:--:--')
  })

  it('formats valid timestamp as HH:MM:SS', () => {
    const sample = new Date(2026, 6, 29, 9, 5, 3).getTime()
    expect(formatTimestamp(sample)).toBe('09:05:03')
  })
})
