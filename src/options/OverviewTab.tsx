import { useMemo } from 'react'
import { Activity, Clock, Zap, Globe } from 'lucide-react'
import { DomainStats } from '../storage/types'
import { formatMs, DomainAggregation } from './utils'
import FaviconImg from '../components/FaviconImg'
import EmptyState from '../components/EmptyState'
import EChart from '../components/EChart'
import { useIsDark } from '../lib/useIsDark'
import { createHourlyDistributionOption, createSiteComparisonChartOption } from './charts'

interface OverviewTabProps {
  totalActiveMs: number
  totalOpenMs: number
  focusScore: number
  domainStatsList: DomainStats[]
  domainMap: Record<string, DomainAggregation>
  logs: { date: string; openTimeMs: number; activeTimeMs: number; hour: number }[]
}

export default function OverviewTab({
  totalActiveMs,
  totalOpenMs,
  focusScore,
  domainStatsList,
  domainMap,
  logs,
}: OverviewTabProps) {
  const isDark = useIsDark()

  const domainDetailsMap = useMemo<Record<string, DomainStats>>(() => {
    const map: Record<string, DomainStats> = {}
    domainStatsList.forEach((item) => {
      map[item.domain] = item
    })
    return map
  }, [domainStatsList])

  // 1. 实际活跃时间对比图数据 (横向条形图，按 activeTimeMs 降序)
  const sortedByActive = useMemo(
    () =>
      [...domainStatsList]
        .sort((a, b) => b.activeTimeMs - a.activeTimeMs)
        .slice(0, 10)
        .map((d) => ({ ...d, value: d.activeTimeMs })),
    [domainStatsList],
  )

  const activeComparisonChartOption = useMemo(
    () =>
      createSiteComparisonChartOption({
        items: sortedByActive,
        domainMap,
        domainDetailsMap,
        seriesName: '实际活跃时间',
        barColor: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 1,
          y2: 0,
          colorStops: [
            { offset: 0, color: '#3B82F6' },
            { offset: 1, color: '#1D4ED8' },
          ],
        },
        isDark,
      }),
    [sortedByActive, domainMap, domainDetailsMap, isDark],
  )

  // 2. 挂机/后台时长对比图数据 (横向条形图，按 openTimeMs - activeTimeMs 降序)
  const sortedByIdle = useMemo(
    () =>
      [...domainStatsList]
        .map((d) => ({
          ...d,
          value: Math.max(0, d.openTimeMs - d.activeTimeMs),
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 10),
    [domainStatsList],
  )

  const idleComparisonChartOption = useMemo(
    () =>
      createSiteComparisonChartOption({
        items: sortedByIdle,
        domainMap,
        domainDetailsMap,
        seriesName: '挂机/后台时长',
        barColor: isDark ? '#64748B' : '#94A3B8',
        isDark,
      }),
    [sortedByIdle, domainMap, domainDetailsMap, isDark],
  )

  // 3. 24 小时活跃分布
  const hourMap = useMemo(() => {
    const map: number[] = new Array(24).fill(0)
    logs.forEach((log) => {
      if (log.hour >= 0 && log.hour < 24) {
        map[log.hour] += log.activeTimeMs
      }
    })
    return map
  }, [logs])

  const hourOption = useMemo(
    () => createHourlyDistributionOption(hourMap, isDark),
    [hourMap, isDark],
  )

  return (
    <>
      {domainStatsList.length === 0 ? (
        <EmptyState title='暂无访问数据，开始浏览网页吧' />
      ) : (
        <div className='space-y-6'>
          {/* 顶部指标卡片 */}
          <div className='grid grid-cols-3 gap-6'>
            <div className='bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm'>
              <div className='flex items-center justify-between text-[#2563EB] text-xs font-bold uppercase mb-2'>
                <span>实际活跃时间 (Active Time)</span>
                <Activity className='w-4 h-4 text-[#2563EB]' />
              </div>
              <div className='text-2xl font-bold text-slate-900 dark:text-white tracking-tight'>
                {formatMs(totalActiveMs)}
              </div>
              <div className='text-[11px] font-medium text-[#64748B] dark:text-gray-400 mt-2'>
                键盘鼠标存在实际交互的专注时间
              </div>
            </div>

            <div className='bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm'>
              <div className='flex items-center justify-between text-[#64748B] dark:text-gray-400 text-xs font-bold uppercase mb-2'>
                <span>总驻留时间 (Open Time)</span>
                <Clock className='w-4 h-4 text-[#64748B]' />
              </div>
              <div className='text-2xl font-bold text-slate-800 dark:text-gray-200 tracking-tight'>
                {formatMs(totalOpenMs)}
              </div>
              <div className='text-[11px] font-medium text-[#64748B] dark:text-gray-400 mt-2'>
                标签页打开在浏览器中的挂机与后台总时长
              </div>
            </div>

            <div className='bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm'>
              <div className='flex items-center justify-between text-[#BC4800] text-xs font-bold uppercase mb-2'>
                <span>专注率 (Focus Rate)</span>
                <Zap className='w-4 h-4 text-[#BC4800]' />
              </div>
              <div className='text-2xl font-bold text-[#BC4800] tracking-tight'>{focusScore}%</div>
              <div className='text-[11px] font-medium text-[#64748B] dark:text-gray-400 mt-2'>
                实际活跃时长占驻留总时长比重
              </div>
            </div>
          </div>

          {/* 全量网站使用时长对比拆分为两个横向展示柱状图 */}
          <div className='grid grid-cols-2 gap-6'>
            {/* 实际活跃时间对比 */}
            <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm'>
              <div className='flex items-center space-x-2 mb-4'>
                <Activity className='w-5 h-5 text-[#2563EB]' />
                <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                  实际活跃时间对比 (Top 10 网站)
                </h3>
              </div>
              <EChart
                option={activeComparisonChartOption}
                style={{ height: '300px' }}
                ariaLabel='活跃时间对比图'
              />
            </div>

            {/* 挂机/后台时长对比 */}
            <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm'>
              <div className='flex items-center space-x-2 mb-4'>
                <Clock className='w-5 h-5 text-[#64748B]' />
                <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                  挂机/后台时长对比 (Top 10 网站)
                </h3>
              </div>
              <EChart
                option={idleComparisonChartOption}
                style={{ height: '300px' }}
                ariaLabel='挂机后台时长对比图'
              />
            </div>
          </div>

          {/* 网站使用明细列表 */}
          <div className='bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm space-y-4'>
            <div className='flex items-center justify-between border-b border-slate-100 dark:border-neutral-900 pb-3'>
              <div className='flex items-center space-x-2'>
                <Globe className='w-5 h-5 text-[#2563EB]' />
                <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                  网站使用明细列表
                </h3>
              </div>
              <span className='text-xs text-[#64748B] dark:text-gray-400 font-medium'>
                共 {domainStatsList.length} 个网站记录
              </span>
            </div>

            <div className='max-h-[360px] overflow-y-auto border border-slate-100 dark:border-neutral-900 rounded-xl relative'>
              <table className='w-full text-left text-xs border-collapse'>
                <thead className='sticky top-0 z-10 bg-slate-50 dark:bg-neutral-950 shadow-sm'>
                  <tr className='border-b border-slate-200 dark:border-neutral-800 text-[#64748B] dark:text-gray-400 font-semibold'>
                    <th className='py-3 px-4 bg-slate-50 dark:bg-neutral-950'>网站图标与名称</th>
                    <th className='py-3 px-4 bg-slate-50 dark:bg-neutral-950'>网站域名</th>
                    <th className='py-3 px-4 bg-slate-50 dark:bg-neutral-950'>
                      实际活跃时间及对比占比
                    </th>
                    <th className='py-3 px-4 bg-slate-50 dark:bg-neutral-950'>
                      总驻留时间及对比占比
                    </th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-slate-100 dark:divide-neutral-900'>
                  {domainStatsList.map((d) => {
                    const title =
                      (domainMap && domainMap[d.domain] && domainMap[d.domain].title) || d.domain
                    const activeRatio =
                      totalActiveMs > 0
                        ? ((d.activeTimeMs / totalActiveMs) * 100).toFixed(1)
                        : '0.0'
                    const openRatio =
                      totalOpenMs > 0 ? ((d.openTimeMs / totalOpenMs) * 100).toFixed(1) : '0.0'

                    return (
                      <tr
                        key={d.domain}
                        className='hover:bg-slate-50 dark:hover:bg-neutral-800/80 transition-colors'
                      >
                        {/* 网站图标与名称 */}
                        <td className='py-3 px-4 font-medium text-slate-900 dark:text-gray-200'>
                          <div className='flex items-center space-x-2.5 max-w-[220px] truncate'>
                            <FaviconImg domain={d.domain} className='w-5 h-5 shrink-0' />
                            <span className='truncate font-semibold' title={title}>
                              {title}
                            </span>
                          </div>
                        </td>

                        {/* 网站域名 */}
                        <td className='py-3 px-4 font-mono text-[#64748B] dark:text-gray-400'>
                          {d.domain}
                        </td>

                        {/* 实际活跃时间及对比占比 (上下结构) */}
                        <td className='py-3 px-4'>
                          <div className='flex flex-col space-y-1.5 max-w-[160px]'>
                            <div className='flex items-center justify-between text-xs'>
                              <span className='font-bold text-[#2563EB] font-mono'>
                                {formatMs(d.activeTimeMs)}
                              </span>
                              <span className='text-[11px] font-bold text-slate-500 dark:text-gray-500 font-mono ml-2'>
                                {activeRatio}%
                              </span>
                            </div>
                            <div className='w-full h-1.5 bg-slate-100 dark:bg-neutral-900 rounded-full overflow-hidden'>
                              <div
                                className='h-full bg-[#2563EB] rounded-full transition-all duration-300'
                                style={{ width: `${Math.min(100, Number(activeRatio))}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* 总驻留时间及对比占比 (上下结构) */}
                        <td className='py-3 px-4'>
                          <div className='flex flex-col space-y-1.5 max-w-[160px]'>
                            <div className='flex items-center justify-between text-xs'>
                              <span className='font-bold text-slate-700 dark:text-gray-300 font-mono'>
                                {formatMs(d.openTimeMs)}
                              </span>
                              <span className='text-[11px] font-bold text-slate-500 dark:text-gray-500 font-mono ml-2'>
                                {openRatio}%
                              </span>
                            </div>
                            <div className='w-full h-1.5 bg-slate-100 dark:bg-neutral-900 rounded-full overflow-hidden'>
                              <div
                                className='h-full bg-slate-400 rounded-full transition-all duration-300'
                                style={{ width: `${Math.min(100, Number(openRatio))}%` }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 24h 分布 + 排行榜 */}
          <div className='grid grid-cols-3 gap-6'>
            <div className='col-span-2 bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm'>
              <h3 className='text-sm font-bold text-slate-900 dark:text-white mb-4'>
                24 小时活跃时段分布
              </h3>
              <EChart option={hourOption} style={{ height: '240px' }} ariaLabel='24小时分布图' />
            </div>
            <div className='bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm'>
              <h3 className='text-sm font-bold text-slate-900 dark:text-white mb-4'>
                域名时长排行榜
              </h3>
              <div className='space-y-3 max-h-[220px] overflow-y-auto pr-1'>
                {domainStatsList.map((d, index) => (
                  <div key={d.domain} className='flex items-center justify-between text-xs'>
                    <div className='flex items-center space-x-2 truncate max-w-[160px]'>
                      <span className='font-bold text-[#64748B]'>{index + 1}.</span>
                      <span className='font-medium text-slate-800 dark:text-gray-200 truncate'>
                        {d.domain}
                      </span>
                    </div>
                    <span className='font-bold text-[#2563EB]'>{formatMs(d.activeTimeMs)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
