import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ShieldOff,
  ShieldCheck,
  ExternalLink,
  Activity,
  Zap,
  RotateCw,
  Sun,
  Moon,
  Monitor,
  Timer,
  Target,
  ChevronRight,
} from 'lucide-react'
import {
  getVisitLogsByDateRange,
  getSettings,
  saveSettings,
  getLocalDateStr,
  cleanDomain,
  normalizeDomain,
  isBlacklisted as checkBlacklisted,
  isTrackableUrl,
} from '../storage/db'
import { AppSettings, DomainStats } from '../storage/types'
import FaviconImg from '../components/FaviconImg'
import { formatDurationMs } from '../lib/format'
import { PopupSkeleton } from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import { applyTheme, watchSystemTheme } from '../lib/theme'
import {
  calculateCategoryAnalytics,
  CATEGORY_MAP,
  getDomainCategory,
  getSiteLimitMinutes,
} from '../lib/categories'

export default function Popup() {
  const [currentDomain, setCurrentDomain] = useState<string>('')
  const [rawHostname, setRawHostname] = useState<string>('')
  const [isBlacklisted, setIsBlacklisted] = useState<boolean>(false)
  const [todayOpenMs, setTodayOpenMs] = useState<number>(0)
  const [todayActiveMs, setTodayActiveMs] = useState<number>(0)
  const [currentDomainOpenMs, setCurrentDomainOpenMs] = useState<number>(0)
  const [currentDomainActiveMs, setCurrentDomainActiveMs] = useState<number>(0)
  const [topDomains, setTopDomains] = useState<DomainStats[]>()
  const [allTodayDomains, setAllTodayDomains] = useState<DomainStats[]>([])
  const [settingsState, setSettingsState] = useState<AppSettings | null>(null)
  const [isIdle, setIsIdle] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [darkMode, setDarkMode] = useState<'light' | 'dark' | 'system'>('system')

  function cycleDarkMode() {
    const next = darkMode === 'light' ? 'dark' : darkMode === 'dark' ? 'system' : 'light'
    setDarkMode(next)
    applyTheme(next)
    watchSystemTheme(next)
    getSettings().then((settings) => {
      saveSettings({ ...settings, darkMode: next })
    })
  }

  const loadPopupData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      const todayStr = getLocalDateStr()
      const [logs, settings] = await Promise.all([
        getVisitLogsByDateRange(todayStr, todayStr),
        getSettings(),
      ])
      setSettingsState(settings)

      let totalOpen = 0
      let totalActive = 0
      const domainMap: Record<string, { open: number; active: number; title: string }> = {}

      logs.forEach((log) => {
        totalOpen += log.openTimeMs
        totalActive += log.activeTimeMs

        const domainKey = normalizeDomain(log.domain, settings.mergeSubdomains)
        if (!domainMap[domainKey]) {
          domainMap[domainKey] = { open: 0, active: 0, title: log.title || domainKey }
        }
        domainMap[domainKey].open += log.openTimeMs
        domainMap[domainKey].active += log.activeTimeMs
        if (log.title && log.title !== domainKey && log.title !== log.domain) {
          domainMap[domainKey].title = log.title
        }
      })

      setTodayOpenMs(totalOpen)
      setTodayActiveMs(totalActive)

      const allSorted: DomainStats[] = Object.entries(domainMap)
        .map(([domain, stats]) => ({
          domain,
          title: stats.title || domain,
          openTimeMs: stats.open,
          activeTimeMs: stats.active,
          lastVisited: Date.now(),
        }))
        .sort((a, b) => b.activeTimeMs - a.activeTimeMs)

      setAllTodayDomains(allSorted)
      setTopDomains(allSorted.slice(0, 4))

      const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
      if (tabs[0] && tabs[0].url && isTrackableUrl(tabs[0].url)) {
        try {
          const url = new URL(tabs[0].url)
          const rawHost = cleanDomain(url.hostname)
          const normalized = normalizeDomain(url.hostname, settings.mergeSubdomains)
          setRawHostname(rawHost)
          setCurrentDomain(normalized)
          setIsBlacklisted(
            checkBlacklisted(rawHost, settings.blacklist) ||
              checkBlacklisted(normalized, settings.blacklist),
          )
          if (normalized && domainMap[normalized]) {
            setCurrentDomainActiveMs(domainMap[normalized].active)
            setCurrentDomainOpenMs(domainMap[normalized].open)
          } else {
            setCurrentDomainActiveMs(0)
            setCurrentDomainOpenMs(0)
          }
        } catch {
          setRawHostname('')
          setCurrentDomain('')
          setCurrentDomainActiveMs(0)
          setCurrentDomainOpenMs(0)
        }
      } else {
        setRawHostname('')
        setCurrentDomain('')
        setCurrentDomainActiveMs(0)
        setCurrentDomainOpenMs(0)
      }

      chrome.runtime.sendMessage({ type: 'GET_CURRENT_STATUS' }, (res) => {
        if (chrome.runtime.lastError || !res) return
        setIsIdle(Boolean(res.isIdle))
      })
    } catch (err) {
      console.error('Error loading popup data:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  const sendFlushAndLoad = useCallback(
    (showLoading = false) => {
      let loaded = false
      const doLoad = () => {
        if (loaded) return
        loaded = true
        void loadPopupData(showLoading)
      }
      chrome.runtime.sendMessage({ type: 'FLUSH_NOW' }, () => {
        if (chrome.runtime.lastError) {
          console.warn('FLUSH_NOW failed:', chrome.runtime.lastError.message)
        }
        doLoad()
      })
      setTimeout(doLoad, 1500)
    },
    [loadPopupData],
  )

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setInterval> | null = null

    sendFlushAndLoad(true)
    getSettings().then((s) => {
      if (cancelled) return
      setDarkMode(s.darkMode || 'system')
      if (s.autoRefresh) {
        const intervalMs = (s.autoRefreshIntervalSeconds || 5) * 1000
        timer = setInterval(() => {
          sendFlushAndLoad(false)
        }, intervalMs)
      }
    })

    const listener = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string,
    ) => {
      if (areaName !== 'local' || !changes.settings?.newValue) return
      const nextMode = changes.settings.newValue.darkMode || 'system'
      setDarkMode(nextMode)
    }
    chrome.storage.onChanged.addListener(listener)

    return () => {
      cancelled = true
      if (timer) clearInterval(timer)
      chrome.storage.onChanged.removeListener(listener)
    }
  }, [sendFlushAndLoad])

  function handleRefresh() {
    setRefreshing(true)
    sendFlushAndLoad(false)
    setTimeout(() => setRefreshing(false), 300)
  }

  async function toggleBlacklist() {
    const targetHost = rawHostname || currentDomain
    if (!targetHost) return
    const settings = await getSettings()
    let newBlacklist = [...settings.blacklist]

    if (isBlacklisted) {
      newBlacklist = newBlacklist.filter((rule) => {
        const cleanRule = cleanDomain(rule)
        if (cleanRule.startsWith('*.')) {
          const mainDomain = cleanRule.slice(2)
          return !(targetHost === mainDomain || targetHost.endsWith('.' + mainDomain))
        }
        return !(
          cleanRule === targetHost ||
          cleanRule === currentDomain ||
          targetHost.endsWith('.' + cleanRule)
        )
      })
    } else {
      newBlacklist.push(targetHost)
    }

    await saveSettings({ ...settings, blacklist: newBlacklist })
    setIsBlacklisted(checkBlacklisted(targetHost, newBlacklist))
  }

  function openDashboard(tab?: string, domain?: string) {
    const query = new URLSearchParams()
    if (tab) query.set('tab', tab)
    if (domain) query.set('domain', domain)
    const suffix = query.toString() ? `?${query.toString()}` : ''
    const url = chrome.runtime.getURL(`src/options/index.html${suffix}`)

    if (!suffix && chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage()
    } else if (chrome.tabs?.create) {
      void chrome.tabs.create({ url })
    } else {
      window.open(url)
    }
  }

  const categoryAnalytics = useMemo(
    () => calculateCategoryAnalytics(allTodayDomains, settingsState?.domainCategories),
    [allTodayDomains, settingsState?.domainCategories],
  )

  if (loading) {
    return <PopupSkeleton />
  }

  const isCurrentValid = Boolean(currentDomain)
  const displayActiveMs = isCurrentValid ? currentDomainActiveMs : todayActiveMs
  const displayOpenMs = isCurrentValid ? currentDomainOpenMs : todayOpenMs
  const displayFocusRate =
    displayOpenMs > 0 ? Math.min(100, Math.round((displayActiveMs / displayOpenMs) * 100)) : 0

  const currentCatMeta = isCurrentValid
    ? CATEGORY_MAP[getDomainCategory(currentDomain, settingsState?.domainCategories)]
    : null
  const currentLimitMin = isCurrentValid
    ? getSiteLimitMinutes(rawHostname || currentDomain, settingsState?.siteLimits) ||
      getSiteLimitMinutes(currentDomain, settingsState?.siteLimits)
    : null
  const limitPercent =
    currentLimitMin && currentLimitMin > 0
      ? Math.min(100, Math.round((currentDomainActiveMs / (currentLimitMin * 60_000)) * 100))
      : 0

  const dailyGoalHours = settingsState?.dailyGoalHours || 4
  const globalGoalPct = Math.min(
    100,
    Math.round((todayActiveMs / (dailyGoalHours * 3600_000)) * 100),
  )

  return (
    <div className='p-3.5 bg-[#F4F6FB] dark:bg-[#0B0F19] text-slate-800 dark:text-slate-100 flex flex-col gap-2.5'>
      {/* Header：单行精炼排版，零折行 */}
      <div className='flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5'>
        <div className='flex items-center gap-2 min-w-0'>
          <img
            src='/logo.svg'
            alt='InsightTrack Logo'
            className='w-7 h-7 object-contain drop-shadow-sm shrink-0'
          />
          <h1 className='font-bold text-sm tracking-tight text-slate-900 dark:text-white whitespace-nowrap'>
            InsightTrack
          </h1>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 ${
              isBlacklisted
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                : isIdle
                  ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isBlacklisted
                  ? 'bg-amber-500'
                  : isIdle
                    ? 'bg-slate-400'
                    : 'bg-emerald-500 animate-pulse'
              }`}
            />
            {isBlacklisted ? '已忽略' : isIdle ? '空闲' : '计时中'}
          </span>
        </div>

        <div className='flex items-center gap-1 shrink-0'>
          <button
            onClick={handleRefresh}
            className='p-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-lg text-[#64748B] dark:text-slate-400 hover:text-[#2563EB] transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700 shrink-0'
            title='刷新最新数据'
          >
            <RotateCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#2563EB]' : ''}`}
            />
          </button>
          <button
            onClick={cycleDarkMode}
            className='p-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-lg text-[#64748B] dark:text-slate-400 hover:text-[#2563EB] transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700 shrink-0'
            title={
              darkMode === 'dark' ? '暗色模式' : darkMode === 'system' ? '跟随系统' : '亮色模式'
            }
          >
            {darkMode === 'dark' ? (
              <Moon className='w-3.5 h-3.5 text-blue-400' />
            ) : darkMode === 'system' ? (
              <Monitor className='w-3.5 h-3.5 text-emerald-500' />
            ) : (
              <Sun className='w-3.5 h-3.5 text-amber-500' />
            )}
          </button>
          <button
            onClick={() => openDashboard()}
            className='px-2 py-1 hover:bg-white dark:hover:bg-slate-800 rounded-lg text-[#64748B] dark:text-slate-300 hover:text-[#2563EB] transition-colors inline-flex items-center gap-1 text-xs font-semibold border border-transparent hover:border-slate-200 dark:hover:border-slate-700 whitespace-nowrap shrink-0'
            title='打开完整仪表盘'
          >
            <span>大屏</span>
            <ExternalLink className='w-3 h-3 shrink-0' />
          </button>
        </div>
      </div>

      {/* Hero 活跃时长卡片：主推实际活跃，弱化驻留参考 */}
      <div className='bg-white dark:bg-[#111827] px-3.5 py-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3'>
        <div className='min-w-0'>
          <div className='flex items-center gap-1.5 text-[#2563EB] text-[11px] font-bold mb-1'>
            <Activity className='w-3.5 h-3.5 shrink-0' />
            <span className='whitespace-nowrap'>
              {isCurrentValid ? '本站活跃时间' : '全局活跃时间'}
            </span>
          </div>
          <div className='text-xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums leading-tight'>
            {formatDurationMs(displayActiveMs)}
          </div>
        </div>

        <div className='flex flex-col items-end justify-center shrink-0 gap-1'>
          <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-[#BC4800] dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60 text-[11px] font-bold tabular-nums whitespace-nowrap'>
            <Zap className='w-3 h-3 shrink-0' />
            专注 {displayFocusRate}%
          </span>
          {displayOpenMs > 0 && (
            <span className='text-[10px] text-slate-400/80 dark:text-slate-500 tabular-nums whitespace-nowrap'>
              驻留 {formatDurationMs(displayOpenMs)}
            </span>
          )}
        </div>
      </div>

      {/* 今日汇总、目标进度与生产力指数 */}
      <div className='bg-white dark:bg-[#111827] px-3 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-1.5'>
        <div className='flex items-center justify-between gap-2 text-[11px]'>
          <span className='inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap tabular-nums'>
            <Target className='w-3 h-3 text-[#2563EB] shrink-0' />
            今日累计 {formatDurationMs(todayActiveMs)}
            <span className='text-slate-400 font-semibold'>
              ({globalGoalPct}% / {dailyGoalHours}h)
            </span>
          </span>
          <span className='px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300 font-bold whitespace-nowrap tabular-nums'>
            生产力 {categoryAnalytics.productivityScore}分
          </span>
        </div>
        <div className='w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden'>
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              globalGoalPct >= 100 ? 'bg-rose-500' : 'bg-[#2563EB]'
            }`}
            style={{ width: `${globalGoalPct}%` }}
          />
        </div>
      </div>

      {/* Current Site Status */}
      {currentDomain && (
        <div className='bg-white dark:bg-[#111827] px-3 py-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm'>
          <div className='flex items-center justify-between gap-2'>
            <div className='flex items-center gap-2 min-w-0'>
              <FaviconImg domain={currentDomain} className='w-6 h-6 rounded-lg shrink-0' />
              <div className='min-w-0'>
                <div className='flex items-center gap-1.5'>
                  <span className='text-xs font-bold text-slate-800 dark:text-slate-100 truncate'>
                    {currentDomain}
                  </span>
                  {currentCatMeta && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 whitespace-nowrap ${currentCatMeta.badgeClass}`}
                    >
                      {currentCatMeta.shortLabel}
                    </span>
                  )}
                </div>
                {currentLimitMin !== null && (
                  <div className='text-[10px] text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1 mt-0.5 tabular-nums'>
                    <Timer className='w-2.5 h-2.5' />
                    <span>
                      限额进度 {limitPercent}% ({currentLimitMin}m/天)
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className='flex items-center gap-1 shrink-0'>
              <button
                onClick={toggleBlacklist}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 transition-all whitespace-nowrap ${
                  isBlacklisted
                    ? 'bg-[#BC4800]/10 text-[#BC4800] hover:bg-[#BC4800]/20 border border-[#BC4800]/30'
                    : 'bg-[#2563EB]/10 text-[#2563EB] hover:bg-[#2563EB]/20 border border-[#2563EB]/30'
                }`}
              >
                {isBlacklisted ? (
                  <>
                    <ShieldOff className='w-3 h-3 shrink-0' />
                    <span>忽略中</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className='w-3 h-3 shrink-0' />
                    <span>追踪中</span>
                  </>
                )}
              </button>
              <button
                onClick={() => openDashboard('site_detail', currentDomain)}
                title='在仪表盘中下钻查看本站详情'
                className='p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors shrink-0'
              >
                <ChevronRight className='w-3.5 h-3.5' />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Websites */}
      <div>
        <div className='flex items-center justify-between mb-1.5'>
          <h3 className='text-xs font-bold text-[#64748B] dark:text-slate-400'>今日最常访问</h3>
          <span className='text-[10px] font-medium text-slate-400'>点击直达单站详情</span>
        </div>
        {!topDomains || topDomains.length === 0 ? (
          <EmptyState title='开始浏览网页，数据将在此显示' />
        ) : (
          <div className='space-y-1.5'>
            {topDomains.map((item) => {
              const percent =
                todayActiveMs > 0
                  ? Math.min(100, Math.round((item.activeTimeMs / todayActiveMs) * 100))
                  : 0
              const displayTitle = item.title || item.domain
              const catMeta =
                CATEGORY_MAP[getDomainCategory(item.domain, settingsState?.domainCategories)]

              return (
                <button
                  type='button'
                  key={item.domain}
                  onClick={() => openDashboard('site_detail', item.domain)}
                  className='w-full text-left bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800/80 px-2.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-sm text-xs flex items-center gap-2.5 transition-colors'
                >
                  <FaviconImg
                    domain={item.domain}
                    className='w-5 h-5 rounded object-contain shrink-0'
                  />

                  <div className='flex-1 min-w-0 space-y-1'>
                    <div className='flex justify-between items-center gap-2'>
                      <div className='min-w-0 flex-1'>
                        <div className='flex items-center gap-1.5 min-w-0'>
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${catMeta.dotClass}`}
                          />
                          <span
                            className='font-semibold text-slate-800 dark:text-slate-200 truncate text-xs'
                            title={displayTitle}
                          >
                            {displayTitle}
                          </span>
                        </div>
                        <div className='text-[10px] font-mono text-slate-400 truncate pl-3'>
                          {item.domain} · {percent}%
                        </div>
                      </div>
                      <span className='text-[#2563EB] dark:text-blue-400 font-mono text-[11px] font-bold shrink-0 whitespace-nowrap tabular-nums'>
                        {formatDurationMs(item.activeTimeMs)}
                      </span>
                    </div>

                    <div className='w-full bg-slate-100 dark:bg-slate-800 h-1 rounded-full overflow-hidden'>
                      <div
                        className='h-full rounded-full transition-all duration-300'
                        style={{ width: `${percent}%`, backgroundColor: catMeta.color }}
                      />
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Footer Button & Brand Link */}
      <div className='pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col items-center gap-1.5'>
        <button
          onClick={() => openDashboard()}
          className='w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center'
        >
          <span className='whitespace-nowrap'>打开完整数据分析大屏</span>
        </button>

        <a
          href='https://github.com/LZ7TOP'
          target='_blank'
          rel='noreferrer'
          className='inline-flex items-center space-x-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-[#2563EB] transition-colors'
          title='访问 LZ7工作室 GitHub 主页 (https://github.com/LZ7TOP)'
        >
          <img src='/logo_black.png' alt='LZ7工作室' className='w-3.5 h-3.5 object-contain' />
          <span>LZ7工作室</span>
          <svg className='w-3 h-3 fill-current ml-0.5' viewBox='0 0 24 24'>
            <path d='M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z' />
          </svg>
        </a>
      </div>
    </div>
  )
}
