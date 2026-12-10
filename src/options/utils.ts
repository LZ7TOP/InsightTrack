import { AppSettings, DomainStats, PageVisitRecord } from '../storage/types'
import { getDateOffsetStr, getLocalDateStr } from '../storage/db'
import { formatDurationMs, formatTimestamp as fmtTimestamp } from '../lib/format'
import { getDomainCategory, CATEGORY_MAP } from '../lib/categories'

// Re-export for backward compatibility
export { formatDurationMs as formatMs, fmtTimestamp as formatTimestamp }

// 所有 Tab 页面共用的类型定义
export type TabType = 'overview' | 'site_list' | 'site_detail' | 'compare' | 'about' | 'settings'

// 网站列表项
export interface SiteListItem {
  domain: string
  title: string
  openTimeMs: number
  activeTimeMs: number
  visits: number
  urlCount: number
  focusRate: number
}

// 域名聚合原始映射
export interface DomainAggregation {
  title: string
  open: number
  active: number
  visits: number
  urls: Set<string>
}

// 从日志列表构建域名聚合映射
export function buildDomainMap(
  logs: { domain: string; title: string; openTimeMs: number; activeTimeMs: number; url: string }[],
  cleanDomain: (d: string) => string,
): Record<string, DomainAggregation> {
  const domainMap: Record<string, DomainAggregation> = {}

  logs.forEach((log) => {
    const domainKey = cleanDomain(log.domain)
    if (!domainMap[domainKey]) {
      domainMap[domainKey] = {
        title: log.title || domainKey,
        open: 0,
        active: 0,
        visits: 0,
        urls: new Set(),
      }
    }
    domainMap[domainKey].open += log.openTimeMs
    domainMap[domainKey].active += log.activeTimeMs
    domainMap[domainKey].visits += 1
    domainMap[domainKey].urls.add(log.url)

    if (log.title && log.title !== domainKey && log.title !== log.domain) {
      domainMap[domainKey].title = log.title
    }
  })

  return domainMap
}

// 从域名聚合映射构建完整网站列表
export function buildSiteList(domainMap: Record<string, DomainAggregation>): SiteListItem[] {
  return Object.entries(domainMap).map(([domain, stats]) => {
    const focusRate =
      stats.open > 0 ? Math.min(100, Math.round((stats.active / stats.open) * 100)) : 0
    return {
      domain,
      title: stats.title,
      openTimeMs: stats.open,
      activeTimeMs: stats.active,
      visits: stats.visits,
      urlCount: stats.urls.size,
      focusRate,
    }
  })
}

// 从完整网站列表构建排行统计
export function buildDomainStatsList(siteList: SiteListItem[]): DomainStats[] {
  return siteList
    .map((s) => ({
      domain: s.domain,
      openTimeMs: s.openTimeMs,
      activeTimeMs: s.activeTimeMs,
      lastVisited: Date.now(),
    }))
    .sort((a, b) => b.activeTimeMs - a.activeTimeMs)
}

export interface DailyHeatmapCell {
  date: string
  activeTimeMs: number
  openTimeMs: number
  level: 0 | 1 | 2 | 3 | 4
}

export interface DailyHeatmapSummary {
  cells: DailyHeatmapCell[]
  streakDays: number
  activeDays: number
  maxDayActiveMs: number
}

// 生成最近 N 天（默认 30 天）专注热力图矩阵及连续活跃天数
export function computeDailyHeatmap(
  logs: Pick<PageVisitRecord, 'date' | 'activeTimeMs' | 'openTimeMs'>[],
  days = 30,
  endDateStr: string = getLocalDateStr(),
): DailyHeatmapSummary {
  const dailyMap = new Map<string, { activeTimeMs: number; openTimeMs: number }>()
  for (const log of logs) {
    const entry = dailyMap.get(log.date) || { activeTimeMs: 0, openTimeMs: 0 }
    entry.activeTimeMs += log.activeTimeMs
    entry.openTimeMs += log.openTimeMs
    dailyMap.set(log.date, entry)
  }

  const dates: string[] = []
  for (let i = days - 1; i >= 0; i--) {
    dates.push(getDateOffsetStr(endDateStr, -i))
  }

  let maxDayActiveMs = 0
  let activeDays = 0
  for (const d of dates) {
    const val = dailyMap.get(d)?.activeTimeMs || 0
    if (val > 0) activeDays++
    if (val > maxDayActiveMs) maxDayActiveMs = val
  }

  const cells: DailyHeatmapCell[] = dates.map((date) => {
    const data = dailyMap.get(date) || { activeTimeMs: 0, openTimeMs: 0 }
    let level: 0 | 1 | 2 | 3 | 4 = 0
    if (data.activeTimeMs > 0 && maxDayActiveMs > 0) {
      const ratio = data.activeTimeMs / maxDayActiveMs
      if (ratio >= 0.75) level = 4
      else if (ratio >= 0.5) level = 3
      else if (ratio >= 0.25) level = 2
      else level = 1
    }
    return {
      date,
      activeTimeMs: data.activeTimeMs,
      openTimeMs: data.openTimeMs,
      level,
    }
  })

  // 从今天起往回连续活跃天数（若今天尚未产生记录，允许从昨天起算当前连续 streak）
  let streakDays = 0
  let idx = cells.length - 1
  if (idx >= 0 && cells[idx].activeTimeMs === 0) {
    idx--
  }
  while (idx >= 0 && cells[idx].activeTimeMs > 0) {
    streakDays++
    idx--
  }

  return {
    cells,
    streakDays,
    activeDays,
    maxDayActiveMs,
  }
}

// 计算相对上一周期的百分比变化；上期为 0 且本期 > 0 时返回 null（代表新增）
export function computeDeltaPercent(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? null : 0
  }
  return Math.round(((current - previous) / previous) * 100)
}

export interface OverviewInsights {
  peakHour: number | null
  peakHourMs: number
  topSiteDomain: string | null
  topSiteCategoryLabel: string | null
  topDistractingDomain: string | null
  topDistractingMs: number
}

// 提炼概览页自动智能洞察摘要
export function computeOverviewInsights(
  logs: Pick<PageVisitRecord, 'hour' | 'activeTimeMs'>[],
  domainStatsList: DomainStats[],
  customCategories?: AppSettings['domainCategories'],
): OverviewInsights {
  const hourBuckets = new Array(24).fill(0)
  for (const l of logs) {
    if (l.hour >= 0 && l.hour < 24) {
      hourBuckets[l.hour] += l.activeTimeMs
    }
  }

  let peakHour: number | null = null
  let peakHourMs = 0
  hourBuckets.forEach((ms, hr) => {
    if (ms > peakHourMs) {
      peakHourMs = ms
      peakHour = hr
    }
  })

  const topSite = domainStatsList[0]
  const topCatId = topSite ? getDomainCategory(topSite.domain, customCategories) : null

  const distractingSite = domainStatsList.find((d) => {
    const cat = getDomainCategory(d.domain, customCategories)
    return cat === 'entertainment' || cat === 'social' || cat === 'shopping'
  })

  return {
    peakHour,
    peakHourMs,
    topSiteDomain: topSite ? topSite.domain : null,
    topSiteCategoryLabel: topCatId ? CATEGORY_MAP[topCatId].label : null,
    topDistractingDomain: distractingSite ? distractingSite.domain : null,
    topDistractingMs: distractingSite ? distractingSite.activeTimeMs : 0,
  }
}
