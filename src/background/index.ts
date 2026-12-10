import {
  recordVisitBatch,
  getSettings,
  isBlacklisted,
  cleanDomain,
  normalizeDomain,
  isTrackableUrl,
  getVisitLogsByDateRange,
  getLocalDateStr,
  VisitBatchEntry,
} from '../storage/db'
import { AppSettings } from '../storage/types'
import { formatDurationMs } from '../lib/format'
import { getSiteLimitMinutes } from '../lib/categories'

interface TrackingState {
  windowFocused: boolean
  userActiveInContent: boolean
  lastFlushTime: number
  lastUserActivityTime: number
}

// 超过 65 秒视为电脑休眠或 Service Worker 长时间挂起，丢弃异常跨度防虚假时长
const MAX_FLUSH_GAP_MS = 65_000
// 每累计 5 秒（或关键事件）批量落盘一次，大幅减少 IndexedDB 事务频率
const PERSIST_EVERY_TICKS = 5
// 同一标签页弹出限额提醒浮层的最小冷却间隔
const OVERLAY_COOLDOWN_MS = 10_000

let state: TrackingState = {
  windowFocused: true,
  userActiveInContent: true,
  lastFlushTime: Date.now(),
  lastUserActivityTime: Date.now(),
}

const domainActiveCache = new Map<string, number>()
const pendingDeltas = new Map<string, VisitBatchEntry>()
let pendingTicks = 0
let cacheDateStr = ''
let cacheInitialized = false
let todayTotalActiveMs = 0

let cachedEnableIdleDetection = false
let cachedIdleThresholdMs = 180_000

// 单站限额守护状态（按自然日自动重置）
let limitDateStr = ''
const warnedLimitDomains = new Set<string>()
const snoozedUntilMap = new Map<string, number>()
const ignoredLimitToday = new Set<string>()
const lastOverlaySentAt = new Map<number, number>()

function ensureLimitStateForToday(todayStr: string) {
  if (limitDateStr !== todayStr) {
    limitDateStr = todayStr
    warnedLimitDomains.clear()
    snoozedUntilMap.clear()
    ignoredLimitToday.clear()
    lastOverlaySentAt.clear()
  }
}

async function seedBadgeCache() {
  try {
    const todayStr = getLocalDateStr()
    ensureLimitStateForToday(todayStr)
    const [logs, settings] = await Promise.all([
      getVisitLogsByDateRange(todayStr, todayStr),
      getSettings(),
    ])
    cachedEnableIdleDetection = settings.enableIdleDetection
    cachedIdleThresholdMs = Math.max(15, settings.idleThresholdSeconds || 180) * 1000

    domainActiveCache.clear()
    let totalActive = 0
    logs.forEach((log) => {
      const domain = normalizeDomain(log.domain, settings.mergeSubdomains)
      const cached = domainActiveCache.get(domain) || 0
      domainActiveCache.set(domain, cached + log.activeTimeMs)
      totalActive += log.activeTimeMs
    })
    todayTotalActiveMs = totalActive
    cacheDateStr = todayStr
    cacheInitialized = true
  } catch (err) {
    console.error('Error seeding badge cache:', err)
  }
}

// 确保 SW 唤醒或跨午夜时内存缓存已与当日 IndexedDB 同步
async function ensureBadgeCacheReady() {
  const todayStr = getLocalDateStr()
  ensureLimitStateForToday(todayStr)
  if (!cacheInitialized || cacheDateStr !== todayStr) {
    if (cacheInitialized && cacheDateStr !== todayStr && pendingDeltas.size > 0) {
      await persistPendingDeltas()
    }
    await seedBadgeCache()
  }
}

async function syncIdleDetectionInterval() {
  try {
    const settings = await getSettings()
    cachedEnableIdleDetection = settings.enableIdleDetection
    const seconds = Math.max(15, Math.round(settings.idleThresholdSeconds || 180))
    cachedIdleThresholdMs = seconds * 1000
    if (chrome.idle) {
      chrome.idle.setDetectionInterval(seconds)
    }
  } catch (err) {
    console.error('Error syncing idle detection interval:', err)
  }
}

