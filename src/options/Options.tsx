import { useEffect, useMemo, useRef, useState } from 'react'
import { RotateCw, CheckCircle2 } from 'lucide-react'
import { getVisitLogsByDateRange, getSettings, getLocalDateStr, cleanDomain } from '../storage/db'
import { PageVisitRecord, AppSettings } from '../storage/types'
import { SelectOption } from '../components/CustomSelect'
import { SkeletonCard, SkeletonChart } from '../components/Skeleton'

import Sidebar from './Sidebar'
import OverviewTab from './OverviewTab'
import SiteListTab from './SiteListTab'
import SiteDetailTab from './SiteDetailTab'
import CompareTab from './CompareTab'
import AboutTab from './AboutTab'
import SettingsTab from './SettingsTab'
import { TabType, buildDomainMap, buildSiteList, buildDomainStatsList, formatMs } from './utils'

import DateRangePicker, { DateRangeType } from '../components/DateRangePicker'

export default function Options() {
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [dateRange, setDateRange] = useState<DateRangeType>('today')
  const [customStartDate, setCustomStartDate] = useState<string>(getLocalDateStr(new Date()))
  const [customEndDate, setCustomEndDate] = useState<string>(getLocalDateStr(new Date()))

  const [logs, setLogs] = useState<PageVisitRecord[]>([])
  const [settings, setSettingsState] = useState<AppSettings>({
    enableIdleDetection: false,
    idleThresholdSeconds: 180,
    blacklist: ['localhost', '127.0.0.1'],
    mergeSubdomains: false,
    showBadge: true,
    enableDailyGoal: false,
    dailyGoalHours: 4,
    notifyOnGoalReached: true,
    autoRefresh: true,
    autoRefreshIntervalSeconds: 5,
    darkMode: 'system',
  })

  const [selectedDomain, setSelectedDomain] = useState<string>('')
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [initialLoading, setInitialLoading] = useState<boolean>(true)
  const initialLoadDone = useRef(false)

  // 键盘快捷键
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.shiftKey && e.key === 'I') {
        e.preventDefault()
        window.open(chrome.runtime.getURL('src/options/index.html'), '_blank')
      }
      if (!mod && !e.shiftKey && e.key === 'r' && document.activeElement === document.body) {
        e.preventDefault()
        handleRefresh()
      }
      if (!mod && !e.shiftKey && e.key === '1') setActiveTab('overview')
      if (!mod && !e.shiftKey && e.key === '2') setActiveTab('site_list')
      if (!mod && !e.shiftKey && e.key === '3') setActiveTab('site_detail')
      if (!mod && !e.shiftKey && e.key === '4') setActiveTab('compare')
      if (!mod && !e.shiftKey && e.key === '5') setActiveTab('settings')
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    sendFlushAndLoad(true)
  }, [dateRange, customStartDate, customEndDate])

  // 定时自动刷新仪表盘数据
  useEffect(() => {
    if (!settings.autoRefresh) return
    const intervalMs = (settings.autoRefreshIntervalSeconds || 5) * 1000
    const timer = setInterval(() => {
      sendFlushAndLoad(false)
    }, intervalMs)

    return () => clearInterval(timer)
  }, [
    settings.autoRefresh,
    settings.autoRefreshIntervalSeconds,
    dateRange,
    customStartDate,
    customEndDate,
  ])

  function sendFlushAndLoad(loadSettings = false) {
    let loaded = false
    const doLoad = () => {
      if (loaded) return
      loaded = true
      loadData(loadSettings)
    }
    chrome.runtime.sendMessage({ type: 'FLUSH_NOW' }, () => {
      if (chrome.runtime.lastError) {
        console.warn('FLUSH_NOW failed:', chrome.runtime.lastError.message)
      }
      doLoad()
    })
    setTimeout(doLoad, 1500)
  }

  async function loadData(loadSettings = false) {
    try {
      const end = new Date()
      const start = new Date()

      let startStr = getLocalDateStr(start)
      let endStr = getLocalDateStr(end)

      if (dateRange === 'today') {
        startStr = getLocalDateStr(start)
        endStr = getLocalDateStr(end)
      } else if (dateRange === '7days') {
        start.setDate(end.getDate() - 6)
        startStr = getLocalDateStr(start)
        endStr = getLocalDateStr(end)
      } else if (dateRange === '30days') {
        start.setDate(end.getDate() - 29)
        startStr = getLocalDateStr(start)
        endStr = getLocalDateStr(end)
      } else if (dateRange === 'custom') {
        startStr = customStartDate || getLocalDateStr(start)
        endStr = customEndDate || getLocalDateStr(end)
        if (startStr > endStr) {
          const tmp = startStr
          startStr = endStr
          endStr = tmp
        }
      }

      const fetchedLogs = await getVisitLogsByDateRange(startStr, endStr)
      setLogs(fetchedLogs)

      if (loadSettings) {
        const s = await getSettings()
        setSettingsState(s)
      }

      const domains = Array.from(new Set(fetchedLogs.map((l) => cleanDomain(l.domain))))
      setSelectedDomain((prev) => (prev ? prev : domains.length > 0 ? domains[0] : ''))

      if (!initialLoadDone.current) {
        initialLoadDone.current = true
        setInitialLoading(false)
      }
    } catch (err) {
      console.error('Error loading dashboard data:', err)
    }
  }

  function handleRefresh() {
    setRefreshing(true)
    sendFlushAndLoad(false)
    setTimeout(() => setRefreshing(false), 300)
  }

  function handleJumpToDetail(domain: string) {
    setSelectedDomain(domain)
    setActiveTab('site_detail')
  }

  function showFlashMessage(msg: string) {
    setStatusMessage(msg)
    setTimeout(() => setStatusMessage(''), 3000)
  }

  // 聚合逻辑
  const domainMap = useMemo(() => buildDomainMap(logs, cleanDomain), [logs])
  const siteList = useMemo(() => buildSiteList(domainMap), [domainMap])
  const domainStatsList = useMemo(() => buildDomainStatsList(siteList), [siteList])

  const domainSelectOptions: SelectOption[] = useMemo(
    () =>
      domainStatsList.map((d) => ({
        value: d.domain,
        label: d.domain,
        subLabel: formatMs(d.activeTimeMs),
      })),
    [domainStatsList],
  )

  const totalActiveMs = useMemo(
    () => logs.reduce((sum, item) => sum + item.activeTimeMs, 0),
    [logs],
  )
  const totalOpenMs = useMemo(() => logs.reduce((sum, item) => sum + item.openTimeMs, 0), [logs])
  const focusScore = useMemo(
    () => (totalOpenMs > 0 ? Math.round((totalActiveMs / totalOpenMs) * 100) : 0),
    [totalActiveMs, totalOpenMs],
  )

  return (
    <div className='flex h-screen bg-[#F0F2F8] dark:bg-black text-slate-800 dark:text-gray-200 font-sans overflow-hidden'>
      {/* 模块化 Sidebar 组件 */}
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      {/* 右侧主内容区 */}
      <main className='flex-1 overflow-y-auto relative flex flex-col'>
        {/* 固定吸顶 Header & 时间筛选工具栏 */}
        <header className='sticky top-0 z-30 bg-[#F0F2F8]/95 dark:bg-black/95 backdrop-blur-md px-8 py-5 border-b border-slate-200/60 dark:border-neutral-800 flex items-center justify-between shadow-sm shrink-0 mb-6'>
          <div>
            <h2 className='text-2xl font-bold text-slate-900 dark:text-white tracking-tight'>
              {activeTab === 'overview' && '概览分析'}
              {activeTab === 'site_list' && '网站明细'}
              {activeTab === 'site_detail' && '单站下钻'}
              {activeTab === 'compare' && '跨段比对'}
              {activeTab === 'about' && '项目介绍'}
              {activeTab === 'settings' && '偏好设置'}
            </h2>
            <p className='text-xs font-semibold text-[#64748B] dark:text-gray-400 mt-1'>
              InsightTrack · 洞察真实注意力分配 · R 刷新 · 1-5 切换面板
            </p>
          </div>

          <div className='flex items-center space-x-3'>
            {statusMessage && (
              <div className='flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold animate-in fade-in duration-200'>
                <CheckCircle2 className='w-4 h-4' />
                <span>{statusMessage}</span>
              </div>
            )}

            <button
              onClick={handleRefresh}
              className='px-3.5 py-2 bg-white dark:bg-black hover:bg-slate-50 dark:hover:bg-neutral-900 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-gray-300 font-bold text-xs rounded-xl flex items-center space-x-1.5 shadow-sm transition-all'
              title='强制将后台未落盘的内存时间写盘并刷新'
            >
              <RotateCw
                className={`w-3.5 h-3.5 text-[#2563EB] ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>刷新数据</span>
            </button>

            {/* 自定义弹出下拉式时间范围选择器 */}
            <DateRangePicker
              dateRange={dateRange}
              startDate={customStartDate}
              endDate={customEndDate}
              onChange={(range, s, e) => {
                setDateRange(range)
                setCustomStartDate(s)
                setCustomEndDate(e)
              }}
            />
          </div>
        </header>

        {/* 动态渲染组件化的各 Tab 内容页 */}
        <div className='px-8 pb-8 flex-1'>
          {initialLoading ? (
            <div className='space-y-6'>
              <div className='grid grid-cols-3 gap-6'>
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
              <div className='grid grid-cols-2 gap-6'>
                <SkeletonChart />
                <SkeletonChart />
              </div>
              <SkeletonChart />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewTab
                  totalActiveMs={totalActiveMs}
                  totalOpenMs={totalOpenMs}
                  focusScore={focusScore}
                  domainStatsList={domainStatsList}
                  domainMap={domainMap}
                  logs={logs}
                />
              )}

              {activeTab === 'site_list' && (
                <SiteListTab siteList={siteList} onJumpToDetail={handleJumpToDetail} />
              )}

              {activeTab === 'site_detail' && (
                <SiteDetailTab
                  selectedDomain={selectedDomain}
                  onDomainChange={setSelectedDomain}
                  domainSelectOptions={domainSelectOptions}
                  domainMap={domainMap}
                  logs={logs}
                />
              )}

              {activeTab === 'compare' && (
                <CompareTab
                  domainSelectOptions={domainSelectOptions}
                  initialDomain={selectedDomain}
                  logs={logs}
                  domainMap={domainMap}
                />
              )}

              {activeTab === 'about' && <AboutTab />}

              {activeTab === 'settings' && (
                <SettingsTab
                  settings={settings}
                  logs={logs}
                  onSettingsChange={setSettingsState}
                  onDataChange={loadData}
                  onFlashMessage={showFlashMessage}
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
