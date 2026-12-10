import type { EChartsCoreOption } from 'echarts/core'
import { DomainStats } from '../storage/types'
import { escapeHtml } from '../lib/sanitize'
import { CategoryBreakdownItem } from '../lib/categories'
import { DomainAggregation, formatMs } from './utils'

export interface ComparisonItem extends DomainStats {
  value: number
}

interface ComparisonChartParams {
  items: ComparisonItem[]
  domainMap: Record<string, DomainAggregation>
  domainDetailsMap: Record<string, DomainStats>
  seriesName: string
  barColor: string | Record<string, unknown>
  isDark: boolean
}

function getTooltipSurfaceStyle(isDark: boolean) {
  return {
    backgroundColor: isDark ? '#0F172A' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    extraCssText: `box-shadow: 0 8px 24px ${isDark ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.1)'}; border-radius: 14px; padding: 12px 14px;`,
  }
}

function buildTooltipIcons(isDark: boolean) {
  return {
    globe: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${isDark ? '#60A5FA' : '#2563EB'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle;"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
    activity: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${isDark ? '#60A5FA' : '#2563EB'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle;"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
    clock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${isDark ? '#94A3B8' : '#64748B'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    pause: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${isDark ? '#64748B' : '#94A3B8'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle;"><circle cx="12" cy="12" r="10"/><line x1="10" y1="15" x2="10" y2="9"/><line x1="14" y1="15" x2="14" y2="9"/></svg>`,
    zap: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${isDark ? '#F97316' : '#BC4800'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle;"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  }
}

export function createSiteComparisonChartOption({
  items,
  domainMap,
  domainDetailsMap,
  seriesName,
  barColor,
  isDark,
}: ComparisonChartParams): EChartsCoreOption {
  const icons = buildTooltipIcons(isDark)
  const yLabels = items.map((d) => (domainMap[d.domain] && domainMap[d.domain].title) || d.domain)
  const values = items.map((d) => d.value)
  const surface = getTooltipSurfaceStyle(isDark)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      ...surface,
      axisPointer: { type: 'shadow' },
      formatter: (params: unknown) => {
        const list = params as { dataIndex: number; name: string; value: number }[]
        const p = list[0]
        if (!p) return ''
        const item = items[p.dataIndex]
        const domain = item ? item.domain : p.name
        const title = (domainMap[domain] && domainMap[domain].title) || domain
        const safeTitle = escapeHtml(title)
        const safeDomain = escapeHtml(domain)
        const detail = domainDetailsMap[domain] ||
          item || {
            activeTimeMs: p.value,
            openTimeMs: p.value,
          }
        const activeMs = detail.activeTimeMs || 0
        const openMs = detail.openTimeMs || 0
        const idleMs = Math.max(0, openMs - activeMs)
        const rate = openMs > 0 ? Math.round((activeMs / openMs) * 100) : 0

        return `<div style="font-weight: bold; font-size: 13px; margin-bottom: 2px; color: ${isDark ? '#F8FAFC' : '#0F172A'}; display: flex; align-items: center; gap: 6px;">
          ${icons.globe} <span>${safeTitle}</span>
        </div>
        <div style="font-size: 11px; color: ${isDark ? '#94A3B8' : '#64748B'}; margin-bottom: 8px; border-bottom: 1px solid ${isDark ? '#334155' : '#E2E8F0'}; padding-bottom: 6px; font-family: monospace; padding-left: 20px;">
          ${safeDomain} · 点击下钻详情
        </div>
        <div style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; min-width: 195px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="color: ${isDark ? '#60A5FA' : '#2563EB'}; font-weight: 600; display: flex; align-items: center; gap: 4px;">${icons.activity} 实际活跃时间</span>
            <b style="color: ${isDark ? '#F8FAFC' : '#0F172A'}; font-family: monospace;">${formatMs(activeMs)}</b>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="color: ${isDark ? '#94A3B8' : '#64748B'}; font-weight: 600; display: flex; align-items: center; gap: 4px;">${icons.clock} 页面驻留总时长</span>
            <b style="color: ${isDark ? '#F8FAFC' : '#0F172A'}; font-family: monospace;">${formatMs(openMs)}</b>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="color: ${isDark ? '#64748B' : '#94A3B8'}; font-weight: 600; display: flex; align-items: center; gap: 4px;">${icons.pause} 挂机/后台时长</span>
            <b style="color: ${isDark ? '#F8FAFC' : '#0F172A'}; font-family: monospace;">${formatMs(idleMs)}</b>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 2px; padding-top: 4px; border-top: 1px dashed ${isDark ? '#334155' : '#E2E8F0'};">
            <span style="color: ${isDark ? '#F97316' : '#BC4800'}; font-weight: 600; display: flex; align-items: center; gap: 4px;">${icons.zap} 专注率</span>
            <b style="color: ${isDark ? '#F97316' : '#BC4800'}; font-family: monospace;">${rate}%</b>
          </div>
        </div>`
      },
    },
    grid: { left: '2%', right: '16%', bottom: '3%', top: '3%', containLabel: true },
    xAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: isDark ? '#334155' : '#E2E8F0' } },
      axisLabel: {
        color: isDark ? '#94A3B8' : '#64748B',
        formatter: (val: number) => `${Math.round(val / 60000)}分`,
      },
      splitLine: { lineStyle: { color: isDark ? '#1E293B' : '#F1F5F9' } },
    },
    yAxis: {
      type: 'category',
      data: yLabels,
      inverse: true,
      axisLine: { lineStyle: { color: isDark ? '#334155' : '#E2E8F0' } },
      axisLabel: {
        color: isDark ? '#CBD5E1' : '#475569',
        fontFamily: 'Inter',
        fontSize: 11,
        formatter: (val: string) => (val.length > 14 ? val.slice(0, 14) + '...' : val),
      },
    },
    series: [
      {
        name: seriesName,
        type: 'bar',
        barWidth: '14px',
        cursor: 'pointer',
        data: values,
        label: {
          show: true,
          position: 'right',
          color: isDark ? '#94A3B8' : '#475569',
          fontSize: 11,
          fontFamily: 'Inter',
          formatter: (params: { dataIndex: number; value: number }) => {
            return formatMs(params.value)
          },
        },
        itemStyle: {
          color: barColor,
          borderRadius: [0, 8, 8, 0],
        },
      },
    ],
  }
}

export interface TrendPoint {
  label: string
  activeMs: number
  openMs: number
}

// 活跃与驻留趋势平滑面积折线图（今日按小时 / 多日按天）
export function createTrendAreaChartOption(
  points: TrendPoint[],
  isDark: boolean,
): EChartsCoreOption {
  const surface = getTooltipSurfaceStyle(isDark)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      ...surface,
      formatter: (params: unknown) => {
        const list = params as {
          axisValue: string
          seriesName: string
          value: number
          color: string
        }[]
        if (!list.length) return ''
        let html = `<div style="font-weight:700;font-size:12px;margin-bottom:6px;color:${isDark ? '#F8FAFC' : '#0F172A'}">${escapeHtml(String(list[0].axisValue))}</div>`
        for (const p of list) {
          html += `<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;font-size:12px;margin-top:3px;">
            <span style="display:flex;align-items:center;gap:6px;color:${isDark ? '#CBD5E1' : '#475569'}">
              <span style="width:8px;height:8px;border-radius:9999px;background:${p.color};display:inline-block;"></span>
              ${escapeHtml(String(p.seriesName))}
            </span>
            <b style="font-family:monospace;color:${isDark ? '#F8FAFC' : '#0F172A'}">${formatMs(p.value)}</b>
          </div>`
        }
        return html
      },
    },
    legend: {
      data: ['实际活跃时间', '页面总驻留时间'],
      top: 0,
      right: 8,
      textStyle: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 11 },
    },
    grid: { left: '2%', right: '2%', top: 36, bottom: 4, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: points.map((p) => p.label),
      axisLine: { lineStyle: { color: isDark ? '#334155' : '#E2E8F0' } },
      axisLabel: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: {
        color: isDark ? '#94A3B8' : '#64748B',
        fontSize: 11,
        formatter: (val: number) => `${Math.round(val / 60000)}m`,
      },
      splitLine: { lineStyle: { color: isDark ? '#1E293B' : '#F1F5F9', type: 'dashed' } },
    },
    series: [
      {
        name: '实际活跃时间',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        showSymbol: points.length <= 15,
        data: points.map((p) => p.activeMs),
        lineStyle: { width: 2.5, color: '#2563EB' },
        itemStyle: { color: '#2563EB' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: isDark ? 'rgba(37, 99, 235, 0.35)' : 'rgba(37, 99, 235, 0.25)' },
              { offset: 1, color: 'rgba(37, 99, 235, 0.01)' },
            ],
          },
        },
      },
      {
        name: '页面总驻留时间',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        showSymbol: false,
        data: points.map((p) => p.openMs),
        lineStyle: { width: 2, type: 'dashed', color: isDark ? '#64748B' : '#94A3B8' },
        itemStyle: { color: isDark ? '#64748B' : '#94A3B8' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              {
                offset: 0,
                color: isDark ? 'rgba(100, 116, 139, 0.16)' : 'rgba(148, 163, 184, 0.14)',
              },
              { offset: 1, color: 'rgba(148, 163, 184, 0.01)' },
            ],
          },
        },
      },
    ],
  }
}

