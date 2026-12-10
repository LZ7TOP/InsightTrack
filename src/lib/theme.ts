export type ThemeMode = 'light' | 'dark' | 'system'

export function getSystemDarkMode(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function initTheme() {
  chrome.storage.local.get(['settings'], (result) => {
    if (chrome.runtime.lastError) return
    const darkMode: ThemeMode = result.settings?.darkMode || 'system'
    applyDarkClass(darkMode)
  })
}

export function applyTheme(darkMode: ThemeMode) {
  applyDarkClass(darkMode)
}

function applyDarkClass(darkMode: ThemeMode) {
  const isDark = darkMode === 'system' ? getSystemDarkMode() : darkMode === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
}

// 监听系统主题变化（仅在 system 模式下生效）
let systemMediaQuery: MediaQueryList | null = null

export function watchSystemTheme(darkMode: ThemeMode) {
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

// 跨扩展页面（Popup <-> Options）实时同步暗色模式设置
export function subscribeThemeChanges(): () => void {
  const listener = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
    if (areaName !== 'local' || !changes.settings) return
    const nextMode: ThemeMode = changes.settings.newValue?.darkMode || 'system'
    applyTheme(nextMode)
    watchSystemTheme(nextMode)
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}
