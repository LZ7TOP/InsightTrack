import { openDB, DBSchema, IDBPDatabase } from 'idb'
import { PageVisitRecord, AppSettings } from './types'

interface InsightTrackDB extends DBSchema {
  visit_logs: {
    key: number
    value: PageVisitRecord
    indexes: {
      'by-date': string
      'by-domain': string
      'by-date-domain': [string, string]
    }
  }
}

export interface VisitBatchEntry {
  url: string
  title: string
  openDurationMs: number
  activeDurationMs: number
}

export interface ImportVisitLogsResult {
  imported: number
  skipped: number
  duplicates: number
}

const DB_NAME = 'InsightTrackDB'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<InsightTrackDB>> | null = null

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<InsightTrackDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore('visit_logs', {
          keyPath: 'id',
          autoIncrement: true,
        })
        store.createIndex('by-date', 'date')
        store.createIndex('by-domain', 'domain')
        store.createIndex('by-date-domain', ['date', 'domain'])
      },
    })
  }
  return dbPromise
}

// 常见双段公共后缀，用于子域名归并时准确识别主域名
const MULTI_PART_SUFFIXES = new Set([
  'com.cn',
  'net.cn',
  'org.cn',
  'gov.cn',
  'edu.cn',
  'ac.cn',
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'co.jp',
  'ne.jp',
  'or.jp',
  'com.hk',
  'com.tw',
  'com.au',
  'net.au',
  'org.au',
  'co.kr',
  'com.sg',
  'com.br',
  'co.in',
  'co.nz',
])

const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/

// 域名规范化清洗：转小写并移除前缀 www.
export function cleanDomain(hostname: string): string {
  if (!hostname) return ''
  let d = hostname.trim().toLowerCase()
  if (d.startsWith('www.')) {
    d = d.slice(4)
  }
  return d
}

