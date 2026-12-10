import { cleanDomain, normalizeDomain } from '../storage/db'
import { DomainStats, SiteCategoryId } from '../storage/types'

export interface SiteCategoryMeta {
  id: SiteCategoryId
  label: string
  shortLabel: string
  color: string
  weight: number // 0 ~ 1，用于计算生产力指数
  badgeClass: string
  dotClass: string
}

export const SITE_CATEGORIES: SiteCategoryMeta[] = [
  {
    id: 'work',
    label: '工作开发',
    shortLabel: '工作',
    color: '#2563EB',
    weight: 1,
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800',
    dotClass: 'bg-blue-600',
  },
  {
    id: 'study',
    label: '学习阅读',
    shortLabel: '学习',
    color: '#6366F1',
    weight: 1,
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800',
    dotClass: 'bg-indigo-500',
  },
  {
    id: 'tools',
    label: '效率工具',
    shortLabel: '工具',
    color: '#0891B2',
    weight: 0.85,
    badgeClass:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/70 dark:text-cyan-300 dark:border-cyan-800',
    dotClass: 'bg-cyan-600',
  },
  {
    id: 'social',
    label: '社交资讯',
    shortLabel: '社交',
    color: '#D97706',
    weight: 0.2,
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  {
    id: 'entertainment',
    label: '影音娱乐',
    shortLabel: '娱乐',
    color: '#E11D48',
    weight: 0,
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
  },
  {
    id: 'shopping',
    label: '购物生活',
    shortLabel: '购物',
    color: '#9333EA',
    weight: 0.1,
    badgeClass:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800',
    dotClass: 'bg-purple-600',
  },
  {
    id: 'other',
    label: '其他站点',
    shortLabel: '其他',
    color: '#64748B',
    weight: 0.5,
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-500',
  },
]

export const CATEGORY_MAP: Record<SiteCategoryId, SiteCategoryMeta> = SITE_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item
    return acc
  },
  {} as Record<SiteCategoryId, SiteCategoryMeta>,
)

// 内置常见国内外站点分类映射（80+ 常用域名）
const BUILTIN_DOMAIN_CATEGORIES: Record<string, SiteCategoryId> = {
  // 工作开发
  'github.com': 'work',
  'gitlab.com': 'work',
  'gitee.com': 'work',
  'bitbucket.org': 'work',
  'stackoverflow.com': 'work',
  'stackexchange.com': 'work',
  'developer.mozilla.org': 'work',
  'npmjs.com': 'work',
  'pypi.org': 'work',
  'crates.io': 'work',
  'pkg.go.dev': 'work',
  'vercel.com': 'work',
  'netlify.com': 'work',
  'cloudflare.com': 'work',
  'aws.amazon.com': 'work',
  'console.cloud.google.com': 'work',
  'console.aliyun.com': 'work',
  'cloud.tencent.com': 'work',
  'figma.com': 'work',
  'linear.app': 'work',
  'atlassian.net': 'work',
  'jira.com': 'work',
  'gitlab.cn': 'work',
  'coding.net': 'work',
  'docker.com': 'work',
  'kubernetes.io': 'work',
  'typescriptlang.org': 'work',
  'react.dev': 'work',
  'vuejs.org': 'work',
  'vitejs.dev': 'work',
  'tailwindcss.com': 'work',
  'cursor.com': 'work',
  'huggingface.co': 'work',
  'kaggle.com': 'study',

  // 学习阅读
  'juejin.cn': 'study',
  'csdn.net': 'study',
  'cnblogs.com': 'study',
  'segmentfault.com': 'study',
  'zhihu.com': 'study',
  'leetcode.cn': 'study',
  'leetcode.com': 'study',
  'nowcoder.com': 'study',
  'weread.qq.com': 'study',
  'wikipedia.org': 'study',
  'wikihow.com': 'study',
  'medium.com': 'study',
  'dev.to': 'study',
  'substack.com': 'study',
  'coursera.org': 'study',
  'udemy.com': 'study',
  'edx.org': 'study',
  'khanacademy.org': 'study',
  'icourse163.org': 'study',
  'arxiv.org': 'study',
  'scholar.google.com': 'study',
  'cnki.net': 'study',
  'douban.com': 'study',
  'infoq.cn': 'study',

  // 效率工具 / AI 助手
  'chatgpt.com': 'tools',
  'openai.com': 'tools',
  'claude.ai': 'tools',
  'gemini.google.com': 'tools',
  'aistudio.google.com': 'tools',
  'deepseek.com': 'tools',
  'kimi.moonshot.cn': 'tools',
  'yiyan.baidu.com': 'tools',
  'tongyi.aliyun.com': 'tools',
  'notion.so': 'tools',
  'feishu.cn': 'tools',
  'larkoffice.com': 'tools',
  'yuque.com': 'tools',
  'docs.qq.com': 'tools',
  'shimo.im': 'tools',
  'wolai.com': 'tools',
  'docs.google.com': 'tools',
  'drive.google.com': 'tools',
  'mail.google.com': 'tools',
  'mail.qq.com': 'tools',
  'mail.163.com': 'tools',
  'outlook.live.com': 'tools',
  'translate.google.com': 'tools',
  'fanyi.baidu.com': 'tools',
  'deepl.com': 'tools',
  'excalidraw.com': 'tools',
  'miro.com': 'tools',
  'canva.com': 'tools',
  'processon.com': 'tools',
  'notion.site': 'tools',
  'dingtalk.com': 'tools',

  // 社交资讯
  'weibo.com': 'social',
  'xiaohongshu.com': 'social',
  'x.com': 'social',
  'twitter.com': 'social',
  'reddit.com': 'social',
  'v2ex.com': 'social',
  'tieba.baidu.com': 'social',
  'news.ycombinator.com': 'social',
  '36kr.com': 'social',
  'ithome.com': 'social',
  'discord.com': 'social',
  'slack.com': 'social',
  'web.whatsapp.com': 'social',
  'wx.qq.com': 'social',
  'linkedin.com': 'social',

  // 影音娱乐
  'bilibili.com': 'entertainment',
  'youtube.com': 'entertainment',
  'douyin.com': 'entertainment',
  'kuaishou.com': 'entertainment',
  'iqiyi.com': 'entertainment',
  'v.qq.com': 'entertainment',
  'youku.com': 'entertainment',
  'mgtv.com': 'entertainment',
  'netflix.com': 'entertainment',
  'twitch.tv': 'entertainment',
  'huya.com': 'entertainment',
  'douyu.com': 'entertainment',
  'music.163.com': 'entertainment',
  'y.qq.com': 'entertainment',
  'spotify.com': 'entertainment',
  'steampowered.com': 'entertainment',
  'store.steampowered.com': 'entertainment',

  // 购物生活
  'taobao.com': 'shopping',
  'tmall.com': 'shopping',
  'jd.com': 'shopping',
  'pinduoduo.com': 'shopping',
  'amazon.com': 'shopping',
  'amazon.cn': 'shopping',
  'smzdm.com': 'shopping',
  'meituan.com': 'shopping',
  'dianping.com': 'shopping',
  'ctrip.com': 'shopping',
  '12306.cn': 'shopping',
  'goofish.com': 'shopping',
  '2.taobao.com': 'shopping',
}

