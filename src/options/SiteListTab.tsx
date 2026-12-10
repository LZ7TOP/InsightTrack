import { useEffect, useMemo, useState } from 'react'
import { Search, ArrowUpDown, ExternalLink, ShieldOff, ShieldCheck } from 'lucide-react'
import { AppSettings, SiteCategoryId } from '../storage/types'
import { cleanDomain, isBlacklisted as checkBlacklisted } from '../storage/db'
import { CustomSelect, SelectOption } from '../components/CustomSelect'
import FaviconImg from '../components/FaviconImg'
import TooltipText from '../components/TooltipText'
import EmptyState from '../components/EmptyState'
import {
  CATEGORY_MAP,
  getDomainCategory,
  getSiteLimitMinutes,
  SITE_CATEGORIES,
} from '../lib/categories'
import { SiteListItem, formatMs } from './utils'

type SortKey = 'active' | 'open' | 'visits' | 'focus'
type CategoryFilter = 'all' | SiteCategoryId

interface SiteListTabProps {
  siteList: SiteListItem[]
  settings: AppSettings
  initialCategoryFilter?: CategoryFilter
  onCategoryFilterChange?: (cat: CategoryFilter) => void
  onJumpToDetail: (domain: string) => void
  onPatchSettings: (patch: Partial<AppSettings>, flashMsg?: string) => Promise<void>
}

const sortOptions: SelectOption[] = [
  { value: 'active', label: '按实际活跃时间' },
  { value: 'visits', label: '按访问/切换次数' },
  { value: 'focus', label: '按专注率' },
  { value: 'open', label: '按总驻留时间 (参考)' },
]

const categoryOptions: SelectOption[] = SITE_CATEGORIES.map((c) => ({
  value: c.id,
  label: c.label,
  dotColor: c.color,
}))

const limitOptions: SelectOption[] = [
  { value: '0', label: '不限' },
  { value: '15', label: '15m/天' },
  { value: '30', label: '30m/天' },
  { value: '45', label: '45m/天' },
  { value: '60', label: '1h/天' },
  { value: '120', label: '2h/天' },
]