async function checkDailyGoalNotification(settings: AppSettings) {
  if (!settings.enableDailyGoal || !settings.notifyOnGoalReached) return
  if (!chrome.notifications) return

  const goalMs = Math.max(1, settings.dailyGoalHours || 4) * 3600_000
  if (todayTotalActiveMs < goalMs) return

  const todayStr = getLocalDateStr()
  try {
    const stored = await new Promise<{ lastGoalNotifiedDate?: string }>((resolve) => {
      chrome.storage.local.get(['lastGoalNotifiedDate'], (res) => {
        if (chrome.runtime.lastError) {
          resolve({})
          return
        }
        resolve(res)
      })
    })

    if (stored.lastGoalNotifiedDate === todayStr) return

    await new Promise<void>((resolve) => {
      chrome.storage.local.set({ lastGoalNotifiedDate: todayStr }, () => resolve())
    })

    chrome.notifications.create(`insighttrack-goal-${todayStr}`, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
      title: 'InsightTrack 注意力目标提醒',
      message: `您今日网页实际活跃时长已达到设定的 ${settings.dailyGoalHours} 小时上限，建议适当休息！`,
      priority: 1,
    })
  } catch (err) {
    console.error('Error sending daily goal notification:', err)
  }
}

async function checkSiteLimitGuard(
  tabId: number | undefined,
  rawDomain: string,
  domain: string,
  settings: AppSettings,
) {
  const limitMinutes =
    getSiteLimitMinutes(rawDomain, settings.siteLimits) ??
    getSiteLimitMinutes(domain, settings.siteLimits)
  if (!limitMinutes) return

  const limitMs = limitMinutes * 60_000
  const usedMs = domainActiveCache.get(domain) || 0

  // 80% 预警桌面通知（每日每站一次）
  if (usedMs >= limitMs * 0.8 && usedMs < limitMs && !warnedLimitDomains.has(domain)) {
    warnedLimitDomains.add(domain)
    if (chrome.notifications) {
      chrome.notifications.create(`insighttrack-limit-warn-${limitDateStr}-${domain}`, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon-128.png'),
        title: `即将到达 ${domain} 每日限额`,
        message: `今日已活跃 ${formatDurationMs(usedMs)}，接近您设定的 ${limitMinutes} 分钟上限。`,
        priority: 1,
      })
    }
  }

  // 100% 达到上限：网页内温和毛玻璃提醒浮层
  if (usedMs < limitMs || !settings.enableSiteLimitOverlay || tabId === undefined) return
  if (ignoredLimitToday.has(domain) || ignoredLimitToday.has(cleanDomain(rawDomain))) return

  const now = Date.now()
  const snoozedUntil = snoozedUntilMap.get(domain) || 0
  if (now < snoozedUntil) return

  const lastSent = lastOverlaySentAt.get(tabId) || 0
  if (now - lastSent < OVERLAY_COOLDOWN_MS) return

  lastOverlaySentAt.set(tabId, now)
  try {
    await chrome.tabs.sendMessage(tabId, {
      type: 'SHOW_SITE_LIMIT_OVERLAY',
      domain,
      usedMs,
      limitMs,
    })
  } catch {
    // 忽略未注入或受限页面（如 Chrome 应用商店）的通信异常
  }
}

function mergePendingDelta(entry: VisitBatchEntry) {
  const existing = pendingDeltas.get(entry.url)
  if (existing) {
    existing.openDurationMs += entry.openDurationMs
    existing.activeDurationMs += entry.activeDurationMs
    if (entry.title) existing.title = entry.title
  } else {
    pendingDeltas.set(entry.url, { ...entry })
  }
}

// 原子取出内存缓冲快照并以单次 IndexedDB 事务批量落盘
async function persistPendingDeltas(settingsOverride?: AppSettings) {
  if (pendingDeltas.size === 0) {
    pendingTicks = 0
    return
  }

  const snapshot = Array.from(pendingDeltas.values())
  pendingDeltas.clear()
  pendingTicks = 0

  try {
    await recordVisitBatch(snapshot, settingsOverride)
  } catch (err) {
    for (const item of snapshot) {
      mergePendingDelta(item)
    }
    throw err
  }
}

