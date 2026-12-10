import { describe, expect, it } from 'vitest'
import { calculateCategoryAnalytics, getDomainCategory, getSiteLimitMinutes } from '../categories'

describe('getDomainCategory', () => {
  it('resolves built-in domains and subdomain fallbacks accurately', () => {
    expect(getDomainCategory('github.com')).toBe('work')
    expect(getDomainCategory('gist.github.com')).toBe('work')
    expect(getDomainCategory('juejin.cn')).toBe('study')
    expect(getDomainCategory('chatgpt.com')).toBe('tools')
    expect(getDomainCategory('bilibili.com')).toBe('entertainment')
    expect(getDomainCategory('unknown-site.xyz')).toBe('other')
  })

  it('gives priority to custom domain overrides', () => {
    const custom = { 'bilibili.com': 'study' as const, 'internal.corp': 'work' as const }
    expect(getDomainCategory('www.bilibili.com', custom)).toBe('study')
    expect(getDomainCategory('docs.internal.corp', custom)).toBe('work')
  })
})

describe('getSiteLimitMinutes', () => {
  it('returns configured daily minutes for exact or parent domain', () => {
    const limits = { 'bilibili.com': 30, 'douyin.com': 20 }
    expect(getSiteLimitMinutes('www.bilibili.com', limits)).toBe(30)
    expect(getSiteLimitMinutes('live.bilibili.com', limits)).toBe(30)
    expect(getSiteLimitMinutes('github.com', limits)).toBeNull()
  })
})

describe('calculateCategoryAnalytics', () => {
  it('computes productivity score and category breakdown', () => {
    const analytics = calculateCategoryAnalytics([
      { domain: 'github.com', activeTimeMs: 60_000, openTimeMs: 70_000, lastVisited: 1 },
      { domain: 'bilibili.com', activeTimeMs: 40_000, openTimeMs: 50_000, lastVisited: 1 },
    ])

    // (60_000 * 1 + 40_000 * 0) / 100_000 = 60
    expect(analytics.productivityScore).toBe(60)
    expect(analytics.productiveMs).toBe(60_000)
    expect(analytics.distractingMs).toBe(40_000)
    expect(analytics.breakdown[0].category.id).toBe('work')
    expect(analytics.breakdown[0].sharePercent).toBe(60)
    expect(analytics.breakdown[1].category.id).toBe('entertainment')
    expect(analytics.breakdown[1].sharePercent).toBe(40)
  })
})
