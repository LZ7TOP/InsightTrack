import { useEffect, useMemo, useState } from 'react'
import {
  GitCompare,
  Calendar,
  Activity,
  Zap,
  TrendingUp,
  TrendingDown,
  Swords,
  ArrowLeftRight,
} from 'lucide-react'
import { PageVisitRecord, SiteCategoryId } from '../storage/types'
import {
  getDateOffsetStr,
  getLastNDaysRange,
  getLocalDateStr,
  getVisitLogsByDateRange,
  normalizeDomain,
} from '../storage/db'
import { CustomSelect, SelectOption } from '../components/CustomSelect'
import FaviconImg from '../components/FaviconImg'
import EChart from '../components/EChart'
import EmptyState from '../components/EmptyState'
import { SkeletonChart } from '../components/Skeleton'
import { useIsDark } from '../lib/useIsDark'
import { CATEGORY_MAP, getDomainCategory } from '../lib/categories'
import { createDualSiteCompareChartOption, createPeriodCompareChartOption } from './charts'
import { computeDeltaPercent, formatMs } from './utils'

type CompareMode = 'period' | 'dual_site'
type PeriodPreset = 'today_vs_yesterday' | '7d_vs_prev7d' | '30d_vs_prev30d'

interface CompareTabProps {
  domainSelectOptions: SelectOption[]
  initialDomain: string
  mergeSubdomains?: boolean
  customCategories?: Record<string, SiteCategoryId>
}

const ALL_SITES_VALUE = '__ALL__'

const periodPresetOptions: SelectOption[] = [
  { value: 'today_vs_yesterday', label: '今日 vs 昨日（按小时）' },
  { value: '7d_vs_prev7d', label: '近 7 天 vs 前 7 天' },
  { value: '30d_vs_prev30d', label: '近 30 天 vs 前 30 天' },
]

const dualRangeOptions: SelectOption[] = [
  { value: '7', label: '近 7 天趋势对比' },
  { value: '14', label: '近 14 天趋势对比' },
  { value: '30', label: '近 30 天趋势对比' },
]

