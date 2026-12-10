// Content script: 检测页面用户交互事件，并在单站达到每日限额时渲染隔离样式的温和提醒浮层

let lastReportTime = 0
const REPORT_INTERVAL_MS = 3000 // 每 3 秒最多向后台上报一次活跃状态
const OVERLAY_HOST_ID = 'insighttrack-limit-overlay-host'

function notifyActivity() {
  const now = Date.now()
  if (now - lastReportTime >= REPORT_INTERVAL_MS) {
    lastReportTime = now
    try {
      chrome.runtime.sendMessage({ type: 'USER_ACTIVITY' }).catch(() => {
        // 捕获与 Service Worker 通信断开的异常，无须报错
      })
    } catch {
      // 忽略未就绪阶段的错误
    }
  }
}

const events = ['mousemove', 'keydown', 'scroll', 'click', 'touchstart']
events.forEach((eventName) => {
  window.addEventListener(eventName, notifyActivity, { passive: true })
})

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    notifyActivity()
  }
})

function formatShortMs(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h > 0) return `${h}小时 ${m}分`
  if (m > 0) return `${m}分 ${s}秒`
  return `${s}秒`
}

function removeLimitOverlay() {
  const existing = document.getElementById(OVERLAY_HOST_ID)
  if (existing) existing.remove()
}

function renderLimitOverlay(domain: string, usedMs: number, limitMs: number) {
  if (!document.body || document.getElementById(OVERLAY_HOST_ID)) return

  const host = document.createElement('div')
  host.id = OVERLAY_HOST_ID
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;'
  const shadow = host.attachShadow({ mode: 'open' })

  const percent = Math.min(100, Math.round((usedMs / Math.max(1, limitMs)) * 100))

  const style = document.createElement('style')
  style.textContent = `
    :host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; }
    .backdrop {
      position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
      padding: 20px; background: rgba(15, 23, 42, 0.55); backdrop-filter: blur(8px);
      animation: fadeIn 180ms ease-out;
    }
    .card {
      width: 100%; max-width: 400px; border-radius: 22px; padding: 24px;
      background: #ffffff; color: #0f172a; border: 1px solid #e2e8f0;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.25);
    }
    @media (prefers-color-scheme: dark) {
      .card { background: #111827; color: #f8fafc; border-color: #1f2937; }
      .sub { color: #94a3b8 !important; }
      .track { background: #1f2937 !important; }
      .btn-secondary { background: #1e293b !important; color: #e2e8f0 !important; border-color: #334155 !important; }
      .btn-secondary:hover { background: #334155 !important; }
    }
    .badge {
      display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700;
      padding: 4px 10px; border-radius: 9999px; background: rgba(225, 29, 72, 0.1); color: #e11d48;
      margin-bottom: 12px;
    }
    h2 { margin: 0 0 6px; font-size: 18px; font-weight: 800; line-height: 1.3; }
    .sub { margin: 0 0 16px; font-size: 13px; color: #64748b; line-height: 1.5; }
    .meter { margin-bottom: 18px; }
    .meter-row { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; margin-bottom: 6px; }
    .track { width: 100%; height: 8px; border-radius: 9999px; background: #f1f5f9; overflow: hidden; }
    .fill { height: 100%; border-radius: 9999px; background: linear-gradient(90deg, #f97316, #e11d48); width: ${percent}%; }
    .actions { display: flex; flex-direction: column; gap: 8px; }
    button {
      cursor: pointer; border-radius: 12px; padding: 10px 14px; font-size: 13px; font-weight: 700;
      transition: opacity 150ms, background 150ms; border: 1px solid transparent;
    }
    .btn-primary { background: #2563eb; color: #ffffff; }
    .btn-primary:hover { opacity: 0.92; }
    .btn-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .btn-secondary { background: #f8fafc; color: #334155; border-color: #e2e8f0; }
    .btn-secondary:hover { background: #f1f5f9; }
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  `

  const backdrop = document.createElement('div')
  backdrop.className = 'backdrop'

  const card = document.createElement('div')
  card.className = 'card'

  const badge = document.createElement('div')
  badge.className = 'badge'
  badge.textContent = 'InsightTrack · 每日专注守护'

  const title = document.createElement('h2')
  title.textContent = `已达到 ${domain} 今日限时`

  const sub = document.createElement('p')
  sub.className = 'sub'
  sub.textContent = '您设定的单站每日活跃时长预算已用完，建议适度休息或回到手头核心任务。'

  const meter = document.createElement('div')
  meter.className = 'meter'
  const meterRow = document.createElement('div')
  meterRow.className = 'meter-row'
  const leftText = document.createElement('span')
  leftText.textContent = `今日活跃: ${formatShortMs(usedMs)}`
  const rightText = document.createElement('span')
  rightText.textContent = `限额: ${formatShortMs(limitMs)}`
  meterRow.append(leftText, rightText)

  const track = document.createElement('div')
  track.className = 'track'
  const fill = document.createElement('div')
  fill.className = 'fill'
  track.appendChild(fill)
  meter.append(meterRow, track)

  const actions = document.createElement('div')
  actions.className = 'actions'

  const closeBtn = document.createElement('button')
  closeBtn.className = 'btn-primary'
  closeBtn.textContent = '离开并关闭当前标签页'
  closeBtn.addEventListener('click', () => {
    removeLimitOverlay()
    chrome.runtime.sendMessage({ type: 'CLOSE_CURRENT_TAB' }).catch(() => {})
  })

  const btnRow = document.createElement('div')
  btnRow.className = 'btn-row'

  const snoozeBtn = document.createElement('button')
  snoozeBtn.className = 'btn-secondary'
  snoozeBtn.textContent = '延长 5 分钟'
  snoozeBtn.addEventListener('click', () => {
    removeLimitOverlay()
    chrome.runtime.sendMessage({ type: 'SNOOZE_SITE_LIMIT', domain, minutes: 5 }).catch(() => {})
  })

  const ignoreBtn = document.createElement('button')
  ignoreBtn.className = 'btn-secondary'
  ignoreBtn.textContent = '今日暂停提醒'
  ignoreBtn.addEventListener('click', () => {
    removeLimitOverlay()
    chrome.runtime.sendMessage({ type: 'IGNORE_SITE_LIMIT_TODAY', domain }).catch(() => {})
  })

  btnRow.append(snoozeBtn, ignoreBtn)
  actions.append(closeBtn, btnRow)
  card.append(badge, title, sub, meter, actions)
  backdrop.appendChild(card)
  shadow.append(style, backdrop)
  document.body.appendChild(host)
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'SHOW_SITE_LIMIT_OVERLAY' && message.domain) {
    renderLimitOverlay(
      String(message.domain),
      Number(message.usedMs) || 0,
      Number(message.limitMs) || 60000,
    )
  }
  return false
})
