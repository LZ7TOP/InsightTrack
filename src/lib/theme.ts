export function getSystemDarkMode(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function initTheme() {
  chrome.storage.local.get(['settings'], (result) => {
    if (chrome.runtime.lastError) return
    const darkMode = result.settings?.darkMode || 'system'
    applyDarkClass(darkMode)
  })
}

export function applyTheme(darkMode: 'light' | 'dark' | 'system') {
  applyDarkClass(darkMode)
}

function applyDarkClass(darkMode: 'light' | 'dark' | 'system') {
  const isDark = darkMode === 'system' ? getSystemDarkMode() : darkMode === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
}

// 监听系统主题变化（仅在 system 模式下生效）
let systemMediaQuery: MediaQueryList | null = null

export function watchSystemTheme(darkMode: 'light' | 'dark' | 'system') {
  if (systemMediaQuery) {
    systemMediaQuery.removeEventListener('change', handleSystemChange)
    systemMediaQuery = null
  }
  if (darkMode === 'system') {
    systemMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    systemMediaQuery.addEventListener('change', handleSystemChange)
  }
}

function handleSystemChange(e: MediaQueryListEvent) {
  document.documentElement.classList.toggle('dark', e.matches)
}