function lookupDomainMap<T>(domain: string, table?: Record<string, T>): T | undefined {
  if (!table) return undefined
  const cleaned = cleanDomain(domain)
  if (!cleaned) return undefined

  if (table[cleaned] !== undefined) return table[cleaned]

  // 逐级剥离前缀匹配父级域名规则（如 gist.github.com -> github.com）
  const parts = cleaned.split('.')
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.')
    if (table[parent] !== undefined) return table[parent]
  }

  const root = normalizeDomain(cleaned, true)
  if (table[root] !== undefined) return table[root]
  return undefined
}

// 解析域名所属分类：用户自定义覆盖 > 内置规则 > 默认 other
export function getDomainCategory(
  domain: string,
  customCategories?: Record<string, SiteCategoryId>,
): SiteCategoryId {
  const custom = lookupDomainMap(domain, customCategories)
  if (custom) return custom

  const builtin = lookupDomainMap(domain, BUILTIN_DOMAIN_CATEGORIES)
  if (builtin) return builtin

  return 'other'
}

// 查找域名每日活跃时长限制（分钟），未设置返回 null
export function getSiteLimitMinutes(
  domain: string,
  siteLimits?: Record<string, number>,
): number | null {
  const minutes = lookupDomainMap(domain, siteLimits)
  if (typeof minutes === 'number' && Number.isFinite(minutes) && minutes > 0) {
    return minutes
  }
  return null
}

export interface CategoryBreakdownItem {
  category: SiteCategoryMeta
  activeTimeMs: number
  openTimeMs: number
  domainCount: number
  sharePercent: number
}

export interface CategoryAnalytics {
  productivityScore: number
  productiveMs: number
  distractingMs: number
  neutralMs: number
  totalActiveMs: number
  breakdown: CategoryBreakdownItem[]
}

export function calculateCategoryAnalytics(
  domainStats: DomainStats[],
  customCategories?: Record<string, SiteCategoryId>,
): CategoryAnalytics {
  const totals = new Map<
    SiteCategoryId,
    { activeTimeMs: number; openTimeMs: number; domainCount: number }
  >()

  let totalActiveMs = 0
  let weightedActiveMs = 0
  let productiveMs = 0
  let distractingMs = 0
  let neutralMs = 0

  for (const item of domainStats) {
    const catId = getDomainCategory(item.domain, customCategories)
    const meta = CATEGORY_MAP[catId]
    const entry = totals.get(catId) || { activeTimeMs: 0, openTimeMs: 0, domainCount: 0 }
    entry.activeTimeMs += item.activeTimeMs
    entry.openTimeMs += item.openTimeMs
    entry.domainCount += 1
    totals.set(catId, entry)

    totalActiveMs += item.activeTimeMs
    weightedActiveMs += item.activeTimeMs * meta.weight

    if (catId === 'work' || catId === 'study' || catId === 'tools') {
      productiveMs += item.activeTimeMs
    } else if (catId === 'social' || catId === 'entertainment' || catId === 'shopping') {
      distractingMs += item.activeTimeMs
    } else {
      neutralMs += item.activeTimeMs
    }
  }

  const productivityScore =
    totalActiveMs > 0 ? Math.min(100, Math.round((weightedActiveMs / totalActiveMs) * 100)) : 0

  const breakdown: CategoryBreakdownItem[] = Array.from(totals.entries())
    .map(([catId, data]) => ({
      category: CATEGORY_MAP[catId],
      activeTimeMs: data.activeTimeMs,
      openTimeMs: data.openTimeMs,
      domainCount: data.domainCount,
      sharePercent:
        totalActiveMs > 0 ? Math.round((data.activeTimeMs / totalActiveMs) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.activeTimeMs - a.activeTimeMs)

  return {
    productivityScore,
    productiveMs,
    distractingMs,
    neutralMs,
    totalActiveMs,
    breakdown,
  }
}