// 网站分类占比环形图
export function createCategoryDonutOption(
  breakdown: CategoryBreakdownItem[],
  isDark: boolean,
): EChartsCoreOption {
  const surface = getTooltipSurfaceStyle(isDark)
  const validItems = breakdown.filter((b) => b.activeTimeMs > 0)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      ...surface,
      formatter: (params: unknown) => {
        const p = params as { name: string; value: number; percent: number; color: string }
        return `<div style="display:flex;align-items:center;gap:6px;font-weight:700;font-size:12px;margin-bottom:4px;color:${isDark ? '#F8FAFC' : '#0F172A'}">
          <span style="width:8px;height:8px;border-radius:9999px;background:${p.color};display:inline-block;"></span>
          ${escapeHtml(String(p.name))}
        </div>
        <div style="font-size:12px;color:${isDark ? '#CBD5E1' : '#475569'};font-family:monospace;">
          ${formatMs(p.value)} · ${p.percent}%
        </div>`
      },
    },
    series: [
      {
        name: '分类占比',
        type: 'pie',
        radius: ['58%', '82%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 6,
          borderColor: isDark ? '#111827' : '#ffffff',
          borderWidth: 2,
        },
        label: { show: false },
        data: validItems.map((item) => ({
          name: item.category.label,
          value: item.activeTimeMs,
          itemStyle: { color: item.category.color },
        })),
      },
    ],
  }
}

