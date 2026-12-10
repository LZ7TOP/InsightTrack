import { useEffect, useState } from 'react'

// 响应式监听 <html class="dark"> 变化，确保 ECharts 与动态组件随系统/手动切换即时重绘
export function useIsDark(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false
    return document.documentElement.classList.contains('dark')
  })

  useEffect(() => {
    const root = document.documentElement
    const update = () => {
      setIsDark(root.classList.contains('dark'))
    }
    update()

    const observer = new MutationObserver(update)
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])

  return isDark
}