export default function SiteListTab({
  siteList,
  settings,
  initialCategoryFilter = 'all',
  onCategoryFilterChange,
  onJumpToDetail,
  onPatchSettings,
}: SiteListTabProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState<SortKey>('active')
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>(initialCategoryFilter)

  useEffect(() => {
    setCategoryFilter(initialCategoryFilter)
  }, [initialCategoryFilter])

  function handleSelectCategoryFilter(cat: CategoryFilter) {
    setCategoryFilter(cat)
    onCategoryFilterChange?.(cat)
  }

  // 统计各分类站点数量
  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: siteList.length,
      work: 0,
      study: 0,
      tools: 0,
      social: 0,
      entertainment: 0,
      shopping: 0,
      other: 0,
    }
    for (const item of siteList) {
      const cat = getDomainCategory(item.domain, settings.domainCategories)
      counts[cat] += 1
    }
    return counts
  }, [siteList, settings.domainCategories])

  const filteredSiteList = useMemo(
    () =>
      siteList
        .filter((item) => {
          const matchesSearch =
            item.domain.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.title.toLowerCase().includes(searchTerm.toLowerCase())
          if (!matchesSearch) return false
          if (categoryFilter === 'all') return true
          return getDomainCategory(item.domain, settings.domainCategories) === categoryFilter
        })
        .sort((a, b) => {
          if (sortBy === 'active') return b.activeTimeMs - a.activeTimeMs
          if (sortBy === 'open') return b.openTimeMs - a.openTimeMs
          if (sortBy === 'visits') return b.visits - a.visits
          if (sortBy === 'focus') return b.focusRate - a.focusRate
          return 0
        }),
    [siteList, searchTerm, categoryFilter, sortBy, settings.domainCategories],
  )

  const summaryStats = useMemo(() => {
    const active = filteredSiteList.reduce((s, i) => s + i.activeTimeMs, 0)
    const open = filteredSiteList.reduce((s, i) => s + i.openTimeMs, 0)
    const focus = open > 0 ? Math.round((active / open) * 100) : 0
    return { active, open, focus }
  }, [filteredSiteList])

  function handleChangeDomainCategory(domain: string, categoryId: SiteCategoryId) {
    const nextMap = {
      ...(settings.domainCategories || {}),
      [cleanDomain(domain)]: categoryId,
    }
    void onPatchSettings(
      { domainCategories: nextMap },
      `已将 ${domain} 分类设为「${CATEGORY_MAP[categoryId].label}」`,
    )
  }

  function handleChangeDomainLimit(domain: string, val: string) {
    const mins = Number(val)
    const nextLimits = { ...(settings.siteLimits || {}) }
    const cleaned = cleanDomain(domain)
    if (mins <= 0) {
      delete nextLimits[cleaned]
      void onPatchSettings({ siteLimits: nextLimits }, `已取消 ${domain} 的每日限额`)
    } else {
      nextLimits[cleaned] = mins
      void onPatchSettings({ siteLimits: nextLimits }, `已设定 ${domain} 每日限额 ${mins} 分钟`)
    }
  }

  function handleToggleBlacklist(domain: string) {
    const cleaned = cleanDomain(domain)
    const currentlyBlocked = checkBlacklisted(cleaned, settings.blacklist)
    if (currentlyBlocked) {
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
    <div className='space-y-5'>
      {/* 搜索、分类胶囊与排序工具栏 */}
      <div className='bento-card p-4 space-y-3'>
        <div className='flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3'>
          <div className='flex-1 relative'>
            <Search className='w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2' />
            <input
              type='text'
              placeholder='搜索网站名称或域名 (如: github.com)...'
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className='w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]'
            />
          </div>
          <div className='flex items-center space-x-2 shrink-0'>
            <span className='text-xs font-bold text-[#64748B] dark:text-slate-400'>排序规则:</span>
            <CustomSelect
              options={sortOptions}
              value={sortBy}
              onChange={(val) => setSortBy(val as SortKey)}
              icon={<ArrowUpDown className='w-3.5 h-3.5' />}
              className='w-44'
            />
          </div>
        </div>

        {/* 分类筛选胶囊栏 */}
        <div className='flex flex-wrap items-center gap-2 pt-1'>
          <button
            type='button'
            onClick={() => handleSelectCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
              categoryFilter === 'all'
                ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm shadow-blue-500/20'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            全部 ({categoryCounts.all})
          </button>

          {SITE_CATEGORIES.map((cat) => {
            const count = categoryCounts[cat.id]
            const active = categoryFilter === cat.id
            return (
              <button
                key={cat.id}
                type='button'
                onClick={() => handleSelectCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm shadow-blue-500/20'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${active ? 'bg-white' : cat.dotClass}`} />
                <span>
                  {cat.label} ({count})
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 网站列表表格 */}
      <div className='bento-card p-6'>
        <div className='flex flex-wrap items-center justify-between gap-2 mb-4'>
          <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
            完整网站访问明细 (共 {filteredSiteList.length} 个网站)
          </h3>
          <div className='flex flex-wrap items-center gap-3 text-xs font-semibold text-[#64748B] dark:text-slate-400 tabular-nums'>
            <span>
              筛选活跃 <b className='text-[#2563EB]'>{formatMs(summaryStats.active)}</b>
            </span>
            <span>·</span>
            <span>
              综合专注率 <b className='text-[#BC4800] dark:text-amber-400'>{summaryStats.focus}%</b>
            </span>
            <span className='text-[11px] font-normal text-slate-400 dark:text-slate-500'>
              (驻留参考 {formatMs(summaryStats.open)})
            </span>
          </div>
        </div>

        {filteredSiteList.length === 0 ? (
          <EmptyState title='暂无匹配的网站记录' />
        ) : (
          <div className='overflow-x-auto max-h-[600px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 relative'>
            <table className='w-full min-w-[920px] table-fixed text-left text-xs border-collapse'>
              <thead className='bg-slate-50 dark:bg-slate-900 text-[#64748B] dark:text-slate-400 font-bold sticky top-0 z-20 shadow-sm'>
                <tr>
                  <th className='py-3 px-3.5 sticky left-0 z-30 bg-slate-50 dark:bg-slate-900 w-[30%] min-w-[240px] border-b border-r border-slate-200 dark:border-slate-800 whitespace-nowrap'>
                    网站
                  </th>
                  <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[128px] whitespace-nowrap'>
                    分类
                  </th>
                  <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[108px] whitespace-nowrap'>
                    每日限额
                  </th>
                  <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[116px] text-right whitespace-nowrap'>
                    访问次数
                  </th>
                  <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[136px] text-right whitespace-nowrap'>
                    实际活跃
                  </th>
                  <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[118px] whitespace-nowrap'>
                    专注率
                  </th>
                  <th className='py-3 px-3.5 border-b border-slate-200 dark:border-slate-800 w-[112px] text-center whitespace-nowrap'>
                    快捷操作
                  </th>
                </tr>
              </thead>
              <tbody className='divide-y divide-slate-100 dark:divide-slate-800/80'>
                {filteredSiteList.map((site) => {
                  const catId = getDomainCategory(site.domain, settings.domainCategories)
                  const catMeta = CATEGORY_MAP[catId]
                  const limitMin = getSiteLimitMinutes(site.domain, settings.siteLimits)
                  const blocked = checkBlacklisted(site.domain, settings.blacklist)

                  return (
                    <tr
                      key={site.domain}
                      className='group hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors'
                    >
                      {/* 网站图标 + 标题 + 域名（固定列，无水平穿透） */}
                      <td className='py-3 px-3.5 font-semibold text-slate-800 dark:text-slate-200 sticky left-0 z-10 bg-white dark:bg-[#111827] group-hover:bg-slate-50 dark:group-hover:bg-slate-800 border-r border-slate-200 dark:border-slate-800 shadow-sm align-middle'>
                        <button
                          type='button'
                          onClick={() => onJumpToDetail(site.domain)}
                          className='w-full text-left flex items-center gap-3 min-w-0'
                        >
                          <FaviconImg
                            domain={site.domain}
                            className='w-6 h-6 rounded-lg object-contain shrink-0'
                          />
                          <div className='min-w-0 flex-1'>
                            <TooltipText
                              text={site.title}
                              fullWidth
                              className='font-bold text-slate-900 dark:text-white group-hover:text-[#2563EB] transition-colors'
                            />
                            <span className='block text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate mt-0.5'>
                              {site.domain}
                            </span>
                          </div>
                        </button>
                      </td>
                      <td className='py-3 px-3.5 whitespace-nowrap align-middle'>
                        <CustomSelect
                          usePortal
                          size='sm'
                          options={categoryOptions}
                          value={catId}
                          onChange={(val) =>
                            handleChangeDomainCategory(site.domain, val as SiteCategoryId)
                          }
                          triggerClassName={`rounded-lg px-2.5 py-1 text-[11px] ${catMeta.badgeClass}`}
                          className='w-[110px]'
                        />
                      </td>
                      <td className='py-3 px-3.5 whitespace-nowrap align-middle'>
                        <CustomSelect
                          usePortal
                          size='sm'
                          options={limitOptions}
                          value={String(limitMin || 0)}
                          onChange={(val) => handleChangeDomainLimit(site.domain, val)}
                          triggerClassName={
                            limitMin !== null
                              ? 'rounded-lg px-2.5 py-1 text-[11px] bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800'
                              : undefined
                          }
                          className='w-[92px]'
                        />
                      </td>
                      <td className='py-3 px-3.5 text-right whitespace-nowrap tabular-nums align-middle'>
                        <span className='font-bold text-slate-700 dark:text-slate-300'>
                          {site.visits} 次
                        </span>
                        <span className='text-[11px] text-slate-400 dark:text-slate-500 font-normal ml-1'>
                          · {site.urlCount} 页
                        </span>
                      </td>
                      <td className='py-3 px-3.5 text-right whitespace-nowrap tabular-nums align-middle'>
                        <div className='font-bold text-[#2563EB] dark:text-blue-400'>
                          {formatMs(site.activeTimeMs)}
                        </div>
                        <div className='text-[10px] text-slate-400/80 dark:text-slate-500 font-normal mt-0.5'>
                          驻留 {formatMs(site.openTimeMs)}
                        </div>
                      </td>
                      <td className='py-3 px-3.5 whitespace-nowrap align-middle'>
                        <div className='flex items-center gap-2'>
                          <div className='flex-1 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden'>
                            <div
                              className='bg-[#2563EB] h-full rounded-full'
                              style={{ width: `${site.focusRate}%` }}
                            />
                          </div>
                          <span className='w-9 text-right font-bold text-xs text-slate-700 dark:text-slate-300 tabular-nums'>
                            {site.focusRate}%
                          </span>
                        </div>
                      </td>
                      <td className='py-3 px-3.5 text-center whitespace-nowrap align-middle'>
                        <div className='inline-flex items-center gap-1.5'>
                          <button
                            type='button'
                            onClick={() => onJumpToDetail(site.domain)}
                            className='px-2.5 py-1.5 bg-[#2563EB]/10 text-[#2563EB] hover:bg-[#2563EB]/20 border border-[#2563EB]/30 rounded-xl font-bold text-[11px] inline-flex items-center space-x-1 transition-all'
                          >
                            <span>下钻</span>
                            <ExternalLink className='w-3 h-3' />
                          </button>
                          <button
                            type='button'
                            onClick={() => handleToggleBlacklist(site.domain)}
                            title={blocked ? '移出黑名单恢复追踪' : '加入黑名单忽略统计'}
                            className={`p-1.5 rounded-xl border transition-all ${
                              blocked
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-rose-600'
                            }`}
                          >
                            {blocked ? (
                              <ShieldCheck className='w-3.5 h-3.5' />
                            ) : (
                              <ShieldOff className='w-3.5 h-3.5' />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