export function createHourlyDistributionOption(
  hourMap: number[],
  isDark: boolean,
): EChartsCoreOption {
  const surface = getTooltipSurfaceStyle(isDark)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      ...surface,
      formatter: (params: unknown) => {
        const list = params as { axisValue: string; value: number }[]
        const first = list[0]
        if (!first) return ''
        return `<span style="color:${isDark ? '#F8FAFC' : '#0F172A'};font-weight:700;">${escapeHtml(String(first.axisValue))}:00</span> · <span style="font-family:monospace;color:#2563EB;font-weight:700;">${formatMs(first.value)}</span>`
      },
    },
    grid: { left: '3%', right: '3%', top: 12, bottom: '4%', containLabel: true },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}`),
      axisLine: { lineStyle: { color: isDark ? '#334155' : '#E2E8F0' } },
      axisLabel: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 10 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: {
        color: isDark ? '#94A3B8' : '#64748B',
        fontSize: 11,
        formatter: (val: number) => `${Math.round(val / 60000)}m`,
      },
      splitLine: { lineStyle: { color: isDark ? '#1E293B' : '#F1F5F9', type: 'dashed' } },
    },
    series: [
      {
        name: '活跃时长',
        type: 'bar',
        data: hourMap,
        barMaxWidth: 18,
        itemStyle: { color: '#2563EB', borderRadius: [5, 5, 0, 0] },
      },
    ],
  }
}

// 跨周期对比双系列图（当前周期 vs 上一周期）
export function createPeriodCompareChartOption(
  labels: string[],
  currentValues: number[],
  previousValues: number[],
  currentLabel: string,
  previousLabel: string,
  isDark: boolean,
): EChartsCoreOption {
  const surface = getTooltipSurfaceStyle(isDark)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      ...surface,
      formatter: (params: unknown) => {
        const list = params as {
          axisValue: string
          seriesName: string
          value: number
          color: string
        }[]
        if (!list.length) return ''
        let html = `<div style="font-weight:700;font-size:12px;margin-bottom:6px;color:${isDark ? '#F8FAFC' : '#0F172A'}">${escapeHtml(String(list[0].axisValue))}</div>`
        for (const p of list) {
          html += `<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;font-size:12px;margin-top:3px;">
            <span style="display:flex;align-items:center;gap:6px;color:${isDark ? '#CBD5E1' : '#475569'}">
              <span style="width:8px;height:8px;border-radius:9999px;background:${p.color};display:inline-block;"></span>
              ${escapeHtml(String(p.seriesName))}
            </span>
            <b style="font-family:monospace;color:${isDark ? '#F8FAFC' : '#0F172A'}">${formatMs(p.value)}</b>
          </div>`
        }
        return html
      },
    },
    legend: {
      data: [currentLabel, previousLabel],
      top: 0,
      textStyle: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 12 },
    },
    grid: { left: '2%', right: '2%', top: 38, bottom: 6, containLabel: true },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: isDark ? '#334155' : '#E2E8F0' } },
      axisLabel: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: {
        color: isDark ? '#94A3B8' : '#64748B',
        formatter: (val: number) => `${Math.round(val / 60000)}m`,
      },
      splitLine: { lineStyle: { color: isDark ? '#1E293B' : '#F1F5F9', type: 'dashed' } },
    },
    series: [
      {
        name: currentLabel,
        type: 'bar',
        barMaxWidth: 24,
        data: currentValues,
        itemStyle: { color: '#2563EB', borderRadius: [5, 5, 0, 0] },
      },
      {
        name: previousLabel,
        type: 'bar',
        barMaxWidth: 24,
        data: previousValues,
        itemStyle: { color: isDark ? '#475569' : '#CBD5E1', borderRadius: [5, 5, 0, 0] },
      },
    ],
  }
}

// 双站 PK 逐日趋势对比图
export function createDualSiteCompareChartOption(
  dates: string[],
  siteAName: string,
  siteAValues: number[],
  siteBName: string,
  siteBValues: number[],
  isDark: boolean,
): EChartsCoreOption {
  const surface = getTooltipSurfaceStyle(isDark)

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      ...surface,
      formatter: (params: unknown) => {
        const list = params as {
          axisValue: string
          seriesName: string
          value: number
          color: string
        }[]
        if (!list.length) return ''
        let html = `<div style="font-weight:700;font-size:12px;margin-bottom:6px;color:${isDark ? '#F8FAFC' : '#0F172A'}">${escapeHtml(String(list[0].axisValue))}</div>`
        for (const p of list) {
          html += `<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;font-size:12px;margin-top:3px;">
            <span style="display:flex;align-items:center;gap:6px;color:${isDark ? '#CBD5E1' : '#475569'}">
              <span style="width:8px;height:8px;border-radius:9999px;background:${p.color};display:inline-block;"></span>
              ${escapeHtml(String(p.seriesName))}
            </span>
            <b style="font-family:monospace;color:${isDark ? '#F8FAFC' : '#0F172A'}">${formatMs(p.value)}</b>
          </div>`
        }
        return html
      },
    },
    legend: {
      data: [siteAName, siteBName],
      top: 0,
      textStyle: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 12 },
    },
    grid: { left: '2%', right: '2%', top: 38, bottom: 6, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: dates,
      axisLine: { lineStyle: { color: isDark ? '#334155' : '#E2E8F0' } },
      axisLabel: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: {
        color: isDark ? '#94A3B8' : '#64748B',
        formatter: (val: number) => `${Math.round(val / 60000)}m`,
      },
      splitLine: { lineStyle: { color: isDark ? '#1E293B' : '#F1F5F9', type: 'dashed' } },
    },
    series: [
      {
        name: siteAName,
        type: 'line',
        smooth: true,
        symbolSize: 6,
        data: siteAValues,
        lineStyle: { width: 2.5, color: '#2563EB' },
        itemStyle: { color: '#2563EB' },
        areaStyle: { color: 'rgba(37, 99, 235, 0.14)' },
      },
      {
        name: siteBName,
        type: 'line',
        smooth: true,
        symbolSize: 6,
        data: siteBValues,
        lineStyle: { width: 2.5, color: '#F97316' },
        itemStyle: { color: '#F97316' },
        areaStyle: { color: 'rgba(249, 115, 22, 0.12)' },
      },
    ],
  }
}
