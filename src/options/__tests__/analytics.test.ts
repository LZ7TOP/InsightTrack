import { describe, expect, it } from 'vitest'
import { getLastNDaysRange, getPreviousDateRange } from '../../storage/db'
import { calculateCategoryAnalytics } from '../../lib/categories'
import { computeDailyHeatmap, computeDeltaPercent, computeOverviewInsights } from '../utils'

describe('date range helpers', () => {
  it('computes single-day and multi-day previous date ranges', () => {
    expect(getPreviousDateRange('2026-12-10', '2026-12-10')).toEqual({
      prevStart: '2026-12-09',
      prevEnd: '2026-12-09',
    })
    expect(getPreviousDateRange('2026-12-04', '2026-12-10')).toEqual({
      prevStart: '2026-11-27',
      prevEnd: '2026-12-03',
    })
  })

  it('computes inclusive last N days range', () => {
    expect(getLastNDaysRange(7, '2026-12-10')).toEqual({
      start: '2026-12-04',
      end: '2026-12-10',
    })
  })
})

describe('computeDailyHeatmap', () => {
  it('builds 30 cells and calculates streakDays properly', () => {
    const summary = computeDailyHeatmap(
      [
        { date: '2026-12-08', activeTimeMs: 100_000, openTimeMs: 120_000 },
        { date: '2026-12-09', activeTimeMs: 200_000, openTimeMs: 220_000 },
        { date: '2026-12-10', activeTimeMs: 400_000, openTimeMs: 450_000 },
      ],
      30,
      '2026-12-10',
    )
    expect(summary.cells).toHaveLength(30)
    expect(summary.activeDays).toBe(3)
    expect(summary.streakDays).toBe(3)
    expect(summary.cells[29].level).toBe(4)
  })
})

describe('computeDeltaPercent & computeOverviewInsights', () => {
  it('handles delta calculation including zero baseline', () => {
    expect(computeDeltaPercent(100, 0)).toBeNull()
    expect(computeDeltaPercent(0, 0)).toBe(0)
    expect(computeDeltaPercent(150, 100)).toBe(50)
    expect(computeDeltaPercent(75, 100)).toBe(-25)
  })

  it('extracts peak hour, top site, and top distracting domain', () => {
    const stats = [
      { domain: 'github.com', activeTimeMs: 120_000, openTimeMs: 140_000, lastVisited: 1 },
      { domain: 'bilibili.com', activeTimeMs: 30_000, openTimeMs: 40_000, lastVisited: 1 },
    ]
    calculateCategoryAnalytics(stats)
    const insights = computeOverviewInsights(
      [
        { hour: 9, activeTimeMs: 20_000 },
        { hour: 15, activeTimeMs: 130_000 },
      ],
      stats,
    )
    expect(insights.peakHour).toBe(15)
    expect(insights.peakHourMs).toBe(130_000)
    expect(insights.topSiteDomain).toBe('github.com')
    expect(insights.topSiteCategoryLabel).toBe('工作开发')
    expect(insights.topDistractingDomain).toBe('bilibili.com')
  })
})
