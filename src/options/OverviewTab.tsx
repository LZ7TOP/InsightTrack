import { useMemo, useState } from 'react'
import {
  Activity,
  Clock,
  Globe,
  Zap,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Flame,
  Target,
  PieChart as PieChartIcon,
  CalendarDays,
  ChevronRight,
  Award,
} from 'lucide-react'
import { AppSettings, DomainStats, PageVisitRecord, SiteCategoryId } from '../storage/types'
import { getDateOffsetStr, parseLocalDateStr } from '../storage/db'
import {
  formatMs,
  DomainAggregation,
  computeDailyHeatmap,
  computeDeltaPercent,
  computeOverviewInsights,
  DailyHeatmapCell,
} from './utils'
import FaviconImg from '../components/FaviconImg'
import EmptyState from '../components/EmptyState'
import EChart, { EChartClickParams } from '../components/EChart'
import { DateRangeType } from '../components/DateRangePicker'
import { useIsDark } from '../lib/useIsDark'
import { calculateCategoryAnalytics, CATEGORY_MAP, getDomainCategory } from '../lib/categories'
import {
  createCategoryDonutOption,
  createHourlyDistributionOption,
  createSiteComparisonChartOption,
  createTrendAreaChartOption,
  TrendPoint,
} from './charts'

interface OverviewTabProps {
  totalActiveMs: number
  totalOpenMs: number
  focusScore: number
  domainStatsList: DomainStats[]
  domainMap: Record<string, DomainAggregation>
  logs: PageVisitRecord[]
  prevLogs: PageVisitRecord[]
  heatmapLogs: PageVisitRecord[]
  dateRange: DateRangeType
  startDate: string
  endDate: string
  settings: AppSettings
  onJumpToDetail: (domain: string) => void
  onJumpToCategory: (categoryId: SiteCategoryId) => void
  onSelectDate: (dateStr: string) => void
  onJumpToSettings: () => void
}