// 采集从 lastFlushTime 到当前时间点所有打开标签页的驻留与活跃增量
async function flushCurrentTime(persistNow = false) {
  const now = Date.now()
  const elapsedMs = now - state.lastFlushTime
  state.lastFlushTime = now

  if (elapsedMs > MAX_FLUSH_GAP_MS) {
    if (persistNow && pendingDeltas.size > 0) {
      await persistPendingDeltas()
    }
    return
  }

  try {
    await ensureBadgeCacheReady()

    const settings = await getSettings()
    cachedEnableIdleDetection = settings.enableIdleDetection
    cachedIdleThresholdMs = Math.max(15, settings.idleThresholdSeconds || 180) * 1000

    let activeTabCheck: { tabId?: number; rawDomain: string; domain: string } | null = null

    if (elapsedMs > 0) {
      const [allTabs, focusedTabs] = await Promise.all([
        chrome.tabs.query({}),
        chrome.tabs.query({ active: true, currentWindow: true }),
      ])

      const focusedActiveTab = focusedTabs[0]
      const focusedTabId = state.windowFocused && focusedActiveTab ? focusedActiveTab.id : null

      const idleThresholdMs = settings.idleThresholdSeconds * 1000
      const isUserActive = settings.enableIdleDetection
        ? state.windowFocused &&
          state.userActiveInContent &&
          now - state.lastUserActivityTime <= idleThresholdMs
        : state.windowFocused

      for (const tab of allTabs || []) {
        if (!tab.url || !isTrackableUrl(tab.url)) continue

        let rawDomain = ''
        try {
          rawDomain = new URL(tab.url).hostname
        } catch {
          continue
        }

        const cleaned = cleanDomain(rawDomain)
        if (
          !cleaned ||
          isBlacklisted(cleaned, settings.blacklist) ||
          isBlacklisted(rawDomain, settings.blacklist)
        ) {
          continue
        }

        const domain = normalizeDomain(rawDomain, settings.mergeSubdomains)
        const isThisActiveTab = tab.id === focusedTabId

        const openMs = elapsedMs
        const activeMs = isThisActiveTab && isUserActive ? elapsedMs : 0

        mergePendingDelta({
          url: tab.url,
          title: tab.title || domain,
          openDurationMs: openMs,
          activeDurationMs: activeMs,
        })

        if (isThisActiveTab && activeMs > 0) {
          const cached = domainActiveCache.get(domain) || 0
          domainActiveCache.set(domain, cached + activeMs)
          todayTotalActiveMs += activeMs
          activeTabCheck = { tabId: tab.id, rawDomain, domain }
        }
      }

      pendingTicks += 1
    }

    if (persistNow || pendingTicks >= PERSIST_EVERY_TICKS) {
      await persistPendingDeltas(settings)
    }

    await checkDailyGoalNotification(settings)
    if (activeTabCheck) {
      await checkSiteLimitGuard(
        activeTabCheck.tabId,
        activeTabCheck.rawDomain,
        activeTabCheck.domain,
        settings,
      )
    }
  } catch (err) {
    console.error('Error in flushCurrentTime:', err)
  }
}

// 串行互斥队列：确保定时器、Tab 切换、窗口聚焦与 FLUSH_NOW 不会并发写 IndexedDB
let flushQueue: Promise<void> = Promise.resolve()

function enqueueFlush(persistNow = false): Promise<void> {
  const next = flushQueue.then(() => flushCurrentTime(persistNow))
  flushQueue = next.catch((err) => {
    console.error('Error in flush queue:', err)
  })
  return next
}

// 实时更新扩展图标在 Chrome 工具栏右上的 Badge 角标文本
async function updateBadge() {
  try {
    await ensureBadgeCacheReady()
    const settings = await getSettings()
    if (!settings.showBadge) {
      await chrome.action.setBadgeText({ text: '' })
      return
    }

    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    let tab = tabs && tabs[0]

    if (!tab || !tab.url || !isTrackableUrl(tab.url)) {
      const normalTabs = await chrome.tabs.query({ active: true, windowType: 'normal' })
      if (normalTabs && normalTabs.length > 0 && isTrackableUrl(normalTabs[0].url || '')) {
        tab = normalTabs[0]
      }
    }

    if (!tab || !tab.url) {
      await chrome.action.setBadgeText({ text: '' })
      return
    }

    let rawDomain = ''
    try {
      rawDomain = new URL(tab.url).hostname
    } catch {
      await chrome.action.setBadgeText({ text: '' })
      return
    }

    const cleaned = cleanDomain(rawDomain)
    if (
      !cleaned ||
      isBlacklisted(cleaned, settings.blacklist) ||
      isBlacklisted(rawDomain, settings.blacklist)
    ) {
      await chrome.action.setBadgeText({ text: '' })
      return
    }

    const domain = normalizeDomain(rawDomain, settings.mergeSubdomains)
    const activeMs = domainActiveCache.get(domain) || 0
    const totalSec = Math.floor(activeMs / 1000)

    let text = ''
    if (totalSec <= 0) {
      text = ''
    } else if (totalSec < 60) {
      text = `${totalSec}s`
    } else {
      const mins = Math.floor(totalSec / 60)
      if (mins < 60) {
        text = `${mins}m`
      } else {
        const hours = Math.min(99, Math.floor(mins / 60))
        text = `${hours}h`
      }
    }

    await chrome.action.setBadgeBackgroundColor({ color: '#2563EB' })
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ color: '#FFFFFF' })
    }
    await chrome.action.setBadgeText({ text })
  } catch (err) {
    console.error('Error updating badge:', err)
  }
}

