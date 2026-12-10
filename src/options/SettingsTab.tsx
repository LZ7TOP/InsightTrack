import { useEffect, useRef, useState } from 'react'
import { AppSettings, PageVisitRecord } from '../storage/types'
import {
  saveSettings,
  clearAllLogs,
  clearLogsOlderThan,
  importVisitLogs,
  getAllVisitLogs,
  getLocalDateStr,
} from '../storage/db'
import ConfirmModal from '../components/ConfirmModal'
import { downloadBlobFile, escapeCsvCell } from '../lib/sanitize'
import TrackingSettingsCard from './settings/TrackingSettingsCard'
import GoalSettingsCard from './settings/GoalSettingsCard'
import SiteLimitsCard from './settings/SiteLimitsCard'
import BlacklistCard from './settings/BlacklistCard'
import DataManagementCard from './settings/DataManagementCard'

interface SettingsTabProps {
  settings: AppSettings
  logs: PageVisitRecord[]
  onSettingsChange: (settings: AppSettings) => void
  onDataChange: () => Promise<void>
  onFlashMessage: (msg: string) => void
}

export default function SettingsTab({
  settings,
  logs,
  onSettingsChange,
  onDataChange,
  onFlashMessage,
}: SettingsTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestSettingsRef = useRef<AppSettings>(settings)
  const hasPendingSaveRef = useRef(false)

  useEffect(() => {
    latestSettingsRef.current = settings
  }, [settings])

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
        saveTimerRef.current = null
      }
      if (hasPendingSaveRef.current) {
        hasPendingSaveRef.current = false
        void saveSettings(latestSettingsRef.current)
      }
    }
  }, [])

  function debouncedSave(nextSettings: AppSettings) {
    latestSettingsRef.current = nextSettings
    hasPendingSaveRef.current = true
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(async () => {
      saveTimerRef.current = null
      hasPendingSaveRef.current = false
      await saveSettings(nextSettings)
      onFlashMessage('设置已自动保存')
    }, 300)
  }

  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean
    title: string
    message: string
    type: 'danger' | 'warning' | 'info'
    confirmText?: string
    cancelText?: string
    onConfirm: () => void
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'danger',
    onConfirm: () => {},
  })

  function closeModal() {
    setModalConfig((prev) => ({ ...prev, isOpen: false }))
  }

  function updateField<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    const newSettings = { ...settings, [key]: value }
    onSettingsChange(newSettings)
    debouncedSave(newSettings)
  }

  function resetBackgroundCache() {
    chrome.runtime.sendMessage({ type: 'RESET_CACHE' }, () => {
      if (chrome.runtime.lastError) {
        console.warn('RESET_CACHE failed:', chrome.runtime.lastError.message)
      }
    })
  }

  async function handleExportData() {
    const allLogs = await getAllVisitLogs()
    downloadBlobFile(
      JSON.stringify(allLogs, null, 2),
      'application/json;charset=utf-8',
      `insighttrack_backup_${getLocalDateStr()}.json`,
    )
    onFlashMessage(`已导出全量 JSON 备份 (${allLogs.length} 条记录)`)
  }

  function handleExportCSV() {
    const headers = [
      'date',
      'hour',
      'domain',
      'url',
      'title',
      'activeTimeMs',
      'openTimeMs',
      'timestamp',
    ]
    const rows = logs.map((log) =>
      [
        escapeCsvCell(log.date),
        escapeCsvCell(log.hour),
        escapeCsvCell(log.domain),
        escapeCsvCell(log.url),
        escapeCsvCell(log.title || ''),
        escapeCsvCell(log.activeTimeMs),
        escapeCsvCell(log.openTimeMs),
        escapeCsvCell(log.timestamp),
      ].join(','),
    )
    const csv = [headers.join(','), ...rows].join('\n')
    downloadBlobFile(
      '\uFEFF' + csv,
      'text/csv;charset=utf-8',
      `insighttrack_export_${getLocalDateStr()}.csv`,
    )
    onFlashMessage(`CSV 数据已导出 (${logs.length} 条记录)`)
  }

  function handleImportFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const MAX_FILE_SIZE = 50 * 1024 * 1024
    if (file.size > MAX_FILE_SIZE) {
      setModalConfig({
        isOpen: true,
        title: '文件过大',
        message: `备份文件大小 (${(file.size / 1024 / 1024).toFixed(1)}MB) 超过限制 (50MB)，请使用较小的备份文件。`,
        type: 'warning',
        confirmText: '我知道了',
        cancelText: '',
        onConfirm: closeModal,
      })
      e.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string
        const json = JSON.parse(content)
        if (!Array.isArray(json)) {
          setModalConfig({
            isOpen: true,
            title: '格式错误',
            message: '备份文件格式不符合要求，请导入标准的 JSON 数组备份文件。',
            type: 'warning',
            confirmText: '我知道了',
            cancelText: '',
            onConfirm: closeModal,
          })
          return
        }

        if (json.length > 100000) {
          setModalConfig({
            isOpen: true,
            title: '数据过多',
            message: `备份文件包含 ${json.length} 条记录，超过单次导入上限 (100,000 条)。请分批导入。`,
            type: 'warning',
            confirmText: '我知道了',
            cancelText: '',
            onConfirm: closeModal,
          })
          return
        }

        if (json.length === 0) {
          setModalConfig({
            isOpen: true,
            title: '空文件',
            message: '备份文件中没有包含任何有效记录。',
            type: 'info',
            confirmText: '我知道了',
            cancelText: '',
            onConfirm: closeModal,
          })
          return
        }

        const firstRecord = json[0]
        if (
          !firstRecord ||
          typeof firstRecord !== 'object' ||
          !firstRecord.domain ||
          !firstRecord.date
        ) {
          setModalConfig({
            isOpen: true,
            title: '数据格式不匹配',
            message:
              '备份文件的记录结构不匹配 InsightTrack 格式要求。每条记录需包含 domain 和 date 字段。',
            type: 'warning',
            confirmText: '我知道了',
            cancelText: '',
            onConfirm: closeModal,
          })
          return
        }

        const { imported, skipped, duplicates } = await importVisitLogs(json)
        if (imported === 0 && skipped > 0 && duplicates === 0) {
          setModalConfig({
            isOpen: true,
            title: '导入未成功',
            message: `共有 ${skipped} 条记录未通过结构校验（需包含合法 domain、url、date、hour 与非负时长），请检查备份文件。`,
            type: 'warning',
            confirmText: '我知道了',
            cancelText: '',
            onConfirm: closeModal,
          })
          return
        }
        resetBackgroundCache()
        const detailParts = [`新增 ${imported} 条`]
        if (duplicates > 0) detailParts.push(`跳过重复 ${duplicates} 条`)
        if (skipped > 0) detailParts.push(`忽略非法 ${skipped} 条`)
        onFlashMessage(`备份导入完成：${detailParts.join('，')}`)
        await onDataChange()
      } catch {
        setModalConfig({
          isOpen: true,
          title: '解析失败',
          message: '解析备份 JSON 文件失败，请检查文件编码与格式。',
          type: 'danger',
          confirmText: '我知道了',
          cancelText: '',
          onConfirm: closeModal,
        })
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  function handleClearOldLogs() {
    setModalConfig({
      isOpen: true,
      title: '清理旧历史记录',
      message: '确定清理 30 天前的旧历史记录吗？清理后旧记录将不可恢复。',
      type: 'warning',
      confirmText: '确定清理',
      cancelText: '取消',
      onConfirm: async () => {
        closeModal()
        const removed = await clearLogsOlderThan(30)
        resetBackgroundCache()
        onFlashMessage(`成功清理 ${removed} 条旧浏览记录`)
        await onDataChange()
      },
    })
  }

  function handleClearLogs() {
    setModalConfig({
      isOpen: true,
      title: '清空所有历史数据',
      message: '确认要清空所有历史浏览记录吗？此操作无法撤销。',
      type: 'danger',
      confirmText: '确认清空',
      cancelText: '取消',
      onConfirm: async () => {
        closeModal()
        await clearAllLogs()
        resetBackgroundCache()
        await onDataChange()
        onFlashMessage('已成功清空所有历史数据')
      },
    })
  }

  return (
    <div className='space-y-6 w-full'>
      <ConfirmModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        confirmText={modalConfig.confirmText}
        cancelText={modalConfig.cancelText}
        onConfirm={modalConfig.onConfirm}
        onCancel={closeModal}
      />

      <input
        type='file'
        ref={fileInputRef}
        onChange={handleImportFileChange}
        accept='.json'
        className='hidden'
      />

      <TrackingSettingsCard settings={settings} onUpdateField={updateField} />
      <GoalSettingsCard settings={settings} onUpdateField={updateField} />
      <SiteLimitsCard
        siteLimits={settings.siteLimits || {}}
        enableSiteLimitOverlay={settings.enableSiteLimitOverlay ?? true}
        onToggleOverlay={(val) => updateField('enableSiteLimitOverlay', val)}
        onSiteLimitsChange={(next) => updateField('siteLimits', next)}
        onFlashMessage={onFlashMessage}
      />
      <BlacklistCard
        blacklist={settings.blacklist}
        onBlacklistChange={(next) => updateField('blacklist', next)}
        onFlashMessage={onFlashMessage}
      />
      <DataManagementCard
        onExportJson={handleExportData}
        onExportCsv={handleExportCSV}
        onTriggerImport={() => fileInputRef.current?.click()}
        onClearOldLogs={handleClearOldLogs}
        onClearAllLogs={handleClearLogs}
      />
    </div>
  )
}