function DeltaPill({ delta }: { delta: number | null }) {
  if (delta === null) {
    return (
      <span className='inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-300 whitespace-nowrap'>
        新增活跃
      </span>
    )
  }
  if (delta === 0) {
    return (
      <span className='inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 whitespace-nowrap'>
        持平 0%
      </span>
    )
  }
  const up = delta > 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums whitespace-nowrap ${
        up
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
      }`}
    >
      {up ? <TrendingUp className='w-3 h-3' /> : <TrendingDown className='w-3 h-3' />}
      <span>{up ? `+${delta}%` : `${delta}%`}</span>
    </span>
  )
}

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日']

export default function OverviewTab({
  totalActiveMs,
  totalOpenMs,
  focusScore,
  domainStatsList,
  domainMap,
  logs,
  prevLogs,
  heatmapLogs,
  dateRange,
  startDate,
  endDate,
  settings,
  onJumpToDetail,
  onJumpToCategory,
  onSelectDate,
  onJumpToSettings,
}: OverviewTabProps) {
  const isDark = useIsDark()
  const [hoveredCell, setHoveredCell] = useState<DailyHeatmapCell | null>(null)

  const prevTotalActiveMs = useMemo(
    () => prevLogs.reduce((sum, item) => sum + item.activeTimeMs, 0),
    [prevLogs],
  )
  const activeDelta = useMemo(
    () => computeDeltaPercent(totalActiveMs, prevTotalActiveMs),
    [totalActiveMs, prevTotalActiveMs],
  )

  const { totalUrlCount, totalVisits } = useMemo(() => {
    let urls = 0
    let visits = 0
    for (const item of Object.values(domainMap)) {
      urls += item.urls.size
      visits += item.visits
    }
    return { totalUrlCount: urls, totalVisits: visits }
  }, [domainMap])

  const hourlyActiveMap = useMemo(() => {
    const buckets = new Array(24).fill(0)
    for (const l of logs) {
      if (l.hour >= 0 && l.hour < 24) {
        buckets[l.hour] += l.activeTimeMs
      }
    }
    return buckets
  }, [logs])

  const hourlyChartOption = useMemo(
    () => createHourlyDistributionOption(hourlyActiveMap, isDark),
    [hourlyActiveMap, isDark],
  )

  const categoryAnalytics = useMemo(
    () => calculateCategoryAnalytics(domainStatsList, settings.domainCategories),
    [domainStatsList, settings.domainCategories],
  )

  const heatmapSummary = useMemo(() => computeDailyHeatmap(heatmapLogs, 30), [heatmapLogs])

  // 计算自然周对齐的空白前置格数（周一为一周起点）
  const leadingEmptyDays = useMemo(() => {
    const first = heatmapSummary.cells[0]
    if (!first) return 0
    const day = parseLocalDateStr(first.date).getDay()
    return (day + 6) % 7
  }, [heatmapSummary.cells])

  const insights = useMemo(
    () => computeOverviewInsights(logs, domainStatsList, settings.domainCategories),
    [logs, domainStatsList, settings.domainCategories],
  )

  const todayGoalActiveMs = useMemo(() => {
    const todayCell = heatmapSummary.cells[heatmapSummary.cells.length - 1]
    return todayCell ? todayCell.activeTimeMs : 0
  }, [heatmapSummary])
  const goalTargetMs = Math.max(1, settings.dailyGoalHours || 4) * 3600_000
  const goalProgressPct = Math.min(100, Math.round((todayGoalActiveMs / goalTargetMs) * 100))

  const domainDetailsMap = useMemo<Record<string, DomainStats>>(() => {
    const map: Record<string, DomainStats> = {}
    domainStatsList.forEach((item) => {
      map[item.domain] = item
    })
    return map
  }, [domainStatsList])

  // 趋势面积图数据：单日按 24 小时展示；多日按 startDate ~ endDate 连续日期补零展示
  const isSingleDay = dateRange === 'today' || startDate === endDate
  const trendPoints = useMemo<TrendPoint[]>(() => {
    if (isSingleDay) {
      const hourBuckets = Array.from({ length: 24 }, () => ({ active: 0, open: 0 }))
      for (const l of logs) {
        if (l.hour >= 0 && l.hour < 24) {
          hourBuckets[l.hour].active += l.activeTimeMs
          hourBuckets[l.hour].open += l.openTimeMs
        }
      }
      return hourBuckets.map((b, hr) => ({
        label: `${String(hr).padStart(2, '0')}:00`,
        activeMs: b.active,
        openMs: b.open,
      }))
    }

    const dailyMap = new Map<string, { active: number; open: number }>()
    for (const l of logs) {
      const entry = dailyMap.get(l.date) || { active: 0, open: 0 }
      entry.active += l.activeTimeMs
      entry.open += l.openTimeMs
      dailyMap.set(l.date, entry)
    }

    const start = parseLocalDateStr(startDate)
    const end = parseLocalDateStr(endDate)
    const spanDays = Math.min(
      366,
      Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1),
    )

    const points: TrendPoint[] = []
    for (let i = 0; i < spanDays; i++) {
      const dateStr = getDateOffsetStr(startDate, i)
      const val = dailyMap.get(dateStr) || { active: 0, open: 0 }
      points.push({
        label: dateStr.slice(5),
        activeMs: val.active,
        openMs: val.open,
      })
    }
    return points
  }, [logs, isSingleDay, startDate, endDate])

  const trendChartOption = useMemo(
    () => createTrendAreaChartOption(trendPoints, isDark),
    [trendPoints, isDark],
  )

  const categoryDonutOption = useMemo(
    () => createCategoryDonutOption(categoryAnalytics.breakdown, isDark),
    [categoryAnalytics.breakdown, isDark],
  )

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

  const handleActiveBarClick = (params: EChartClickParams) => {
    if (params.dataIndex !== undefined && sortedByActive[params.dataIndex]) {
      onJumpToDetail(sortedByActive[params.dataIndex].domain)
    }
  }

  const handleDonutClick = (params: EChartClickParams) => {
    if (!params.name) return
    const matched = categoryAnalytics.breakdown.find((b) => b.category.label === params.name)
    if (matched) {
      onJumpToCategory(matched.category.id)
    }
  }

  const ringRadius = 26
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - goalProgressPct / 100)

  const heatmapLevelClass = (level: 0 | 1 | 2 | 3 | 4) => {
    if (level === 0) return 'bg-slate-100 dark:bg-slate-800/80'
    if (level === 1) return 'bg-blue-200 dark:bg-blue-950'
    if (level === 2) return 'bg-blue-400 dark:bg-blue-800'
    if (level === 3) return 'bg-blue-500 dark:bg-blue-600'
    return 'bg-blue-700 dark:bg-blue-400'
  }

  return (
    <>
      {domainStatsList.length === 0 ? (
        <EmptyState
          title='当前时间范围暂无访问数据'
          description='可切换上方时间范围或继续浏览网页，InsightTrack 将实时区分活跃交互与后台驻留。'
        />
      ) : (
        <div className='space-y-5'>
          {/* Row 1: 4 列核心 KPI Bento 卡 */}
          <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5'>
            <div className='bento-card p-5 flex flex-col justify-between'>
              <div className='flex items-center justify-between text-[#2563EB] text-xs font-bold'>
                <span>实际活跃时间</span>
                <Activity className='w-4 h-4' />
              </div>
              <div className='flex items-baseline justify-between gap-2 my-2.5'>
                <div className='text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums'>
                  {formatMs(totalActiveMs)}
                </div>
                <DeltaPill delta={activeDelta} />
              </div>
              <div className='text-[11px] font-medium text-[#64748B] dark:text-slate-400'>
                对比上周期 ({formatMs(prevTotalActiveMs)})
              </div>
            </div>

            <div className='bento-card p-5 flex flex-col justify-between'>
              <div className='flex items-center justify-between text-emerald-600 dark:text-emerald-400 text-xs font-bold'>
                <span>活跃站点与页面</span>
                <Globe className='w-4 h-4' />
              </div>
              <div className='flex items-baseline gap-1.5 my-2.5'>
                <span className='text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums'>
                  {domainStatsList.length}
                </span>
                <span className='text-xs font-bold text-slate-400'>个站点</span>
              </div>
              <div className='text-[11px] font-medium text-[#64748B] dark:text-slate-400 tabular-nums truncate'>
                覆盖 {totalUrlCount} 个页面 · {totalVisits} 次访问切换
              </div>
            </div>

            <div className='bento-card p-5 flex flex-col justify-between'>
              <div className='flex items-center justify-between text-[#BC4800] dark:text-amber-400 text-xs font-bold'>
                <span>专注度 (Focus Rate)</span>
                <Zap className='w-4 h-4' />
              </div>
              <div className='text-2xl font-extrabold text-[#BC4800] dark:text-amber-400 tracking-tight tabular-nums my-2'>
                {focusScore}%
              </div>
              <div className='space-y-1'>
                <div className='w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden'>
                  <div
                    className='h-full bg-gradient-to-r from-amber-500 to-orange-600 rounded-full transition-all duration-300'
                    style={{ width: `${Math.min(100, focusScore)}%` }}
                  />
                </div>
                <div className='text-[11px] font-medium text-slate-400 dark:text-slate-500 tabular-nums truncate'>
                  活跃占总驻留比重 · 驻留 {formatMs(totalOpenMs)}
                </div>
              </div>
            </div>

            <div
              className='bento-card p-5 flex flex-col justify-between'
              title='计算规则：工作/学习/工具为高生产力权重，社交/购物/娱乐为低权重'
            >
              <div className='flex items-center justify-between text-indigo-600 dark:text-indigo-400 text-xs font-bold'>
                <span>生产力指数</span>
                <Award className='w-4 h-4' />
              </div>
              <div className='flex items-baseline gap-1.5 my-2'>
                <span className='text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 tracking-tight tabular-nums'>
                  {categoryAnalytics.productivityScore}
                </span>
                <span className='text-xs font-bold text-slate-400'>/ 100</span>
              </div>
              <div className='text-[11px] font-medium text-[#64748B] dark:text-slate-400 tabular-nums truncate'>
                高效 {formatMs(categoryAnalytics.productiveMs)} · 休闲{' '}
                {formatMs(categoryAnalytics.distractingMs)}
              </div>
            </div>
          </div>

          {/* Row 2: 3 列非对称 Bento (智能洞察卡 + 今日目标环) */}
          <div className='grid grid-cols-1 lg:grid-cols-3 gap-5'>
            <div className='lg:col-span-2 bento-card p-5 flex flex-col justify-center gap-3'>
              <div className='flex items-center justify-between'>
                <div className='flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white'>
                  <Sparkles className='w-4 h-4 text-[#2563EB]' />
                  <span>注意力智能洞察</span>
                </div>
                <span className='inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-200/70 dark:border-orange-800/70 tabular-nums'>
                  <Flame className='w-3.5 h-3.5' />
                  连续活跃 {heatmapSummary.streakDays} 天
                </span>
              </div>

              <div className='grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs'>
                <div className='p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800'>
                  <div className='text-[11px] font-semibold text-slate-500 dark:text-slate-400'>
                    活跃峰值时段
                  </div>
                  <div className='font-bold text-slate-900 dark:text-white mt-1 tabular-nums'>
                    {insights.peakHour !== null
                      ? `${String(insights.peakHour).padStart(2, '0')}:00 - ${String((insights.peakHour + 1) % 24).padStart(2, '0')}:00`
                      : '--'}
                  </div>
                  <div className='text-[11px] text-[#2563EB] font-semibold mt-0.5 tabular-nums'>
                    {insights.peakHourMs > 0 ? formatMs(insights.peakHourMs) : '暂无峰值'}
                  </div>
                </div>

                <button
                  type='button'
                  disabled={!insights.topSiteDomain}
                  onClick={() => insights.topSiteDomain && onJumpToDetail(insights.topSiteDomain)}
                  className='text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800 hover:border-[#2563EB]/40 transition-colors disabled:cursor-default'
                >
                  <div className='text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between'>
                    <span>最主要时间去向</span>
                    {insights.topSiteDomain && <ChevronRight className='w-3 h-3 text-slate-400' />}
                  </div>
                  <div className='font-bold text-slate-900 dark:text-white mt-1 truncate'>
                    {insights.topSiteDomain || '--'}
                  </div>
                  <div className='text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold mt-0.5'>
                    {insights.topSiteCategoryLabel || '未分类'}
                  </div>
                </button>

                <button
                  type='button'
                  disabled={!insights.topDistractingDomain}
                  onClick={() =>
                    insights.topDistractingDomain && onJumpToDetail(insights.topDistractingDomain)
                  }
                  className='text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800 hover:border-rose-400/50 transition-colors disabled:cursor-default'
                >
                  <div className='text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between'>
                    <span>主要分心/娱乐站点</span>
                    {insights.topDistractingDomain && (
                      <ChevronRight className='w-3 h-3 text-slate-400' />
                    )}
                  </div>
                  <div className='font-bold text-slate-900 dark:text-white mt-1 truncate'>
                    {insights.topDistractingDomain || '保持专注，暂无分心'}
                  </div>
                  <div className='text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-0.5 tabular-nums'>
                    {insights.topDistractingMs > 0 ? formatMs(insights.topDistractingMs) : '0秒'}
                  </div>
                </button>
              </div>
            </div>

            {/* 右 1 列：今日目标完成环 */}
            <div className='bento-card p-5 flex items-center justify-between gap-4'>
              <div className='space-y-1.5 min-w-0'>
                <div className='flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white'>
                  <Target className='w-4 h-4 text-emerald-600 dark:text-emerald-400' />
                  <span>今日注意力预算</span>
                </div>
                <div className='text-lg font-extrabold text-slate-900 dark:text-white tabular-nums'>
                  {formatMs(todayGoalActiveMs)}
                  <span className='text-xs font-semibold text-slate-400 ml-1'>
                    / {settings.dailyGoalHours}h
                  </span>
                </div>
                <div className='text-[11px] text-slate-500 dark:text-slate-400'>
                  {settings.enableDailyGoal
                    ? goalProgressPct >= 100
                      ? '已达到今日设定上限，注意适当休息'
                      : `剩余可用预算 ${Math.max(0, 100 - goalProgressPct)}%`
                    : '目标提醒未开启'}
                </div>
                {!settings.enableDailyGoal && (
                  <button
                    type='button'
                    onClick={onJumpToSettings}
                    className='text-[11px] font-bold text-[#2563EB] hover:underline inline-flex items-center'
                  >
                    前往偏好设置开启
                    <ChevronRight className='w-3 h-3' />
                  </button>
                )}
              </div>

              <div className='relative w-16 h-16 shrink-0 flex items-center justify-center'>
                <svg className='w-16 h-16 -rotate-90' viewBox='0 0 64 64'>
                  <circle
                    cx='32'
                    cy='32'
                    r={ringRadius}
                    fill='none'
                    strokeWidth='6'
                    className='stroke-slate-100 dark:stroke-slate-800'
                  />
                  <circle
                    cx='32'
                    cy='32'
                    r={ringRadius}
                    fill='none'
                    strokeWidth='6'
                    strokeLinecap='round'
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className={
                      goalProgressPct >= 100
                        ? 'stroke-rose-500 transition-all duration-500'
                        : 'stroke-[#2563EB] transition-all duration-500'
                    }
                  />
                </svg>
                <span className='absolute text-xs font-extrabold text-slate-800 dark:text-slate-100 tabular-nums'>
                  {goalProgressPct}%
                </span>
              </div>
            </div>
          </div>

          {/* Row 3: 3 列非对称 Bento (趋势面积图 + 分类环形图) */}
          <div className='grid grid-cols-1 lg:grid-cols-3 gap-5'>
            <div className='lg:col-span-2 bento-card p-6'>
              <div className='flex items-center justify-between mb-3'>
                <div>
                  <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                    {isSingleDay ? `${startDate} · 24 小时活跃趋势` : '周期每日活跃趋势'}
                  </h3>
                  <p className='text-[11px] text-slate-500 dark:text-slate-400 mt-0.5'>
                    聚焦真实交互活跃时长（点击图例可按需叠加驻留参考线）
                  </p>
                </div>
              </div>
              <EChart
                option={trendChartOption}
                style={{ height: '270px' }}
                ariaLabel='活跃与驻留趋势图'
              />
            </div>

            <div className='bento-card p-6 flex flex-col justify-between'>
              <div className='flex items-center justify-between mb-2'>
                <div className='flex items-center gap-2'>
                  <PieChartIcon className='w-4 h-4 text-indigo-500' />
                  <h3 className='text-sm font-bold text-slate-900 dark:text-white'>分类时间构成</h3>
                </div>
                <span className='text-[11px] text-slate-400'>点击筛选明细</span>
              </div>

              <div className='relative'>
                <EChart
                  option={categoryDonutOption}
                  style={{ height: '165px' }}
                  ariaLabel='网站分类占比环形图'
                  onChartClick={handleDonutClick}
                />
                <div className='pointer-events-none absolute inset-0 flex flex-col items-center justify-center'>
                  <span className='text-[10px] font-bold text-slate-400 uppercase'>生产力</span>
                  <span className='text-lg font-extrabold text-slate-900 dark:text-white tabular-nums'>
                    {categoryAnalytics.productivityScore}
                  </span>
                </div>
              </div>

              <div className='space-y-1.5 mt-2'>
                {categoryAnalytics.breakdown.slice(0, 4).map((item) => (
                  <button
                    type='button'
                    key={item.category.id}
                    onClick={() => onJumpToCategory(item.category.id)}
                    className='w-full flex items-center justify-between text-xs px-2 py-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors'
                  >
                    <div className='flex items-center gap-2 min-w-0'>
                      <span
                        className='w-2.5 h-2.5 rounded-full shrink-0'
                        style={{ backgroundColor: item.category.color }}
                      />
                      <span className='font-semibold text-slate-700 dark:text-slate-200 truncate'>
                        {item.category.label}
                      </span>
                    </div>
                    <div className='flex items-center gap-2 tabular-nums shrink-0'>
                      <span className='font-mono font-bold text-slate-800 dark:text-slate-100'>
                        {formatMs(item.activeTimeMs)}
                      </span>
                      <span className='text-[11px] text-slate-400 w-10 text-right'>
                        {item.sharePercent}%
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 4: 3 列非对称 Bento (Top 10 实际活跃柱状图 + 站点专注排行) */}
          <div className='grid grid-cols-1 lg:grid-cols-3 gap-5'>
            <div className='lg:col-span-2 bento-card p-6'>
              <div className='flex items-center justify-between mb-4'>
                <div className='flex items-center space-x-2'>
                  <Activity className='w-5 h-5 text-[#2563EB]' />
                  <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                    实际活跃时间对比 (Top 10)
                  </h3>
                </div>
                <span className='text-[11px] text-slate-400'>点击柱条下钻详情</span>
              </div>
              <EChart
                option={activeComparisonChartOption}
                style={{ height: '310px' }}
                ariaLabel='活跃时间对比图'
                onChartClick={handleActiveBarClick}
              />
            </div>

            {/* 交互式站点专注排行 */}
            <div className='bento-card p-6 flex flex-col'>
              <div className='flex items-center justify-between mb-4'>
                <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                  站点专注排行 (共 {domainStatsList.length} 站)
                </h3>
                <span className='text-[11px] text-slate-400'>点击直达详情</span>
              </div>

              <div className='space-y-2 h-[310px] overflow-y-auto pr-1'>
                {domainStatsList.slice(0, 15).map((d, index) => {
                  const catId = getDomainCategory(d.domain, settings.domainCategories)
                  const catMeta = CATEGORY_MAP[catId]
                  const displayTitle =
                    (domainMap[d.domain] && domainMap[d.domain].title) || d.domain
                  const share =
                    totalActiveMs > 0
                      ? Math.min(100, Math.round((d.activeTimeMs / totalActiveMs) * 100))
                      : 0

                  return (
                    <button
                      key={d.domain}
                      type='button'
                      onClick={() => onJumpToDetail(d.domain)}
                      className='w-full text-left p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2.5 group'
                    >
                      <span className='text-[11px] font-bold text-slate-400 w-5 text-center tabular-nums shrink-0'>
                        {index + 1}
                      </span>
                      <FaviconImg domain={d.domain} className='w-5 h-5 shrink-0' />
                      <div className='flex-1 min-w-0'>
                        <div className='flex items-center justify-between gap-2 text-xs'>
                          <span className='font-semibold text-slate-800 dark:text-slate-100 truncate group-hover:text-[#2563EB]'>
                            {displayTitle}
                          </span>
                          <span className='font-bold text-[#2563EB] font-mono tabular-nums shrink-0 whitespace-nowrap'>
                            {formatMs(d.activeTimeMs)}
                          </span>
                        </div>
                        <div className='flex items-center gap-2 mt-1'>
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${catMeta.dotClass}`}
                          />
                          <span className='text-[10px] font-mono text-slate-400 truncate max-w-[110px]'>
                            {d.domain}
                          </span>
                          <div className='flex-1 h-1 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden'>
                            <div
                              className='h-full rounded-full'
                              style={{ width: `${share}%`, backgroundColor: catMeta.color }}
                            />
                          </div>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Row 5: 3 列非对称 Bento (自然周 7 列交互专注热力日历 + 24 小时活跃时段分布) */}
          <div className='grid grid-cols-1 lg:grid-cols-3 gap-5'>
            <div className='lg:col-span-2 bento-card p-6 flex flex-col justify-between'>
              <div className='flex flex-wrap items-center justify-between gap-2 mb-3'>
                <div className='flex items-center gap-2'>
                  <CalendarDays className='w-4 h-4 text-[#2563EB]' />
                  <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                    近 30 天专注热力日历
                  </h3>
                </div>
                <div className='text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums'>
                  {hoveredCell
                    ? `${hoveredCell.date} · 活跃 ${formatMs(hoveredCell.activeTimeMs)}`
                    : `活跃 ${heatmapSummary.activeDays} / 30 天 · 单日最高 ${formatMs(heatmapSummary.maxDayActiveMs)}`}
                </div>
              </div>

              {/* 星期表头 + 自然周对齐格子 */}
              <div className='space-y-1.5'>
                <div className='grid grid-cols-7 gap-2 text-center text-[10px] font-bold text-slate-400'>
                  {WEEKDAY_LABELS.map((w) => (
                    <span key={w}>周{w}</span>
                  ))}
                </div>
                <div className='grid grid-cols-7 gap-2'>
                  {Array.from({ length: leadingEmptyDays }).map((_, idx) => (
                    <div key={`empty-${idx}`} className='h-9' />
                  ))}
                  {heatmapSummary.cells.map((cell) => {
                    const hasData = cell.activeTimeMs > 0 || cell.openTimeMs > 0
                    const isSelectedDay = startDate === cell.date && endDate === cell.date
                    return (
                      <button
                        type='button'
                        key={cell.date}
                        onMouseEnter={() => setHoveredCell(cell)}
                        onMouseLeave={() => setHoveredCell(null)}
                        onClick={() => hasData && onSelectDate(cell.date)}
                        title={`${cell.date}\n实际活跃: ${formatMs(cell.activeTimeMs)}\n驻留参考: ${formatMs(cell.openTimeMs)}${hasData ? '\n点击查看当日详情' : ''}`}
                        className={`h-9 rounded-xl ${heatmapLevelClass(cell.level)} border ${
                          isSelectedDay
                            ? 'ring-2 ring-[#2563EB] border-[#2563EB]'
                            : 'border-black/5 dark:border-white/5'
                        } flex items-center justify-center transition-transform ${
                          hasData ? 'hover:scale-105 cursor-pointer' : 'cursor-default opacity-80'
                        }`}
                      >
                        <span
                          className={`text-[11px] font-bold tabular-nums ${
                            cell.level >= 3
                              ? 'text-white dark:text-slate-950'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {cell.date.slice(5)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className='flex items-center justify-between mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400'>
                <span>点击有数据的日期方块，可直接切入当日视图</span>
                <div className='flex items-center gap-1.5'>
                  <span>少</span>
                  {([0, 1, 2, 3, 4] as const).map((lv) => (
                    <span
                      key={lv}
                      className={`w-3 h-3 rounded ${heatmapLevelClass(lv)} inline-block`}
                    />
                  ))}
                  <span>多</span>
                </div>
              </div>
            </div>

            {/* 24 小时活跃时段分布 */}
            <div className='bento-card p-6 flex flex-col justify-between'>
              <div className='flex items-center justify-between mb-3'>
                <div className='flex items-center gap-2'>
                  <Clock className='w-4 h-4 text-[#2563EB]' />
                  <h3 className='text-sm font-bold text-slate-900 dark:text-white'>
                    24 小时活跃时段分布
                  </h3>
                </div>
                <span className='text-[11px] text-slate-400'>全天节奏</span>
              </div>
              <EChart
                option={hourlyChartOption}
                style={{ height: '250px' }}
                ariaLabel='24 小时活跃时段分布图'
              />
              <div className='text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800'>
                识别每日高专注工作时段与晚间习惯
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