// 域名规范化与可选的二级/多级子域名归并（如 blog.github.com -> github.com）
export function normalizeDomain(hostname: string, mergeSubdomains = false): string {
  const cleaned = cleanDomain(hostname)
  if (!cleaned || !mergeSubdomains) return cleaned

  // IP 地址、IPv6 或无点主机名（如 localhost）不做截断归并
  if (IPV4_RE.test(cleaned) || cleaned.includes(':') || !cleaned.includes('.')) {
    return cleaned
  }

  const parts = cleaned.split('.').filter(Boolean)
  if (parts.length <= 2) return cleaned

  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`
  if (MULTI_PART_SUFFIXES.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.')
  }
  return parts.slice(-2).join('.')
}

// 获取本地时区 YYYY-MM-DD 字符串
export function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// 解析本地 YYYY-MM-DD 字符串为 Date（避免 UTC 偏移导致差一天）
export function parseLocalDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

// 计算相对基准日期偏移指定天数后的 YYYY-MM-DD
export function getDateOffsetStr(baseDateStr: string, offsetDays: number): string {
  const date = parseLocalDateStr(baseDateStr)
  date.setDate(date.getDate() + offsetDays)
  return getLocalDateStr(date)
}

// 获取与当前筛选区间等长的上一周期起止日期
export function getPreviousDateRange(
  startStr: string,
  endStr: string,
): { prevStart: string; prevEnd: string } {
  const start = parseLocalDateStr(startStr)
  const end = parseLocalDateStr(endStr)
  const spanDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1)
  const prevEnd = getDateOffsetStr(startStr, -1)
  const prevStart = getDateOffsetStr(prevEnd, -(spanDays - 1))
  return { prevStart, prevEnd }
}

// 获取最近 N 天（含今天或指定截止日）的起止日期
export function getLastNDaysRange(
  days: number,
  endDateStr: string = getLocalDateStr(),
): { start: string; end: string } {
  const clamped = Math.max(1, Math.round(days))
  return {
    start: getDateOffsetStr(endDateStr, -(clamped - 1)),
    end: endDateStr,
  }
}

// 判断 URL 是否可被追踪（仅允许 http/https 网页）
export function isTrackableUrl(url: string): boolean {
  if (!url) return false
  const blockedPrefixes = [
    'chrome://',
    'chrome-extension://',
    'moz-extension://',
    'edge://',
    'brave://',
    'opera://',
    'about:',
    'chrome-search://',
    'file://',
    'data:',
    'javascript:',
  ]
  return !blockedPrefixes.some((prefix) => url.startsWith(prefix))
}

// 批量记录或累加一次停留与活跃时长（单事务完成，显著降低磁盘 I/O）
export async function recordVisitBatch(
  entries: VisitBatchEntry[],
  settingsOverride?: AppSettings,
): Promise<void> {
  if (!entries || entries.length === 0) return

  const settings = settingsOverride || (await getSettings())
  const now = new Date()
  const dateStr = getLocalDateStr(now)
  const hour = now.getHours()
  const timestamp = now.getTime()

  // 在内存中先按 (domain, url) 预合并，避免同事务内重复建记录
  const aggregated = new Map<
    string,
    { domain: string; url: string; title: string; openTimeMs: number; activeTimeMs: number }
  >()

  for (const entry of entries) {
    if (!isTrackableUrl(entry.url)) continue

    let rawDomain = ''
    try {
      rawDomain = new URL(entry.url).hostname
    } catch {
      continue
    }
    if (!rawDomain) continue

    const cleaned = cleanDomain(rawDomain)
    if (
      isBlacklisted(cleaned, settings.blacklist) ||
      isBlacklisted(rawDomain, settings.blacklist)
    ) {
      continue
    }

    const domain = normalizeDomain(rawDomain, settings.mergeSubdomains)
    const key = `${domain}|${entry.url}`
    const existing = aggregated.get(key)
    if (existing) {
      existing.openTimeMs += entry.openDurationMs
      existing.activeTimeMs += entry.activeDurationMs
      if (entry.title && entry.title !== domain && entry.title !== cleaned) {
        existing.title = entry.title
      }
    } else {
      aggregated.set(key, {
        domain,
        url: entry.url,
        title: entry.title || domain,
        openTimeMs: entry.openDurationMs,
        activeTimeMs: entry.activeDurationMs,
      })
    }
  }

  if (aggregated.size === 0) return

  const db = await getDB()
  const tx = db.transaction('visit_logs', 'readwrite')
  const index = tx.store.index('by-date-domain')
  const domainLogsCache = new Map<string, PageVisitRecord[]>()

  for (const item of aggregated.values()) {
    let logsForDomain = domainLogsCache.get(item.domain)
    if (!logsForDomain) {
      logsForDomain = await index.getAll([dateStr, item.domain])
      domainLogsCache.set(item.domain, logsForDomain)
    }

    const existingRecord = logsForDomain.find((r) => r.url === item.url && r.hour === hour)
    if (existingRecord) {
      existingRecord.openTimeMs += item.openTimeMs
      existingRecord.activeTimeMs += item.activeTimeMs
      if (item.title && item.title !== item.domain) {
        existingRecord.title = item.title
      }
      existingRecord.timestamp = timestamp
      await tx.store.put(existingRecord)
    } else {
      const record: PageVisitRecord = {
        domain: item.domain,
        url: item.url,
        title: item.title || item.domain,
        date: dateStr,
        hour,
        openTimeMs: item.openTimeMs,
        activeTimeMs: item.activeTimeMs,
        timestamp,
      }
      await tx.store.add(record)
    }
  }

  await tx.done
}

// 记录或累加单条停留与活跃时长
export async function recordVisitTime(
  url: string,
  title: string,
  openDurationMs: number,
  activeDurationMs: number,
): Promise<void> {
  await recordVisitBatch([{ url, title, openDurationMs, activeDurationMs }])
}

// 获取全部历史记录（用于全量 JSON 备份导出）
export async function getAllVisitLogs(): Promise<PageVisitRecord[]> {
  const db = await getDB()
  return await db.getAll('visit_logs')
}

// 获取某个时间范围内的所有记录（使用 by-date 索引做范围查询）
export async function getVisitLogsByDateRange(
  startDate: string,
  endDate: string,
): Promise<PageVisitRecord[]> {
  const db = await getDB()
  const range = IDBKeyRange.bound(startDate, endDate)
  return await db.getAllFromIndex('visit_logs', 'by-date', range)
}

// 获取特定域名的所有历史记录（使用 by-domain 索引）
export async function getLogsByDomain(domain: string): Promise<PageVisitRecord[]> {
  const db = await getDB()
  const cleaned = cleanDomain(domain)
  return await db.getAllFromIndex('visit_logs', 'by-domain', cleaned)
}

// 清空所有记录
export async function clearAllLogs(): Promise<void> {
  const db = await getDB()
  await db.clear('visit_logs')
}

// 清除指定天数以前的历史记录
export async function clearLogsOlderThan(days: number): Promise<number> {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  const cutoffStr = getLocalDateStr(cutoff)

  const db = await getDB()
  const range = IDBKeyRange.upperBound(cutoffStr, true)
  const oldLogs = await db.getAllFromIndex('visit_logs', 'by-date', range)

  const tx = db.transaction('visit_logs', 'readwrite')
  for (const log of oldLogs) {
    if (log.id !== undefined) {
      await tx.store.delete(log.id)
    }
  }
  await tx.done
  return oldLogs.length
}

const DATE_STR_RE = /^\d{4}-\d{2}-\d{2}$/

// 严格校验单条导入记录，拦截畸形数据或非法数值
export function validateVisitRecord(raw: unknown): PageVisitRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>

  if (typeof r.domain !== 'string' || !r.domain.trim() || r.domain.length > 255) return null
  if (typeof r.url !== 'string' || !r.url.trim() || !isTrackableUrl(r.url.trim())) return null
  if (typeof r.date !== 'string' || !DATE_STR_RE.test(r.date)) return null

  const hour = Number(r.hour)
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null

  const openTimeMs = Number(r.openTimeMs)
  const activeTimeMs = Number(r.activeTimeMs)
  const timestamp = Number(r.timestamp)

  if (!Number.isFinite(openTimeMs) || openTimeMs < 0) return null
  if (!Number.isFinite(activeTimeMs) || activeTimeMs < 0) return null
  if (!Number.isFinite(timestamp) || timestamp < 0) return null

  const domain = cleanDomain(r.domain)
  const title = typeof r.title === 'string' && r.title.trim() ? r.title : domain

  return {
    domain,
    url: r.url.trim(),
    title,
    date: r.date,
    hour,
    openTimeMs,
    activeTimeMs: Math.min(activeTimeMs, openTimeMs),
    timestamp,
  }
}

function getRecordDedupKey(record: PageVisitRecord): string {
  return `${record.date}|${record.hour}|${record.domain}|${record.url}|${record.timestamp}`
}

// 导入外部 JSON 备份记录（含逐条字段强校验与去重保护）
export async function importVisitLogs(importedLogs: unknown[]): Promise<ImportVisitLogsResult> {
  const db = await getDB()
  const tx = db.transaction('visit_logs', 'readwrite')

  const existingLogs = await tx.store.getAll()
  const existingKeys = new Set(existingLogs.map(getRecordDedupKey))

  let imported = 0
  let skipped = 0
  let duplicates = 0

  for (const raw of importedLogs) {
    const record = validateVisitRecord(raw)
    if (!record) {
      skipped++
      continue
    }

    const dedupKey = getRecordDedupKey(record)
    if (existingKeys.has(dedupKey)) {
      duplicates++
      continue
    }

    existingKeys.add(dedupKey)
    await tx.store.add(record)
    imported++
  }

  await tx.done
  return { imported, skipped, duplicates }
}

// 设置与配置管理
export const DEFAULT_SETTINGS: AppSettings = {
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
  domainCategories: {},
  siteLimits: {},
  enableSiteLimitOverlay: true,
}

export async function getSettings(): Promise<AppSettings> {
  return new Promise((resolve) => {
    chrome.storage.local.get(['settings'], (result) => {
      if (chrome.runtime.lastError) {
        console.error('Failed to get settings:', chrome.runtime.lastError.message)
        resolve(DEFAULT_SETTINGS)
        return
      }
      resolve({ ...DEFAULT_SETTINGS, ...(result.settings || {}) })
    })
  })
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ settings }, () => {
      if (chrome.runtime.lastError) {
        console.error('Failed to save settings:', chrome.runtime.lastError.message)
        reject(new Error(chrome.runtime.lastError.message))
        return
      }
      resolve()
    })
  })
}

export function isBlacklisted(domain: string, blacklist: string[]): boolean {
  const clean = cleanDomain(domain)
  return blacklist.some((item) => {
    const cleanItem = cleanDomain(item)
    if (!cleanItem) return false
    if (cleanItem.startsWith('*.')) {
      const mainDomain = cleanItem.slice(2)
      return clean === mainDomain || clean.endsWith('.' + mainDomain)
    }
    return clean === cleanItem || clean.endsWith('.' + cleanItem)
  })
}