export default function CompareTab({
  domainSelectOptions,
  initialDomain,
  mergeSubdomains = false,
  customCategories,
}: CompareTabProps) {
  const isDark = useIsDark()
  const [mode, setMode] = useState<CompareMode>('period')

  // 独立拉取近 30 天全部站点列表，避免受顶部「今日」筛选限制
  const [recentDomainOptions, setRecentDomainOptions] =
    useState<SelectOption[]>(domainSelectOptions)

  useEffect(() => {
    let cancelled = false
    const last30 = getLastNDaysRange(30)
    getVisitLogsByDateRange(last30.start, last30.end)
      .then((logs) => {
        if (cancelled) return
        const totals = new Map<string, number>()
        for (const l of logs) {
          const dom = normalizeDomain(l.domain, mergeSubdomains)
          totals.set(dom, (totals.get(dom) || 0) + l.activeTimeMs)
        }
        const opts: SelectOption[] = Array.from(totals.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([dom, ms]) => ({
            value: dom,
            label: dom,
            subLabel: formatMs(ms),
          }))
        if (opts.length > 0) {
          setRecentDomainOptions(opts)
        } else {
          setRecentDomainOptions(domainSelectOptions)
        }
      })
      .catch(() => {
        if (!cancelled) setRecentDomainOptions(domainSelectOptions)
      })
    return () => {
      cancelled = true
    }
  }, [mergeSubdomains, domainSelectOptions])

  // 周期对比状态
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('7d_vs_prev7d')
  const [periodDomain, setPeriodDomain] = useState<string>(ALL_SITES_VALUE)
  const [currentPeriodLogs, setCurrentPeriodLogs] = useState<PageVisitRecord[]>([])
  const [prevPeriodLogs, setPrevPeriodLogs] = useState<PageVisitRecord[]>([])
  const [loadingPeriod, setLoadingPeriod] = useState<boolean>(true)

  // 双站 PK 状态
  const [siteA, setSiteA] = useState<string>(initialDomain || recentDomainOptions[0]?.value || '')
  const [siteB, setSiteB] = useState<string>(
    recentDomainOptions[1]?.value || recentDomainOptions[0]?.value || '',
  )
  const [dualDays, setDualDays] = useState<number>(7)
  const [dualLogs, setDualLogs] = useState<PageVisitRecord[]>([])
  const [loadingDual, setLoadingDual] = useState<boolean>(false)

  // 保证双站选择有效
  useEffect(() => {
    const valid = recentDomainOptions.map((o) => o.value)
    if (valid.length === 0) return
    if (!siteA || !valid.includes(siteA)) {
      setSiteA(valid.includes(initialDomain) ? initialDomain : valid[0])
    }
    if (!siteB || !valid.includes(siteB)) {
      setSiteB(valid[1] || valid[0])
    }
  }, [recentDomainOptions, initialDomain, siteA, siteB])

  const periodScopeOptions = useMemo<SelectOption[]>(
    () => [{ value: ALL_SITES_VALUE, label: '全部网站（全局视角）' }, ...recentDomainOptions],
    [recentDomainOptions],
  )

  // 独立拉取「当前周期」与「上一对比周期」数据
  useEffect(() => {
    if (mode !== 'period') return
    let cancelled = false
    setLoadingPeriod(true)

    const today = getLocalDateStr()
    let curStart = today
    let curEnd = today
    let prevStart = getDateOffsetStr(today, -1)
    let prevEnd = prevStart

    if (periodPreset === '7d_vs_prev7d') {
      const r = getLastNDaysRange(7, today)
      curStart = r.start
      curEnd = r.end
      prevEnd = getDateOffsetStr(curStart, -1)
      prevStart = getDateOffsetStr(prevEnd, -6)
    } else if (periodPreset === '30d_vs_prev30d') {
      const r = getLastNDaysRange(30, today)
      curStart = r.start
      curEnd = r.end
      prevEnd = getDateOffsetStr(curStart, -1)
      prevStart = getDateOffsetStr(prevEnd, -29)
    }

    Promise.all([
      getVisitLogsByDateRange(curStart, curEnd),
      getVisitLogsByDateRange(prevStart, prevEnd),
    ])
      .then(([cur, prev]) => {
        if (cancelled) return
        setCurrentPeriodLogs(cur)
        setPrevPeriodLogs(prev)
      })
      .catch((err) => console.error('Error loading period compare logs:', err))
      .finally(() => {
        if (!cancelled) setLoadingPeriod(false)
      })

    return () => {
      cancelled = true
    }
  }, [mode, periodPreset])

  // 独立拉取双站 PK 近 N 天日志
  useEffect(() => {
    if (mode !== 'dual_site') return
    let cancelled = false
    setLoadingDual(true)
    const range = getLastNDaysRange(dualDays)

    getVisitLogsByDateRange(range.start, range.end)
      .then((res) => {
        if (!cancelled) setDualLogs(res)
      })
      .catch((err) => console.error('Error loading dual site logs:', err))
      .finally(() => {
        if (!cancelled) setLoadingDual(false)
      })

    return () => {
      cancelled = true
    }
  }, [mode, dualDays])

  // 计算周期对比指标与图表数据
  const periodAnalytics = useMemo(() => {
    const filterLog = (l: PageVisitRecord) =>
      periodDomain === ALL_SITES_VALUE ||
      normalizeDomain(l.domain, mergeSubdomains) === normalizeDomain(periodDomain, mergeSubdomains)

    const curFiltered = currentPeriodLogs.filter(filterLog)
    const prevFiltered = prevPeriodLogs.filter(filterLog)

    const curActive = curFiltered.reduce((s, l) => s + l.activeTimeMs, 0)
    const curOpen = curFiltered.reduce((s, l) => s + l.openTimeMs, 0)
    const prevActive = prevFiltered.reduce((s, l) => s + l.activeTimeMs, 0)
    const prevOpen = prevFiltered.reduce((s, l) => s + l.openTimeMs, 0)

    const curFocus = curOpen > 0 ? Math.round((curActive / curOpen) * 100) : 0
    const prevFocus = prevOpen > 0 ? Math.round((prevActive / prevOpen) * 100) : 0

    const today = getLocalDateStr()
    let labels: string[] = []
    let curSeries: number[] = []
    let prevSeries: number[] = []

    if (periodPreset === 'today_vs_yesterday') {
      labels = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}时`)
      curSeries = new Array(24).fill(0)
      prevSeries = new Array(24).fill(0)
      curFiltered.forEach((l) => {
        if (l.hour >= 0 && l.hour < 24) curSeries[l.hour] += l.activeTimeMs
      })
      prevFiltered.forEach((l) => {
        if (l.hour >= 0 && l.hour < 24) prevSeries[l.hour] += l.activeTimeMs
      })
    } else {
      const days = periodPreset === '7d_vs_prev7d' ? 7 : 30
      const curRange = getLastNDaysRange(days, today)
      const prevEnd = getDateOffsetStr(curRange.start, -1)
      const prevStart = getDateOffsetStr(prevEnd, -(days - 1))

      const curDayMap = new Map<string, number>()
      const prevDayMap = new Map<string, number>()
      curFiltered.forEach((l) =>
        curDayMap.set(l.date, (curDayMap.get(l.date) || 0) + l.activeTimeMs),
      )
      prevFiltered.forEach((l) =>
        prevDayMap.set(l.date, (prevDayMap.get(l.date) || 0) + l.activeTimeMs),
      )

      labels = []
      curSeries = []
      prevSeries = []
      for (let i = 0; i < days; i++) {
        const cDate = getDateOffsetStr(curRange.start, i)
        const pDate = getDateOffsetStr(prevStart, i)
        labels.push(`${cDate.slice(5)}`)
        curSeries.push(curDayMap.get(cDate) || 0)
        prevSeries.push(prevDayMap.get(pDate) || 0)
      }
    }

    const currentLabel =
      periodPreset === 'today_vs_yesterday'
        ? '今日'
        : periodPreset === '7d_vs_prev7d'
          ? '近 7 天'
          : '近 30 天'
    const previousLabel =
      periodPreset === 'today_vs_yesterday'
        ? '昨日'
        : periodPreset === '7d_vs_prev7d'
          ? '前 7 天'
          : '前 30 天'

    return {
      curActive,
      prevActive,
      curFocus,
      prevFocus,
      activeDelta: computeDeltaPercent(curActive, prevActive),
      focusDelta: curFocus - prevFocus,
      labels,
      curSeries,
      prevSeries,
      currentLabel,
      previousLabel,
    }
  }, [currentPeriodLogs, prevPeriodLogs, periodDomain, periodPreset, mergeSubdomains])

  const periodChartOption = useMemo(
    () =>
      createPeriodCompareChartOption(
        periodAnalytics.labels,
        periodAnalytics.curSeries,
        periodAnalytics.prevSeries,
        periodAnalytics.currentLabel,
        periodAnalytics.previousLabel,
        isDark,
      ),
    [periodAnalytics, isDark],
  )

  // 计算双站 PK 数据
  const dualAnalytics = useMemo(() => {
    const range = getLastNDaysRange(dualDays)
    const dates: string[] = []
    for (let i = 0; i < dualDays; i++) {
      dates.push(getDateOffsetStr(range.start, i))
    }

    const normA = normalizeDomain(siteA, mergeSubdomains)
    const normB = normalizeDomain(siteB, mergeSubdomains)

    const mapA = new Map<string, number>()
    const mapB = new Map<string, number>()
    let activeA = 0
    let openA = 0
    let activeB = 0
    let openB = 0

    for (const l of dualLogs) {
      const dom = normalizeDomain(l.domain, mergeSubdomains)
      if (normA && dom === normA) {
        activeA += l.activeTimeMs
        openA += l.openTimeMs
        mapA.set(l.date, (mapA.get(l.date) || 0) + l.activeTimeMs)
      }
      if (normB && dom === normB) {
        activeB += l.activeTimeMs
        openB += l.openTimeMs
        mapB.set(l.date, (mapB.get(l.date) || 0) + l.activeTimeMs)
      }
    }

    return {
      dates: dates.map((d) => d.slice(5)),
      seriesA: dates.map((d) => mapA.get(d) || 0),
      seriesB: dates.map((d) => mapB.get(d) || 0),
      activeA,
      openA,
      focusA: openA > 0 ? Math.round((activeA / openA) * 100) : 0,
      activeB,
      openB,
      focusB: openB > 0 ? Math.round((activeB / openB) * 100) : 0,
    }
  }, [dualLogs, dualDays, siteA, siteB, mergeSubdomains])

  const dualChartOption = useMemo(
    () =>
      createDualSiteCompareChartOption(
        dualAnalytics.dates,
        siteA || '站点 A',
        dualAnalytics.seriesA,
        siteB || '站点 B',
        dualAnalytics.seriesB,
        isDark,
      ),
    [dualAnalytics, siteA, siteB, isDark],
  )

  function handleSwapSites() {
    setSiteA(siteB)
    setSiteB(siteA)
  }

  return (
    <div className='space-y-5 animate-in fade-in duration-200'>
      {/* 顶部模式切换 + 控制条 */}
      <div className='bento-card p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4'>
        {/* 分段模式切换器 */}
        <div className='inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800'>
          <button
            type='button'
            onClick={() => setMode('period')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              mode === 'period'
                ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className='w-3.5 h-3.5' />
            <span>周期对比</span>
          </button>
          <button
            type='button'
            onClick={() => setMode('dual_site')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              mode === 'dual_site'
                ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Swords className='w-3.5 h-3.5' />
            <span>双站 PK</span>
          </button>
        </div>

        {mode === 'period' ? (
          <div className='flex flex-wrap items-center gap-3'>
            <CustomSelect
              options={periodPresetOptions}
              value={periodPreset}
              onChange={(v) => setPeriodPreset(v as PeriodPreset)}
              icon={<Calendar className='w-3.5 h-3.5' />}
              className='w-52'
            />
            <CustomSelect
              options={periodScopeOptions}
              value={periodDomain}
              onChange={setPeriodDomain}
              searchable
              icon={<GitCompare className='w-3.5 h-3.5' />}
              className='w-56'
            />
          </div>
        ) : (
          <div className='flex flex-wrap items-center gap-2'>
            <CustomSelect
              options={recentDomainOptions}
              value={siteA}
              onChange={setSiteA}
              searchable
              className='w-48'
              placeholder='选择站点 A'
            />
            <button
              type='button'
              onClick={handleSwapSites}
              title='互换对比站点'
              className='p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 transition-colors'
            >
              <ArrowLeftRight className='w-3.5 h-3.5' />
            </button>
            <CustomSelect
              options={recentDomainOptions}
              value={siteB}
              onChange={setSiteB}
              searchable
              className='w-48'
              placeholder='选择站点 B'
            />
            <CustomSelect
              options={dualRangeOptions}
              value={String(dualDays)}
              onChange={(v) => setDualDays(Number(v))}
              className='w-44'
            />
          </div>
        )}
      </div>

      {mode === 'period' ? (
        loadingPeriod ? (
          <SkeletonChart />
        ) : (
          <>
            {/* 周期对比 3 张 KPI 卡 */}
            <div className='grid grid-cols-1 md:grid-cols-3 gap-5'>
              <div className='bento-card p-5 space-y-2'>
                <div className='flex items-center justify-between text-[#2563EB] text-xs font-bold'>
                  <span>{periodAnalytics.currentLabel}实际活跃</span>
                  <Activity className='w-4 h-4' />
                </div>
                <div className='flex items-baseline justify-between gap-2'>
                  <span className='text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums'>
                    {formatMs(periodAnalytics.curActive)}
                  </span>
                  {periodAnalytics.activeDelta !== null && (
                    <span
                      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        periodAnalytics.activeDelta >= 0
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                      }`}
                    >
                      {periodAnalytics.activeDelta >= 0 ? (
                        <TrendingUp className='w-3 h-3' />
                      ) : (
                        <TrendingDown className='w-3 h-3' />
                      )}
                      {periodAnalytics.activeDelta >= 0
                        ? `+${periodAnalytics.activeDelta}%`
                        : `${periodAnalytics.activeDelta}%`}
                    </span>
                  )}
                </div>
                <div className='text-[11px] text-slate-500 dark:text-slate-400'>
                  对比{periodAnalytics.previousLabel}变化幅度
                </div>
              </div>

              <div className='bento-card p-5 space-y-2'>
                <div className='flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold'>
                  <span>{periodAnalytics.previousLabel}实际活跃</span>
                  <Calendar className='w-4 h-4' />
                </div>
                <div className='text-2xl font-extrabold text-slate-700 dark:text-slate-200 tabular-nums'>
                  {formatMs(periodAnalytics.prevActive)}
                </div>
                <div className='text-[11px] text-slate-500 dark:text-slate-400'>
                  作为基准对照周期的总活跃时长
                </div>
              </div>

              <div className='bento-card p-5 space-y-2'>
                <div className='flex items-center justify-between text-[#BC4800] dark:text-amber-400 text-xs font-bold'>
                  <span>专注率变化</span>
                  <Zap className='w-4 h-4' />
                </div>
                <div className='flex items-baseline gap-2'>
                  <span className='text-2xl font-extrabold text-[#BC4800] dark:text-amber-400 tabular-nums'>
                    {periodAnalytics.curFocus}%
                  </span>
                  <span className='text-xs font-bold text-slate-400 tabular-nums'>
                    vs {periodAnalytics.prevFocus}% ({periodAnalytics.focusDelta >= 0 ? '+' : ''}
                    {periodAnalytics.focusDelta}%)
                  </span>
                </div>
                <div className='text-[11px] text-slate-500 dark:text-slate-400'>
                  {periodDomain === ALL_SITES_VALUE ? '全站点汇总专注度' : `${periodDomain} 专注度`}
                </div>
              </div>
            </div>

            <div className='bento-card p-6'>
              <div className='flex items-center justify-between mb-4'>
                <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                  {periodAnalytics.currentLabel} vs {periodAnalytics.previousLabel} ·{' '}
                  {periodDomain === ALL_SITES_VALUE ? '全局活跃时长对比' : `${periodDomain} 对比`}
                </h3>
                <span className='text-xs text-slate-500 dark:text-slate-400'>
                  蓝色为当前周期，灰色为上一对照周期
                </span>
              </div>
              <EChart
                option={periodChartOption}
                style={{ height: '340px' }}
                ariaLabel='跨周期对比图'
              />
            </div>
          </>
        )
      ) : recentDomainOptions.length === 0 ? (
        <EmptyState title='暂无站点数据可供双站对比' />
      ) : loadingDual ? (
        <SkeletonChart />
      ) : (
        <>
          {/* 双站 PK 对抗卡片 */}
          <div className='grid grid-cols-1 md:grid-cols-2 gap-5'>
            {[
              {
                label: '站点 A',
                domain: siteA,
                active: dualAnalytics.activeA,
                open: dualAnalytics.openA,
                focus: dualAnalytics.focusA,
                accentClass: 'text-[#2563EB]',
                borderClass: 'border-blue-200/80 dark:border-blue-800/80',
              },
              {
                label: '站点 B',
                domain: siteB,
                active: dualAnalytics.activeB,
                open: dualAnalytics.openB,
                focus: dualAnalytics.focusB,
                accentClass: 'text-orange-600 dark:text-orange-400',
                borderClass: 'border-orange-200/80 dark:border-orange-800/80',
              },
            ].map((card) => {
              const catMeta = CATEGORY_MAP[getDomainCategory(card.domain, customCategories)]
              const sumActive = dualAnalytics.activeA + dualAnalytics.activeB
              const ratio = sumActive > 0 ? Math.round((card.active / sumActive) * 100) : 50
              return (
                <div
                  key={card.label}
                  className={`bento-card p-5 border ${card.borderClass} space-y-3`}
                >
                  <div className='flex items-center justify-between'>
                    <div className='flex items-center gap-3 min-w-0'>
                      <FaviconImg domain={card.domain} className='w-10 h-10 rounded-xl shrink-0' />
                      <div className='min-w-0'>
                        <div className='text-[11px] font-bold text-slate-400'>{card.label}</div>
                        <div className='text-base font-extrabold text-slate-900 dark:text-white truncate'>
                          {card.domain}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${catMeta.badgeClass}`}
                    >
                      {catMeta.label}
                    </span>
                  </div>

                  <div className='grid grid-cols-3 gap-2 pt-1 text-xs items-end'>
                    <div>
                      <div className='text-[11px] text-slate-400'>活跃时长</div>
                      <div className={`font-extrabold text-sm tabular-nums ${card.accentClass}`}>
                        {formatMs(card.active)}
                      </div>
                    </div>
                    <div>
                      <div className='text-[11px] text-slate-400'>专注率</div>
                      <div className='font-bold text-sm text-[#BC4800] dark:text-amber-400 tabular-nums'>
                        {card.focus}%
                      </div>
                    </div>
                    <div>
                      <div className='text-[10px] text-slate-400/80'>驻留参考</div>
                      <div className='font-medium text-xs text-slate-400 dark:text-slate-500 tabular-nums'>
                        {formatMs(card.open)}
                      </div>
                    </div>
                  </div>

                  <div className='space-y-1'>
                    <div className='flex justify-between text-[11px] font-bold text-slate-400 tabular-nums'>
                      <span>PK 活跃占比</span>
                      <span>{ratio}%</span>
                    </div>
                    <div className='w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden'>
                      <div
                        className={`h-full rounded-full ${
                          card.label === '站点 A' ? 'bg-[#2563EB]' : 'bg-orange-500'
                        }`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className='bento-card p-6'>
            <div className='flex items-center justify-between mb-4'>
              <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                {siteA} vs {siteB}（近 {dualDays} 天逐日活跃对比）
              </h3>
            </div>
            <EChart
              option={dualChartOption}
              style={{ height: '340px' }}
              ariaLabel='双站逐日对比图'
            />
          </div>
        </>
      )}
    </div>
  )
}