// 每秒采集时间增量并更新右上角 Badge，每 5 秒批量落盘一次
let flushTimer: ReturnType<typeof setTimeout> | null = null
function scheduleNextFlush() {
  if (flushTimer) clearTimeout(flushTimer)
  flushTimer = setTimeout(async () => {
    await enqueueFlush(false)
    await updateBadge()
    scheduleNextFlush()
  }, 1000)
}
scheduleNextFlush()

// 保底 Alarm（防休眠唤醒并强制落盘）
chrome.alarms.create('FLUSH_ALARM', { periodInMinutes: 1 })
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'FLUSH_ALARM') {
    await enqueueFlush(true)
    await updateBadge()
  }
})

// 监听标签页激活、更新与焦点变化
chrome.tabs.onActivated.addListener(async () => {
  await enqueueFlush(true)
  await updateBadge()
})

chrome.tabs.onUpdated.addListener(async (_tabId, changeInfo) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    await enqueueFlush(true)
    await updateBadge()
  }
})

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  await enqueueFlush(true)
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    state.windowFocused = false
  } else {
    state.windowFocused = true
    state.lastUserActivityTime = Date.now()
  }
  await updateBadge()
})

// 监听设置变更：动态同步 idle 检测阈值、子域名归并缓存并刷新 Badge
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local' || !changes.settings) return
  void syncIdleDetectionInterval()
  const oldMerge = changes.settings.oldValue?.mergeSubdomains
  const newMerge = changes.settings.newValue?.mergeSubdomains
  if (oldMerge !== newMerge) {
    void seedBadgeCache().then(() => updateBadge())
  } else {
    void updateBadge()
  }
})

// 监听来自 Content Script / Popup / Options 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'USER_ACTIVITY') {
    state.userActiveInContent = true
    state.lastUserActivityTime = Date.now()
    return false
  } else if (message.type === 'FLUSH_NOW') {
    enqueueFlush(true)
      .then(() => updateBadge())
      .then(() => {
        sendResponse({ status: 'flushed' })
      })
      .catch((err) => {
        console.error('Error in FLUSH_NOW:', err)
        sendResponse({ status: 'error' })
      })
    return true
  } else if (message.type === 'RESET_CACHE') {
    flushQueue = flushQueue
      .then(async () => {
        pendingDeltas.clear()
        pendingTicks = 0
        domainActiveCache.clear()
        todayTotalActiveMs = 0
        cacheInitialized = false
        warnedLimitDomains.clear()
        snoozedUntilMap.clear()
        ignoredLimitToday.clear()
        lastOverlaySentAt.clear()
        state.lastFlushTime = Date.now()
        await seedBadgeCache()
        await updateBadge()
      })
      .catch((err) => {
        console.error('Error in RESET_CACHE:', err)
      })
    flushQueue.then(() => {
      sendResponse({ status: 'reset' })
    })
    return true
  } else if (message.type === 'SNOOZE_SITE_LIMIT') {
    const dom = cleanDomain(String(message.domain || ''))
    const mins = Math.max(1, Number(message.minutes) || 5)
    if (dom) {
      snoozedUntilMap.set(dom, Date.now() + mins * 60_000)
    }
    return false
  } else if (message.type === 'IGNORE_SITE_LIMIT_TODAY') {
    const dom = cleanDomain(String(message.domain || ''))
    if (dom) {
      ignoredLimitToday.add(dom)
    }
    return false
  } else if (message.type === 'CLOSE_CURRENT_TAB') {
    if (sender.tab?.id !== undefined) {
      chrome.tabs.remove(sender.tab.id).catch(() => {})
    }
    return false
  } else if (message.type === 'GET_CURRENT_STATUS') {
    const now = Date.now()
    const isIdle =
      !state.windowFocused ||
      (cachedEnableIdleDetection &&
        (!state.userActiveInContent || now - state.lastUserActivityTime > cachedIdleThresholdMs))
    sendResponse({
      windowFocused: state.windowFocused,
      userActive: state.userActiveInContent,
      isIdle,
      todayTotalActiveMs,
    })
    return false
  }
  return false
})

// 结合 chrome.idle API 监听系统空闲状态
if (chrome.idle) {
  chrome.idle.onStateChanged.addListener(async (newState) => {
    await enqueueFlush(true)
    if (newState === 'active') {
      state.userActiveInContent = true
      state.lastUserActivityTime = Date.now()
    } else {
      state.userActiveInContent = false
    }
    await updateBadge()
  })
}

chrome.runtime.onInstalled.addListener(async () => {
  await syncIdleDetectionInterval()
  await seedBadgeCache()
  await updateBadge()
})

chrome.runtime.onStartup.addListener(async () => {
  await syncIdleDetectionInterval()
  await seedBadgeCache()
  await updateBadge()
})
