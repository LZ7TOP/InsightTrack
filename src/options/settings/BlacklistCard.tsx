import { useState } from 'react'
import { Plus, Shield } from 'lucide-react'
import { cleanDomain } from '../../storage/db'

interface BlacklistCardProps {
  blacklist: string[]
  onBlacklistChange: (nextBlacklist: string[]) => void
  onFlashMessage: (msg: string) => void
}

export default function BlacklistCard({
  blacklist,
  onBlacklistChange,
  onFlashMessage,
}: BlacklistCardProps) {
  const [newBlacklistItem, setNewBlacklistItem] = useState('')

  function handleAddBlacklist() {
    if (!newBlacklistItem.trim()) return
    const clean = cleanDomain(newBlacklistItem.trim())
    if (!clean) return
    if (!blacklist.includes(clean)) {
      onBlacklistChange([...blacklist, clean])
      setNewBlacklistItem('')
    }
  }

  function handleAddDevPresetBlacklist() {
    const devDomains = ['localhost', '127.0.0.1', '*.local', '*.test']
    const next = Array.from(new Set([...blacklist, ...devDomains]))
    onBlacklistChange(next)
    onFlashMessage('已导入常用开发环境黑名单预设')
  }

  function handleRemoveBlacklist(item: string) {
    const next = blacklist.filter((b) => cleanDomain(b) !== cleanDomain(item))
    onBlacklistChange(next)
  }

  return (
    <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm space-y-4'>
      <div className='flex items-center justify-between border-b border-slate-100 dark:border-neutral-900 pb-3'>
        <h3 className='text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2'>
          <Shield className='w-4 h-4 text-[#2563EB]' />
          <span>不纳入统计的网站黑名单</span>
        </h3>
        <button
          onClick={handleAddDevPresetBlacklist}
          className='text-xs font-bold text-[#2563EB] hover:underline whitespace-nowrap shrink-0'
        >
          + 导入开发环境预设 (localhost / 127.0.0.1)
        </button>
      </div>

      <p className='text-xs text-[#64748B] dark:text-gray-400 font-medium'>
        添加到黑名单中的域名将完全停止时间累加与行为追踪。支持通配符如 `*.local`
      </p>

      <div className='flex space-x-3'>
        <input
          type='text'
          placeholder='输入要排除的域名 (如: internal.company.com)...'
          value={newBlacklistItem}
          onChange={(e) => setNewBlacklistItem(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddBlacklist()}
          className='flex-1 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl px-4 py-2 text-xs font-semibold text-slate-800 dark:text-gray-200 focus:outline-none focus:border-[#2563EB]'
        />
        <button
          onClick={handleAddBlacklist}
          className='px-4 py-2 bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center space-x-1.5 shadow-md shadow-blue-500/20 transition-all'
        >
          <Plus className='w-4 h-4' />
          <span className='whitespace-nowrap'>添加黑名单</span>
        </button>
      </div>

      <div className='flex flex-wrap gap-2 pt-2'>
        {blacklist.length === 0 ? (
          <span className='text-xs text-slate-400 dark:text-gray-500 italic'>
            暂未设置任何黑名单规则
          </span>
        ) : (
          blacklist.map((item) => (
            <span
              key={item}
              className='inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 dark:bg-neutral-900 text-slate-700 dark:text-gray-300 rounded-xl text-xs font-mono font-bold border border-slate-200 dark:border-neutral-800'
            >
              <span>{item}</span>
              <button
                onClick={() => handleRemoveBlacklist(item)}
                className='text-slate-400 hover:text-red-500 transition-colors'
                title='移除此规则'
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
