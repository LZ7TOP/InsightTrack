import { useState } from 'react'
import { Plus, Timer, ToggleLeft, ToggleRight } from 'lucide-react'
import { cleanDomain } from '../../storage/db'
import { CustomSelect, SelectOption } from '../../components/CustomSelect'

const limitMinuteOptions: SelectOption[] = [
  { value: '15', label: '15 分钟/天' },
  { value: '20', label: '20 分钟/天' },
  { value: '30', label: '30 分钟/天' },
  { value: '45', label: '45 分钟/天' },
  { value: '60', label: '60 分钟/天' },
  { value: '120', label: '120 分钟/天' },
]

interface SiteLimitsCardProps {
  siteLimits: Record<string, number>
  enableSiteLimitOverlay: boolean
  onToggleOverlay: (enabled: boolean) => void
  onSiteLimitsChange: (nextLimits: Record<string, number>) => void
  onFlashMessage: (msg: string) => void
}

export default function SiteLimitsCard({
  siteLimits,
  enableSiteLimitOverlay,
  onToggleOverlay,
  onSiteLimitsChange,
  onFlashMessage,
}: SiteLimitsCardProps) {
  const [domainInput, setDomainInput] = useState('')
  const [minutesInput, setMinutesInput] = useState('30')

  function handleAddLimit() {
    const cleaned = cleanDomain(domainInput)
    if (!cleaned) return
    const mins = Math.max(1, Number(minutesInput) || 30)
    onSiteLimitsChange({
      ...siteLimits,
      [cleaned]: mins,
    })
    setDomainInput('')
    onFlashMessage(`已设定 ${cleaned} 每日限额 ${mins} 分钟`)
  }

  function handleAddPresetLimits() {
    const presets: Record<string, number> = {
      'bilibili.com': 30,
      'douyin.com': 20,
      'weibo.com': 20,
      'youtube.com': 45,
    }
    onSiteLimitsChange({ ...presets, ...siteLimits })
    onFlashMessage('已导入常用娱乐站点限额预设')
  }

  function handleRemoveLimit(domain: string) {
    const next = { ...siteLimits }
    delete next[domain]
    onSiteLimitsChange(next)
  }

  const limitEntries = Object.entries(siteLimits).sort((a, b) => a[0].localeCompare(b[0]))

  return (
    <div className='bento-card p-6 space-y-4'>
      <div className='flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3'>
        <h3 className='text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2'>
          <Timer className='w-4 h-4 text-rose-500' />
          <span>单站每日限时守护</span>
        </h3>
        <button
          type='button'
          onClick={handleAddPresetLimits}
          className='text-xs font-bold text-[#2563EB] hover:underline whitespace-nowrap shrink-0'
        >
          + 导入娱乐站点预设 (B站/抖音/微博/YouTube)
        </button>
      </div>

      <div className='flex items-center justify-between'>
        <div>
          <span className='text-xs font-bold text-slate-800 dark:text-slate-200 block'>
            超限时在网页内展示温和提醒浮层
          </span>
          <span className='text-[11px] text-[#64748B] dark:text-slate-400 block mt-0.5'>
            达到 80% 先发送桌面预警，达到 100% 时弹出毛玻璃卡片（支持离开/延长5分钟/今日暂停）
          </span>
        </div>
        <button
          type='button'
          onClick={() => onToggleOverlay(!enableSiteLimitOverlay)}
          className='hover:opacity-80 transition-opacity'
        >
          {enableSiteLimitOverlay ? (
            <ToggleRight className='w-8 h-8 text-[#2563EB]' />
          ) : (
            <ToggleLeft className='w-8 h-8 text-slate-300 dark:text-slate-500' />
          )}
        </button>
      </div>

      <div className='flex flex-col sm:flex-row gap-3 pt-1'>
        <input
          type='text'
          placeholder='输入要限时的域名 (如: bilibili.com)...'
          value={domainInput}
          onChange={(e) => setDomainInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddLimit()}
          className='flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]'
        />
        <CustomSelect
          options={limitMinuteOptions}
          value={minutesInput}
          onChange={setMinutesInput}
          className='w-36'
        />
        <button
          type='button'
          onClick={handleAddLimit}
          className='px-4 py-2 bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5 shadow-md shadow-blue-500/20 transition-all shrink-0'
        >
          <Plus className='w-4 h-4' />
          <span>添加限额</span>
        </button>
      </div>

      <div className='flex flex-wrap gap-2 pt-1'>
        {limitEntries.length === 0 ? (
          <span className='text-xs text-slate-400 dark:text-slate-500 italic'>
            暂未设置任何单站每日时长限额
          </span>
        ) : (
          limitEntries.map(([domain, mins]) => (
            <span
              key={domain}
              className='inline-flex items-center space-x-2 px-3 py-1.5 bg-rose-50/70 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-mono font-bold border border-rose-200/80 dark:border-rose-800/80'
            >
              <span>{domain}</span>
              <span className='px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900 text-[10px]'>
                {mins}m/天
              </span>
              <button
                type='button'
                onClick={() => handleRemoveLimit(domain)}
                className='text-rose-400 hover:text-rose-600 transition-colors'
                title='移除限额'
              >
                ×
              </button>
            </span>
          ))
        )}
      </div>
    </div>
  )
}
