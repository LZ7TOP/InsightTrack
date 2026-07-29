export function initTheme() {
  chrome.storage.local.get(['settings'], (result) => {
    if (chrome.runtime.lastError) return
    const darkMode = result.settings?.darkMode || false
    document.documentElement.classList.toggle('dark', darkMode)
  })
}

export function applyTheme(darkMode: boolean) {
  document.documentElement.classList.toggle('dark', darkMode)
}
