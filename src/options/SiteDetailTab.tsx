import { Fragment, useMemo, useState } from 'react'
import {
  Clock,
  Globe,
  FileText,
  ChevronRight,
  ChevronDown,
  Activity,
  Zap,
  Tag,
  Timer,
  Search,
  ExternalLink,
  ShieldOff,
  ShieldCheck,
} from 'lucide-react'
import { AppSettings, PageVisitRecord, SiteCategoryId } from '../storage/types'
import { cleanDomain, isBlacklisted as checkBlacklisted, normalizeDomain } from '../storage/db'
import { SelectOption, CustomSelect } from '../components/CustomSelect'
import TooltipText from '../components/TooltipText'
import FaviconImg from '../components/FaviconImg'
import EChart from '../components/EChart'
import EmptyState from '../components/EmptyState'
import { useIsDark } from '../lib/useIsDark'
import {
  CATEGORY_MAP,
  getDomainCategory,
  getSiteLimitMinutes,
  SITE_CATEGORIES,
} from '../lib/categories'
import { createHourlyDistributionOption } from './charts'
import { formatMs, formatTimestamp, DomainAggregation } from './utils'

interface SiteDetailTabProps {
  selectedDomain: string
  onDomainChange: (domain: string) => void
  domainSelectOptions: SelectOption[]
  domainMap: Record<string, DomainAggregation>
  logs: PageVisitRecord[]
  settings: AppSettings
  onPatchSettings: (patch: Partial<AppSettings>, flashMsg?: string) => Promise<void>
}

const categorySelectOptions: SelectOption[] = SITE_CATEGORIES.map((c) => ({
  value: c.id,
  label: c.label,
  dotColor: c.color,
}))

const limitSelectOptions: SelectOption[] = [
  { value: '0', label: '不限制每日时长' },
  { value: '15', label: '每日限额 15 分钟' },
  { value: '30', label: '每日限额 30 分钟' },
  { value: '45', label: '每日限额 45 分钟' },
  { value: '60', label: '每日限额 1 小时' },
  { value: '120', label: '每日限额 2 小时' },
]

