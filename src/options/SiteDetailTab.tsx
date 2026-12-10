import { Fragment, useMemo, useState } from 'react'
import { Clock, Globe, ChevronRight, ChevronDown, Activity, Zap } from 'lucide-react'
import { PageVisitRecord } from '../storage/types'
import { normalizeDomain } from '../storage/db'
import { SelectOption, CustomSelect } from '../components/CustomSelect'
import TooltipText from '../components/TooltipText'
import FaviconImg from '../components/FaviconImg'
import { formatMs, formatTimestamp, DomainAggregation } from './utils'

interface SiteDetailTabProps {
  selectedDomain: string
  onDomainChange: (domain: string) => void
  domainSelectOptions: SelectOption[]
  domainMap: Record<string, DomainAggregation>
  logs: PageVisitRecord[]
  mergeSubdomains?: boolean
}

export default function SiteDetailTab({
  selectedDomain,
  onDomainChange,
  domainSelectOptions,
  domainMap,
  logs,
  mergeSubdomains = false,
}: SiteDetailTabProps) {
  const [expandedUrls, setExpandedUrls] = useState<Record<string, boolean>>({})
  const [showAllPages, setShowAllPages] = useState(false)

  function toggleExpandUrl(url: string) {
    setExpandedUrls((prev) => ({ ...prev, [url]: !prev[url] }))
  }

  // 按 URL 归并并记录每次切换的具体流水
  const siteLogs = useMemo(
    () =>
      logs.filter(
        (l) =>
          normalizeDomain(l.domain, mergeSubdomains) ===
          normalizeDomain(selectedDomain, mergeSubdomains),
      ),
    [logs, selectedDomain, mergeSubdomains],
  )

  const { aggregatedPageList } = useMemo(() => {
    const map: Record<
      string,
      {
        title: string
        url: string
        activeMs: number
        openMs: number
        visitCount: number
        lastDate: string
        sessions: PageVisitRecord[]
      }
    > = {}

    siteLogs.forEach((log) => {
      const key = log.url
      if (!map[key]) {
        map[key] = {
          title: log.title || selectedDomain,
          url: log.url,
          activeMs: 0,
          openMs: 0,
          visitCount: 0,
          lastDate: log.date,
          sessions: [],
        }
      }
      map[key].activeMs += log.activeTimeMs
      map[key].openMs += log.openTimeMs
      map[key].visitCount += 1
      map[key].sessions.push(log)

      if (log.date > map[key].lastDate) map[key].lastDate = log.date
      if (log.title && log.title !== selectedDomain) map[key].title = log.title
    })

    return {
      aggregatedPageList: Object.values(map).sort((a, b) => b.activeMs - a.activeMs),
    }
  }, [siteLogs, selectedDomain])
  const currentActiveMs = domainMap[selectedDomain]?.active || 0
  const currentOpenMs = domainMap[selectedDomain]?.open || 0
  const focusRate =
    currentOpenMs > 0 ? Math.min(100, Math.round((currentActiveMs / currentOpenMs) * 100)) : 0

  return (
    <div className='space-y-6 animate-in fade-in duration-200'>
      {/* 顶部网站 Header 介绍卡片 (1:1 匹配用户要求) */}
      <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4'>
        <div className='flex items-center space-x-4'>
          {/* 网站大图标 */}
          <FaviconImg
            domain={selectedDomain}
            className='w-14 h-14 rounded-2xl object-contain shadow-sm border border-slate-100 dark:border-neutral-900 p-1 shrink-0 bg-slate-50 dark:bg-neutral-900'
          />
          <div>
            <div className='flex flex-wrap items-center gap-2.5'>
              <h2 className='text-xl font-extrabold text-slate-900 dark:text-white tracking-tight'>
                {domainMap[selectedDomain]?.title || selectedDomain}
              </h2>
              <span className='px-2.5 py-0.5 bg-blue-50 dark:bg-blue-950 text-[#2563EB] dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/80 rounded-lg text-xs font-mono font-bold shadow-xs'>
                {selectedDomain}
              </span>
            </div>
            <p className='text-xs font-medium text-[#64748B] dark:text-gray-400 mt-1.5'>
              单站注意力与时间深度分析
            </p>
          </div>
        </div>

        {/* 网站切换下拉框 */}
        <div className='flex items-center space-x-2.5 shrink-0 self-end sm:self-center'>
          <span className='text-xs font-bold text-[#64748B] dark:text-gray-400'>切换网站:</span>
          <CustomSelect
            options={domainSelectOptions}
            value={selectedDomain}
            onChange={onDomainChange}
            searchable
            icon={<Globe className='w-4 h-4' />}
            className='w-60'
          />
        </div>
      </div>

      {/* 单站核心数据指标卡片 */}
      <div className='grid grid-cols-1 md:grid-cols-3 gap-6'>
        <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm space-y-2'>
          <div className='flex items-center justify-between text-[#2563EB] text-xs font-bold'>
            <span>单站实际活跃时间</span>
            <Activity className='w-4 h-4 text-[#2563EB]' />
          </div>
          <div className='text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-mono'>
            {formatMs(currentActiveMs)}
          </div>
        </div>

        <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm space-y-2'>
          <div className='flex items-center justify-between text-[#64748B] dark:text-gray-400 text-xs font-bold'>
            <span>单站总驻留时间</span>
            <Clock className='w-4 h-4 text-[#64748B]' />
          </div>
          <div className='text-2xl font-bold text-slate-800 dark:text-gray-200 tracking-tight font-mono'>
            {formatMs(currentOpenMs)}
          </div>
        </div>

        <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl shadow-sm space-y-2'>
          <div className='flex items-center justify-between text-[#BC4800] text-xs font-bold'>
            <span>单站专注率</span>
            <Zap className='w-4 h-4 text-[#BC4800]' />
          </div>
          <div className='text-2xl font-bold text-[#BC4800] tracking-tight font-mono'>
            {focusRate}%
          </div>
        </div>
      </div>

      <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm'>
        <div className='flex items-center justify-between mb-4'>
          <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
            最常访问页面明细 ({selectedDomain})
          </h3>
          <span className='text-xs text-[#64748B] dark:text-gray-400 font-medium'>
            标题与完整 URL 超出时，悬停即可弹出查看全称；点击行可展开切页流水
          </span>
        </div>

        <div className='overflow-x-auto max-h-[600px] overflow-y-auto rounded-xl border border-slate-200 dark:border-neutral-800 relative'>
          <table className='w-full text-left text-xs border-collapse'>
            <thead className='bg-slate-50 dark:bg-neutral-950 text-[#64748B] dark:text-gray-400 font-bold sticky top-0 z-20 shadow-sm'>
              <tr>
                <th className='p-3 w-8 border-b border-slate-200 dark:border-neutral-800 sticky left-0 z-30 bg-slate-50 dark:bg-neutral-950'></th>
                <th className='p-3 border-b border-r border-slate-200 dark:border-neutral-800 sticky left-8 z-30 bg-slate-50 dark:bg-neutral-950 min-w-[220px]'>
                  页面标题 (固定列)
                </th>
                <th className='p-3 border-b border-slate-200 dark:border-neutral-800'>完整 URL</th>
                <th className='p-3 border-b border-slate-200 dark:border-neutral-800'>
                  访问/切换次数
                </th>
                <th className='p-3 border-b border-slate-200 dark:border-neutral-800'>
                  累计活跃时间
                </th>
                <th className='p-3 border-b border-slate-200 dark:border-neutral-800'>
                  累计驻留时间
                </th>
                <th className='p-3 border-b border-slate-200 dark:border-neutral-800'>
                  最近访问日期
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-slate-100 dark:divide-neutral-900'>
              {(showAllPages ? aggregatedPageList : aggregatedPageList.slice(0, 30)).map((page) => {
                const isExpanded = !!expandedUrls[page.url]
                const sortedSessions = [...page.sessions].sort((a, b) => b.timestamp - a.timestamp)

                return (
                  <Fragment key={page.url}>
                    <tr
                      onClick={() => toggleExpandUrl(page.url)}
                      className={`group cursor-pointer transition-colors ${
                        isExpanded
                          ? 'bg-blue-50/60 dark:bg-blue-950/60'
                          : 'hover:bg-slate-50 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <td className='p-3 text-center text-[#64748B] dark:text-gray-400 sticky left-0 z-10 bg-white dark:bg-black group-hover:bg-slate-50 dark:group-hover:bg-neutral-800'>
                        {isExpanded ? (
                          <ChevronDown className='w-4 h-4 text-[#2563EB]' />
                        ) : (
                          <ChevronRight className='w-4 h-4 text-slate-400' />
                        )}
                      </td>
                      <td className='p-3 font-semibold text-slate-800 dark:text-gray-200 sticky left-8 z-10 bg-white dark:bg-black group-hover:bg-slate-50 dark:group-hover:bg-neutral-800 border-r border-slate-200 dark:border-neutral-800 min-w-[220px] shadow-sm'>
                        <TooltipText
                          text={page.title || '无标题'}
                          maxWidthClass='max-w-[200px]'
                          className='font-bold text-slate-900 dark:text-white'
                        />
                      </td>
                      <td className='p-3 text-[#64748B] dark:text-gray-400 font-mono max-w-[280px]'>
                        <TooltipText text={page.url} maxWidthClass='max-w-[260px]' asMonospace />
                      </td>
                      <td className='p-3 font-bold text-slate-700 dark:text-gray-300 whitespace-nowrap'>
                        <span className='px-2 py-0.5 bg-slate-100 dark:bg-neutral-900 rounded-md border border-slate-200 dark:border-neutral-800'>
                          {page.visitCount} 次切换
                        </span>
                      </td>
                      <td className='p-3 text-[#2563EB] font-bold whitespace-nowrap'>
                        {formatMs(page.activeMs)}
                      </td>
                      <td className='p-3 text-[#64748B] dark:text-gray-400 font-medium whitespace-nowrap'>
                        {formatMs(page.openMs)}
                      </td>
                      <td className='p-3 text-[#64748B] dark:text-gray-400 whitespace-nowrap'>
                        {page.lastDate}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className='bg-slate-50/80 dark:bg-neutral-900/80'>
                        <td
                          colSpan={7}
                          className='p-4 border-t border-b border-blue-100 dark:border-blue-900'
                        >
                          <div className='bg-white dark:bg-neutral-900 rounded-xl p-4 border border-slate-200 dark:border-neutral-800 shadow-inner'>
                            <h4 className='text-xs font-bold text-slate-900 dark:text-white mb-3 flex items-center space-x-2'>
                              <Clock className='w-3.5 h-3.5 text-[#2563EB]' />
                              <span>【{page.title}】每次切换/访问的具体时间点与时长记录流水</span>
                            </h4>

                            <div className='max-h-60 overflow-y-auto rounded-lg border border-slate-100 dark:border-neutral-900'>
                              <table className='w-full text-left text-[11px] font-mono'>
                                <thead className='bg-slate-100 dark:bg-neutral-900 text-[#64748B] dark:text-gray-400 font-bold sticky top-0 z-10'>
                                  <tr>
                                    <th className='p-2 w-12 text-center'>#</th>
                                    <th className='p-2'>具体切换时刻</th>
                                    <th className='p-2'>本次活跃时长</th>
                                    <th className='p-2'>本次驻留时长</th>
                                    <th className='p-2'>状态标识</th>
                                  </tr>
                                </thead>
                                <tbody className='divide-y divide-slate-100 dark:divide-neutral-900'>
                                  {sortedSessions.map((sess, sIdx) => {
                                    const isSessionActive = sess.activeTimeMs > 0
                                    return (
                                      <tr
                                        key={
                                          sess.id ??
                                          `${sess.date}-${sess.hour}-${sess.timestamp}-${sIdx}`
                                        }
                                        className='hover:bg-slate-50 dark:hover:bg-neutral-800'
                                      >
                                        <td className='p-2 text-center text-slate-400 dark:text-gray-500 font-bold'>
                                          {sortedSessions.length - sIdx}
                                        </td>
                                        <td className='p-2 font-bold text-slate-800 dark:text-gray-200'>
                                          {sess.date} {formatTimestamp(sess.timestamp)}
                                        </td>
                                        <td className='p-2 font-bold text-[#2563EB]'>
                                          {formatMs(sess.activeTimeMs)}
                                        </td>
                                        <td className='p-2 text-[#64748B] dark:text-gray-400 font-medium'>
                                          {formatMs(sess.openTimeMs)}
                                        </td>
                                        <td className='p-2'>
                                          {isSessionActive ? (
                                            <span className='px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-[#2563EB] dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-md font-sans text-[10px] font-bold'>
                                              前台聚焦活跃
                                            </span>
                                          ) : (
                                            <span className='px-2 py-0.5 bg-slate-100 dark:bg-neutral-900 text-[#64748B] dark:text-gray-400 border border-slate-200 dark:border-neutral-800 rounded-md font-sans text-[10px] font-medium'>
                                              后台驻留/空闲
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    )
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
        {aggregatedPageList.length > 30 && (
          <div className='mt-3 flex items-center justify-between text-xs text-[#64748B] dark:text-gray-400'>
            <span>
              当前展示 {showAllPages ? aggregatedPageList.length : 30} / {aggregatedPageList.length}{' '}
              个页面
            </span>
            <button
              type='button'
              onClick={() => setShowAllPages((prev) => !prev)}
              className='px-3 py-1.5 rounded-xl font-bold bg-slate-100 dark:bg-neutral-900 hover:bg-slate-200 dark:hover:bg-neutral-800 text-slate-700 dark:text-gray-300 transition-colors'
            >
              {showAllPages ? '收起至前 30 条' : `展开全部 (${aggregatedPageList.length} 条)`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
