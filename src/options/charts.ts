import type { EChartsCoreOption } from 'echarts/core'
import { DomainStats } from '../storage/types'
import { escapeHtml } from '../lib/sanitize'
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

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: isDark ? '#1e1e1e' : '#ffffff',
      borderColor: isDark ? '#404040' : '#e2e8f0',
      extraCssText: `box-shadow: 0 4px 16px ${isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.1)'}; border-radius: 16px; padding: 12px 16px;`,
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
        <div style="font-size: 11px; color: ${isDark ? '#94A3B8' : '#64748B'}; margin-bottom: 8px; border-bottom: 1px solid ${isDark ? '#475569' : '#E2E8F0'}; padding-bottom: 6px; font-family: monospace; padding-left: 20px;">
          ${safeDomain}
        </div>
        <div style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; min-width: 190px;">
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
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 2px; padding-top: 4px; border-top: 1px dashed ${isDark ? '#475569' : '#E2E8F0'};">
            <span style="color: ${isDark ? '#F97316' : '#BC4800'}; font-weight: 600; display: flex; align-items: center; gap: 4px;">${icons.zap} 专注率</span>
            <b style="color: ${isDark ? '#F97316' : '#BC4800'}; font-family: monospace;">${rate}%</b>
          </div>
        </div>`
      },
    },
    grid: { left: '3%', right: '28%', bottom: '3%', top: '3%', containLabel: true },
    xAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: isDark ? '#475569' : '#E2E8F0' } },
      axisLabel: {
        color: isDark ? '#94A3B8' : '#64748B',
        formatter: (val: number) => `${Math.round(val / 60000)}分`,
      },
      splitLine: { lineStyle: { color: isDark ? '#334155' : '#F1F5F9' } },
    },
    yAxis: {
      type: 'category',
      data: yLabels,
      inverse: true,
      axisLine: { lineStyle: { color: isDark ? '#475569' : '#E2E8F0' } },
      axisLabel: {
        color: isDark ? '#94A3B8' : '#64748B',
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
        data: values,
        label: {
          show: true,
          position: 'right',
          color: isDark ? '#94A3B8' : '#475569',
          fontSize: 11,
          fontFamily: 'Inter',
          formatter: (params: { dataIndex: number; value: number }) => {
            const item = items[params.dataIndex]
            const domain = item ? item.domain : ''
            return `${domain} (${formatMs(params.value)})`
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

export function createHourlyDistributionOption(
  hourMap: number[],
  isDark: boolean,
): EChartsCoreOption {
  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: isDark ? '#1e1e1e' : '#ffffff',
      borderColor: isDark ? '#404040' : '#e2e8f0',
      extraCssText: `box-shadow: 0 4px 16px ${isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.1)'}; border-radius: 16px; padding: 12px 16px;`,
      formatter: (params: unknown) => {
        const list = params as { axisValue: string; value: number }[]
        const first = list[0]
        if (!first) return ''
        return `${escapeHtml(String(first.axisValue))}点: ${formatMs(first.value)}`
      },
    },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, i) => `${i}`),
      axisLine: { lineStyle: { color: isDark ? '#475569' : '#E2E8F0' } },
      axisLabel: { color: isDark ? '#94A3B8' : '#64748B' },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: isDark ? '#475569' : '#E2E8F0' } },
      axisLabel: {
        color: isDark ? '#94A3B8' : '#64748B',
        formatter: (val: number) => `${Math.round(val / 60000)}分`,
      },
      splitLine: { lineStyle: { color: isDark ? '#334155' : '#F1F5F9' } },
    },
    series: [
      {
        name: '活跃时长',
        type: 'bar',
        data: hourMap,
        itemStyle: { color: '#2563EB', borderRadius: [4, 4, 0, 0] },
      },
    ],
  }
}