export default function SiteDetailTab({
  selectedDomain,
  onDomainChange,
  domainSelectOptions,
  domainMap,
  logs,
  settings,
  onPatchSettings,
}: SiteDetailTabProps) {
  const isDark = useIsDark()
  const [expandedUrls, setExpandedUrls] = useState<Record<string, boolean>>({})
  const [showAllPages, setShowAllPages] = useState(false)
  const [pageSearch, setPageSearch] = useState('')

  function toggleExpandUrl(url: string) {
    setExpandedUrls((prev) => ({ ...prev, [url]: !prev[url] }))
  }

  const mergeSubdomains = settings.mergeSubdomains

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

  const siteHourMap = useMemo(() => {
    const map = new Array(24).fill(0)
    for (const log of siteLogs) {
      if (log.hour >= 0 && log.hour < 24) {
        map[log.hour] += log.activeTimeMs
      }
    }
    return map
  }, [siteLogs])

  const siteHourOption = useMemo(
    () => createHourlyDistributionOption(siteHourMap, isDark),
    [siteHourMap, isDark],
  )

  const aggregatedPageList = useMemo(() => {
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
      if (log.title && log.title !== selectedDomain && log.title !== log.domain) {
        map[key].title = log.title
      }
    })

    const q = pageSearch.trim().toLowerCase()
    return Object.values(map)
      .filter((p) => !q || p.title.toLowerCase().includes(q) || p.url.toLowerCase().includes(q))
      .sort((a, b) => b.activeMs - a.activeMs)
  }, [siteLogs, selectedDomain, pageSearch])

  if (!selectedDomain) {
    return <EmptyState title='暂无可选网站，请先浏览网页' />
  }

  const currentActiveMs = domainMap[selectedDomain]?.active || 0
  const currentOpenMs = domainMap[selectedDomain]?.open || 0
  const focusRate =
    currentOpenMs > 0 ? Math.min(100, Math.round((currentActiveMs / currentOpenMs) * 100)) : 0

  const currentCatId = getDomainCategory(selectedDomain, settings.domainCategories)
  const currentCatMeta = CATEGORY_MAP[currentCatId]
  const currentLimitMin = getSiteLimitMinutes(selectedDomain, settings.siteLimits)
  const isBlocked = checkBlacklisted(selectedDomain, settings.blacklist)

  function handleCategoryChange(val: string) {
    const catId = val as SiteCategoryId
    const nextMap = {
      ...(settings.domainCategories || {}),
      [cleanDomain(selectedDomain)]: catId,
    }
    void onPatchSettings(
      { domainCategories: nextMap },
      `已将 ${selectedDomain} 分类更新为「${CATEGORY_MAP[catId].label}」`,
    )
  }

  function handleLimitChange(val: string) {
    const minutes = Number(val)
    const nextLimits = { ...(settings.siteLimits || {}) }
    const cleaned = cleanDomain(selectedDomain)
    if (minutes <= 0) {
      delete nextLimits[cleaned]
      void onPatchSettings({ siteLimits: nextLimits }, `已取消 ${selectedDomain} 的每日限额`)
    } else {
      nextLimits[cleaned] = minutes
      void onPatchSettings(
        { siteLimits: nextLimits },
        `已设定 ${selectedDomain} 每日限额 ${minutes} 分钟`,
      )
    }
  }

  function handleToggleBlacklist() {
    const cleaned = cleanDomain(selectedDomain)
    if (isBlocked) {
      const next = settings.blacklist.filter((rule) => {
        const cleanRule = cleanDomain(rule)
        if (cleanRule.startsWith('*.')) {
          const mainDomain = cleanRule.slice(2)
          return !(cleaned === mainDomain || cleaned.endsWith('.' + mainDomain))
        }
        return !(cleanRule === cleaned || cleaned.endsWith('.' + cleanRule))
      })
      void onPatchSettings({ blacklist: next }, `已恢复追踪 ${cleaned}`)
    } else {
      const next = Array.from(new Set([...settings.blacklist, cleaned]))
      void onPatchSettings({ blacklist: next }, `已将 ${cleaned} 加入黑名单`)
    }
  }

  return (
    <div className='space-y-5 animate-in fade-in duration-200'>
      {/* 顶部网站档案 Header 卡片 */}
      <div className='bento-card p-6 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4'>
        <div className='flex items-center space-x-4 min-w-0 flex-1 w-full'>
          <FaviconImg
            domain={selectedDomain}
            className='w-14 h-14 rounded-2xl object-contain shadow-sm border border-slate-100 dark:border-slate-800 p-1 shrink-0 bg-slate-50 dark:bg-slate-900'
          />
          <div className='min-w-0 flex-1'>
            <div className='flex flex-wrap items-center gap-2 min-w-0'>
              <h2 className='text-xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate max-w-full'>
                {domainMap[selectedDomain]?.title || selectedDomain}
              </h2>
              <span className='px-2.5 py-0.5 bg-blue-50 dark:bg-blue-950/70 text-[#2563EB] dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/80 rounded-lg text-xs font-mono font-bold shrink-0'>
                {selectedDomain}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border shrink-0 ${currentCatMeta.badgeClass}`}
              >
                {currentCatMeta.label}
              </span>
            </div>
            <p className='text-xs font-medium text-[#64748B] dark:text-slate-400 mt-1.5 truncate'>
              单站注意力深度档案 · 分类归属、每日限额与黑名单即时生效
            </p>
          </div>
        </div>

        {/* 右侧控制区：分类、限额、黑名单、切换网站 */}
        <div className='flex flex-wrap items-center gap-2.5 shrink-0'>
          <CustomSelect
            options={categorySelectOptions}
            value={currentCatId}
            onChange={handleCategoryChange}
            icon={<Tag className='w-3.5 h-3.5' />}
            className='w-36'
          />
          <CustomSelect
            options={limitSelectOptions}
            value={String(currentLimitMin || 0)}
            onChange={handleLimitChange}
            icon={<Timer className='w-3.5 h-3.5' />}
            className='w-44'
          />
          <button
            type='button'
            onClick={handleToggleBlacklist}
            className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
              isBlocked
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-300 hover:text-rose-600'
            }`}
          >
            {isBlocked ? (
              <>
                <ShieldCheck className='w-3.5 h-3.5' />
                <span>恢复追踪</span>
              </>
            ) : (
              <>
                <ShieldOff className='w-3.5 h-3.5' />
                <span>加入黑名单</span>
              </>
            )}
          </button>
          <CustomSelect
            options={domainSelectOptions}
            value={selectedDomain}
            onChange={onDomainChange}
            searchable
            icon={<Globe className='w-4 h-4' />}
            className='w-56'
          />
        </div>
      </div>

      {/* 单站核心数据指标卡片 */}
      <div className='grid grid-cols-1 md:grid-cols-3 gap-5'>
        <div className='bento-card p-5 space-y-2'>
          <div className='flex items-center justify-between text-[#2563EB] text-xs font-bold'>
            <span>单站实际活跃时间</span>
            <Activity className='w-4 h-4 text-[#2563EB]' />
          </div>
          <div className='text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-mono tabular-nums'>
            {formatMs(currentActiveMs)}
          </div>
          <div className='text-[11px] font-medium text-[#64748B] dark:text-slate-400'>
            真实鼠标/键盘交互有效时长
          </div>
        </div>

        <div className='bento-card p-5 space-y-2'>
          <div className='flex items-center justify-between text-emerald-600 dark:text-emerald-400 text-xs font-bold'>
            <span>单站访问页面</span>
            <FileText className='w-4 h-4 text-emerald-600 dark:text-emerald-400' />
          </div>
          <div className='flex items-baseline gap-1.5'>
            <span className='text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-mono tabular-nums'>
              {aggregatedPageList.length}
            </span>
            <span className='text-xs font-bold text-slate-400'>个页面</span>
          </div>
          <div className='text-[11px] font-medium text-[#64748B] dark:text-slate-400 tabular-nums'>
            累计 {siteLogs.length} 次访问切换
          </div>
        </div>

        <div className='bento-card p-5 space-y-2'>
          <div className='flex items-center justify-between text-[#BC4800] dark:text-amber-400 text-xs font-bold'>
            <span>单站专注率</span>
            <Zap className='w-4 h-4 text-[#BC4800] dark:text-amber-400' />
          </div>
          <div className='text-2xl font-bold text-[#BC4800] dark:text-amber-400 tracking-tight font-mono tabular-nums'>
            {focusRate}%
          </div>
          <div className='text-[11px] font-medium text-slate-400/80 dark:text-slate-500 tabular-nums'>
            总驻留参考 {formatMs(currentOpenMs)}
          </div>
        </div>
      </div>

      {/* 该站点专属 24 小时活跃时段分布 */}
      <div className='bento-card p-6'>
        <div className='flex items-center justify-between mb-3'>
          <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
            【{selectedDomain}】24 小时活跃时段分布
          </h3>
          <span className='text-xs text-[#64748B] dark:text-slate-400'>
            洞察您通常在一天中的哪些时段访问此站点
          </span>
        </div>
        <EChart
          option={siteHourOption}
          style={{ height: '210px' }}
          ariaLabel='单站24小时活跃分布图'
        />
      </div>

      {/* 页面明细与切页流水 */}
      <div className='bento-card p-6'>
        <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4'>
          <div>
            <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
              最常访问页面明细 ({selectedDomain} · 共 {aggregatedPageList.length} 页)
            </h3>
            <span className='text-xs text-[#64748B] dark:text-slate-400 font-medium'>
              悬停可查看完整标题/URL，点击行展开切页流水
            </span>
          </div>
          <div className='relative w-full sm:w-64'>
            <Search className='w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2' />
            <input
              type='text'
              placeholder='搜索子页面标题或 URL...'
              value={pageSearch}
              onChange={(e) => setPageSearch(e.target.value)}
              className='w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]'
            />
          </div>
        </div>

        <div className='overflow-x-auto max-h-[600px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 relative'>
          <table className='w-full min-w-[820px] table-fixed text-left text-xs border-collapse'>
            <thead className='bg-slate-50 dark:bg-slate-900 text-[#64748B] dark:text-slate-400 font-bold sticky top-0 z-20 shadow-sm'>
              <tr>
                <th className='py-3 px-3.5 border-b border-r border-slate-200 dark:border-slate-800 sticky left-0 z-30 bg-slate-50 dark:bg-slate-900 w-[32%] min-w-[240px] whitespace-nowrap'>
                  页面标题
                </th>
                <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[34%] min-w-[240px] whitespace-nowrap'>
                  页面 URL
                </th>
                <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[10%] min-w-[88px] text-right whitespace-nowrap'>
                  切换次数
                </th>
                <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[13%] min-w-[116px] text-right whitespace-nowrap'>
                  累计活跃
                </th>
                <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[11%] min-w-[100px] text-right whitespace-nowrap'>
                  最近访问
                </th>
              </tr>
            </thead>
            <tbody className='divide-y divide-slate-100 dark:divide-slate-800/80'>
              {(showAllPages ? aggregatedPageList : aggregatedPageList.slice(0, 30)).map((page) => {
                const isExpanded = !!expandedUrls[page.url]
                const sortedSessions = [...page.sessions].sort((a, b) => b.timestamp - a.timestamp)

                return (
                  <Fragment key={page.url}>
                    <tr
                      onClick={() => toggleExpandUrl(page.url)}
                      className={`group cursor-pointer transition-colors ${
                        isExpanded
                          ? 'bg-blue-50/60 dark:bg-blue-950/50'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <td
                        className={`py-3 px-3.5 font-semibold text-slate-800 dark:text-slate-200 sticky left-0 z-10 border-r border-slate-200 dark:border-slate-800 shadow-sm align-middle ${
                          isExpanded
                            ? 'bg-blue-50 dark:bg-slate-900'
                            : 'bg-white dark:bg-[#111827] group-hover:bg-slate-50 dark:group-hover:bg-slate-800'
                        }`}
                      >
                        <div className='flex items-center gap-2 min-w-0'>
                          {isExpanded ? (
                            <ChevronDown className='w-4 h-4 text-[#2563EB] shrink-0' />
                          ) : (
                            <ChevronRight className='w-4 h-4 text-slate-400 shrink-0' />
                          )}
                          <TooltipText
                            text={page.title || '无标题'}
                            fullWidth
                            className='font-bold text-slate-900 dark:text-white'
                          />
                        </div>
                      </td>
                      <td className='py-3 px-3.5 text-[#64748B] dark:text-slate-400 font-mono align-middle'>
                        <div className='flex items-center gap-1.5 min-w-0'>
                          <div className='flex-1 min-w-0'>
                            <TooltipText text={page.url} fullWidth asMonospace />
                          </div>
                          <a
                            href={page.url}
                            target='_blank'
                            rel='noreferrer'
                            onClick={(e) => e.stopPropagation()}
                            title='在新标签页中打开此链接'
                            className='p-1 rounded-md text-slate-400 hover:text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/60 shrink-0 transition-colors'
                          >
                            <ExternalLink className='w-3 h-3' />
                          </a>
                        </div>
                      </td>
                      <td className='py-3 px-3.5 font-bold text-slate-700 dark:text-slate-300 text-right whitespace-nowrap tabular-nums align-middle'>
                        <span className='px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700'>
                          {page.visitCount} 次
                        </span>
                      </td>
                      <td className='py-3 px-3.5 text-right whitespace-nowrap tabular-nums align-middle'>
                        <div className='text-[#2563EB] dark:text-blue-400 font-bold'>
                          {formatMs(page.activeMs)}
                        </div>
                        <div className='text-[10px] text-slate-400/80 dark:text-slate-500 font-normal mt-0.5'>
                          驻留 {formatMs(page.openMs)}
                        </div>
                      </td>
                      <td className='py-3 px-3.5 text-[#64748B] dark:text-slate-400 text-right whitespace-nowrap tabular-nums align-middle'>
                        {page.lastDate}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className='bg-slate-50/80 dark:bg-slate-900/70'>
                        <td
                          colSpan={5}
                          className='p-4 border-t border-b border-blue-100 dark:border-blue-900'
                        >
                          <div className='bg-white dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-inner'>
                            <h4 className='text-xs font-bold text-slate-900 dark:text-white mb-3 flex items-center space-x-2'>
                              <Clock className='w-3.5 h-3.5 text-[#2563EB]' />
                              <span>【{page.title}】每次切换/访问的具体时间点与时长记录流水</span>
                            </h4>

                            <div className='max-h-60 overflow-y-auto rounded-lg border border-slate-100 dark:border-slate-800'>
                              <table className='w-full text-left text-[11px] font-mono'>
                                <thead className='bg-slate-100 dark:bg-slate-900 text-[#64748B] dark:text-slate-400 font-bold sticky top-0 z-10'>
                                  <tr>
                                    <th className='p-2 w-12 text-center whitespace-nowrap'>#</th>
                                    <th className='p-2 whitespace-nowrap'>具体切换时刻</th>
                                    <th className='p-2 text-right whitespace-nowrap'>
                                      本次活跃时长
                                    </th>
                                    <th className='p-2 text-right whitespace-nowrap'>驻留参考</th>
                                    <th className='p-2 whitespace-nowrap'>状态标识</th>
                                  </tr>
                                </thead>
                                <tbody className='divide-y divide-slate-100 dark:divide-slate-800'>
                                  {sortedSessions.map((sess, sIdx) => {
                                    const isSessionActive = sess.activeTimeMs > 0
                                    return (
                                      <tr
                                        key={
                                          sess.id ??
                                          `${sess.date}-${sess.hour}-${sess.timestamp}-${sIdx}`
                                        }
                                        className='hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                      >
                                        <td className='p-2 text-center text-slate-400 dark:text-slate-500 font-bold tabular-nums'>
                                          {sortedSessions.length - sIdx}
                                        </td>
                                        <td className='p-2 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums'>
                                          {sess.date} {formatTimestamp(sess.timestamp)}
                                        </td>
                                        <td className='p-2 font-bold text-[#2563EB] text-right whitespace-nowrap tabular-nums'>
                                          {formatMs(sess.activeTimeMs)}
                                        </td>
                                        <td className='p-2 text-[10px] text-slate-400 dark:text-slate-500 font-normal text-right whitespace-nowrap tabular-nums'>
                                          {formatMs(sess.openTimeMs)}
                                        </td>
                                        <td className='p-2 whitespace-nowrap'>
                                          {isSessionActive ? (
                                            <span className='px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-[#2563EB] dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-md font-sans text-[10px] font-bold'>
                                              前台聚焦活跃
                                            </span>
                                          ) : (
                                            <span className='px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md font-sans text-[10px] font-medium'>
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
          <div className='mt-3 flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400'>
            <span>
              当前展示 {showAllPages ? aggregatedPageList.length : 30} / {aggregatedPageList.length}{' '}
              个页面
            </span>
            <button
              type='button'
              onClick={() => setShowAllPages((prev) => !prev)}
              className='px-3 py-1.5 rounded-xl font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors'
            >
              {showAllPages ? '收起至前 30 条' : `展开全部 (${aggregatedPageList.length} 条)`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
