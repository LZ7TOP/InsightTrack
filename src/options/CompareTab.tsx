import { useEffect, useMemo, useState } from 'react'
import { GitCompare, Calendar, Activity, Zap } from 'lucide-react'
import { PageVisitRecord } from '../storage/types'
import { normalizeDomain } from '../storage/db'
import { CustomSelect, SelectOption } from '../components/CustomSelect'
import FaviconImg from '../components/FaviconImg'
import EChart from '../components/EChart'
import { formatMs, DomainAggregation } from './utils'
import { escapeHtml } from '../lib/sanitize'
import { useIsDark } from '../lib/useIsDark'

interface CompareTabProps {
  domainSelectOptions: SelectOption[]
  initialDomain: string
  logs: PageVisitRecord[]
  domainMap: Record<string, DomainAggregation>
  mergeSubdomains?: boolean
}

export default function CompareTab({
  domainSelectOptions,
  initialDomain,
  logs,
  domainMap,
  mergeSubdomains = false,
}: CompareTabProps) {
  const [compareDomain, setCompareDomain] = useState(initialDomain)

  useEffect(() => {
    const validValues = domainSelectOptions.map((o) => o.value)
    if (validValues.length === 0) {
      if (compareDomain !== '') setCompareDomain('')
      return
    }
    if (!compareDomain || !validValues.includes(compareDomain)) {
      setCompareDomain(validValues.includes(initialDomain) ? initialDomain : validValues[0])
    }
  }, [domainSelectOptions, initialDomain, compareDomain])

  const selectedDomainLogs = useMemo(
    () =>
      logs.filter(
        (l) =>
          normalizeDomain(l.domain, mergeSubdomains) ===
          normalizeDomain(compareDomain, mergeSubdomains),
      ),
    [logs, compareDomain, mergeSubdomains],
  )

  const { allDates, domainDailyActive, domainDailyOpen, currentTitle } = useMemo(() => {
    const dailyMap = new Map<string, { active: number; open: number }>()
    let firstTitle = ''
    selectedDomainLogs.forEach((l) => {
      const entry = dailyMap.get(l.date) || { active: 0, open: 0 }
      entry.active += l.activeTimeMs
      entry.open += l.openTimeMs
      dailyMap.set(l.date, entry)
      if (!firstTitle && l.title && l.title !== compareDomain) {
        firstTitle = l.title
      }
    })
    const dates = Array.from(dailyMap.keys()).sort()
    const title = domainMap[compareDomain]?.title || firstTitle || compareDomain
    return {
      allDates: dates,
      domainDailyActive: dates.map((d) => dailyMap.get(d)!.active),
      domainDailyOpen: dates.map((d) => dailyMap.get(d)!.open),
      currentTitle: title,
    }
  }, [selectedDomainLogs, compareDomain, domainMap])

  const {
    totalDomainActiveMs,
    totalDomainOpenMs,
    avgDailyActiveMs,
    maxDailyActiveMs,
    avgFocusRate,
    activeDaysCount,
  } = useMemo(() => {
    const totalActive = domainDailyActive.reduce((a, b) => a + b, 0)
    const totalOpen = domainDailyOpen.reduce((a, b) => a + b, 0)
    const activeDays = domainDailyActive.filter((val) => val > 0).length
    return {
      totalDomainActiveMs: totalActive,
      totalDomainOpenMs: totalOpen,
      avgDailyActiveMs: activeDays > 0 ? Math.round(totalActive / activeDays) : 0,
      maxDailyActiveMs: domainDailyActive.length > 0 ? Math.max(...domainDailyActive) : 0,
      avgFocusRate: totalOpen > 0 ? Math.min(100, Math.round((totalActive / totalOpen) * 100)) : 0,
      activeDaysCount: activeDays,
    }
  }, [domainDailyActive, domainDailyOpen])

  const isDark = useIsDark()

  const singleDomainDailyComparisonChartOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#1e1e1e' : '#ffffff',
        borderColor: isDark ? '#404040' : '#e2e8f0',
        extraCssText: `box-shadow: 0 4px 16px ${isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.1)'}; border-radius: 16px; padding: 12px 16px;`,
        formatter: (params: any) => {
          let res = `<div style="font-weight: bold; margin-bottom: 4px; color: ${isDark ? '#E2E8F0' : '#1E293B'};">日期: ${escapeHtml(String(params[0].axisValue))}</div>`
          params.forEach((p: any) => {
            res += `<div style="display: flex; justify-content: space-between; align-items: center; gap: 16px; font-size: 12px; margin-top: 2px;">
            <span style="color: ${p.color}; font-weight: 600;">${p.marker} ${escapeHtml(String(p.seriesName))}</span>
            <b style="color: ${isDark ? '#F8FAFC' : '#0F172A'}; font-family: monospace;">${formatMs(p.value)}</b>
          </div>`
          })
          return res
        },
      },
      legend: {
        data: ['每日实际活跃时间', '每日总驻留时间'],
        textStyle: { color: isDark ? '#94A3B8' : '#64748B', fontFamily: 'Inter' },
        top: '0%',
      },
      grid: { left: '3%', right: '4%', bottom: '8%', containLabel: true },
      xAxis: {
        type: 'category',
        data: allDates.length > 0 ? allDates : ['无数据'],
        axisLine: { lineStyle: { color: isDark ? '#475569' : '#E2E8F0' } },
        axisLabel: { color: isDark ? '#94A3B8' : '#64748B', fontFamily: 'Inter', fontSize: 11 },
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
          name: '每日实际活跃时间',
          type: 'bar',
          barMaxWidth: 32,
          data: domainDailyActive,
          itemStyle: { color: '#2563EB', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: '每日总驻留时间',
          type: 'bar',
          barMaxWidth: 32,
          data: domainDailyOpen,
          itemStyle: { color: isDark ? '#64748B' : '#94A3B8', borderRadius: [4, 4, 0, 0] },
        },
      ],
    }),
    [allDates, domainDailyActive, domainDailyOpen, isDark],
  )

  return (
    <div className='space-y-6 animate-in fade-in duration-200'>
      {/* 顶部网站 Header 介绍卡片 (1:1 统一风格) */}
      <div className=' bg-white dark:bg-black  border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
        <div className='flex items-center space-x-4'>
          {/* 网站大图标 */}
          <FaviconImg
            domain={compareDomain}
            className='w-14 h-14 rounded-2xl object-contain shadow-sm border border-slate-100 dark:border-neutral-900 p-1 shrink-0  bg-slate-50 dark:bg-neutral-950 '
          />
          <div>
            <div className='flex flex-wrap items-center gap-2.5'>
              <h2 className='text-xl font-extrabold text-slate-900 dark:text-white tracking-tight'>
                {currentTitle}
              </h2>
              <span className='px-2.5 py-0.5 bg-blue-50 dark:bg-blue-950 text-[#2563EB] dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/80 rounded-lg text-xs font-mono font-bold shadow-xs'>
                {compareDomain}
              </span>
            </div>
            <p className='text-xs font-medium text-[#64748B] dark:text-gray-400 mt-1.5'>
              单站历史多周期跨段比对分析
            </p>
          </div>
        </div>

        {/* 网站切换下拉框 */}
        <div className='flex items-center space-x-2.5 shrink-0 self-end sm:self-center'>
          <span className='text-xs font-bold text-[#64748B]'>切换对比网站:</span>
          <CustomSelect
            options={domainSelectOptions}
            value={compareDomain}
            onChange={setCompareDomain}
            searchable
            icon={<GitCompare className='w-4 h-4' />}
            className='w-60'
          />
        </div>
      </div>

      {/* 选定单站点的统计数据指标卡片 */}
      <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
        <div className=' bg-white dark:bg-black  border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm space-y-2'>
          <div className='flex items-center justify-between text-[#2563EB] text-xs font-bold uppercase'>
            <span>单站日均活跃</span>
            <Activity className='w-4 h-4 text-[#2563EB]' />
          </div>
          <div className='text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-mono'>
            {formatMs(avgDailyActiveMs)}
          </div>
          <div className='text-[11px] font-medium text-[#64748B]'>
            在已计入的 {activeDaysCount} 个活跃天数中平均每日活跃
          </div>
        </div>

        <div className=' bg-white dark:bg-black  border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm space-y-2'>
          <div className='flex items-center justify-between text-[#059669] text-xs font-bold uppercase'>
            <span>最高单日活跃</span>
            <Calendar className='w-4 h-4 text-[#059669]' />
          </div>
          <div className='text-2xl font-bold text-emerald-600 tracking-tight font-mono'>
            {formatMs(maxDailyActiveMs)}
          </div>
          <div className='text-[11px] font-medium text-[#64748B]'>本周期内单日最高访问活跃纪录</div>
        </div>

        <div className=' bg-white dark:bg-black  border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm space-y-2'>
          <div className='flex items-center justify-between text-[#BC4800] text-xs font-bold uppercase'>
            <span>平均专注率</span>
            <Zap className='w-4 h-4 text-[#BC4800]' />
          </div>
          <div className='text-2xl font-bold text-[#BC4800] tracking-tight font-mono'>
            {avgFocusRate}%
          </div>
          <div className='text-[11px] font-medium text-[#64748B]'>
            本周期累计活跃 ({formatMs(totalDomainActiveMs)}) / 累计驻留 (
            {formatMs(totalDomainOpenMs)})
          </div>
        </div>
      </div>

      {/* 单站点每日时间对比图表 */}
      <div className=' bg-white dark:bg-black  border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm'>
        <div className='flex items-center justify-between mb-4'>
          <h3 className='text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2'>
            <GitCompare className='w-4 h-4 text-[#2563EB]' />
            <span>【{compareDomain}】所选周期内逐日时间对比 (横轴: 日期 / 纵轴: 使用时长)</span>
          </h3>
          <span className='text-xs text-[#64748B] dark:text-gray-400 font-medium'>
            直观观察该网站在每一天的时间波动与专注趋势
          </span>
        </div>
        <EChart
          option={singleDomainDailyComparisonChartOption}
          style={{ height: '340px' }}
          ariaLabel='单站每日对比图'
        />
      </div>
    </div>
  )
}
