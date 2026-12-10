import { useState, useRef, useEffect } from 'react'
import { Calendar, Check } from 'lucide-react'
import { getLocalDateStr } from '../storage/db'

export type DateRangeType = 'today' | '7days' | '30days' | 'custom'

interface DateRangePickerProps {
  dateRange: DateRangeType
  startDate: string
  endDate: string
  onChange: (range: DateRangeType, start: string, end: string) => void
}

export default function DateRangePicker({
  dateRange,
  startDate,
  endDate,
  onChange,
}: DateRangePickerProps) {
  const [isCustomOpen, setIsCustomOpen] = useState(false)
  const [tempStart, setTempStart] = useState(startDate)
  const [tempEnd, setTempEnd] = useState(endDate)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isCustomOpen) return
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsCustomOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isCustomOpen])

  useEffect(() => {
    setTempStart(startDate)
    setTempEnd(endDate)
  }, [startDate, endDate])

  function handleSelectPreset(range: 'today' | '7days' | '30days') {
    const today = new Date()
    let s = getLocalDateStr(today)
    const e = getLocalDateStr(today)

    if (range === '7days') {
      const start = new Date()
      start.setDate(today.getDate() - 6)
      s = getLocalDateStr(start)
    } else if (range === '30days') {
      const start = new Date()
      start.setDate(today.getDate() - 29)
      s = getLocalDateStr(start)
    }

    setTempStart(s)
    setTempEnd(e)
    setIsCustomOpen(false)
    onChange(range, s, e)
  }

  function handleApplyCustom() {
    let s = tempStart || getLocalDateStr(new Date())
    let e = tempEnd || getLocalDateStr(new Date())
    if (s > e) {
      const tmp = s
      s = e
      e = tmp
    }
    onChange('custom', s, e)
    setIsCustomOpen(false)
  }

  function getCustomLabel() {
    if (dateRange !== 'custom') return '自定义'
    if (startDate === endDate) return startDate.slice(5)
    return `${startDate.slice(5)} ~ ${endDate.slice(5)}`
  }

  const presets: { key: 'today' | '7days' | '30days'; label: string }[] = [
    { key: 'today', label: '今日' },
    { key: '7days', label: '近7天' },
    { key: '30days', label: '近30天' },
  ]

  return (
    <div className='relative inline-flex items-center select-none' ref={dropdownRef}>
      {/* 一步直达分段日期切换条 */}
      <div className='inline-flex items-center p-1 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-sm gap-0.5'>
        {presets.map((p) => {
          const active = dateRange === p.key
          return (
            <button
              key={p.key}
              type='button'
              onClick={() => handleSelectPreset(p.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-500/20'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {p.label}
            </button>
          )
        })}

        <button
          type='button'
          onClick={() => setIsCustomOpen((prev) => !prev)}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
            dateRange === 'custom' || isCustomOpen
              ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-500/20'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Calendar className='w-3.5 h-3.5' />
          <span>{getCustomLabel()}</span>
        </button>
      </div>

      {/* 自定义日期区间弹出面板 */}
      {isCustomOpen && (
        <div className='absolute right-0 top-full mt-2 z-50 w-72 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-4 animate-in fade-in zoom-in-95 duration-150 space-y-3'>
          <span className='text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block'>
            自定义日期区间
          </span>

          <div className='space-y-2.5'>
            <div>
              <label className='text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1'>
                开始日期
              </label>
              <input
                type='date'
                value={tempStart}
                onChange={(e) => setTempStart(e.target.value)}
                className='w-full bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB] cursor-pointer'
              />
            </div>

            <div>
              <label className='text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1'>
                结束日期
              </label>
              <input
                type='date'
                value={tempEnd}
                onChange={(e) => setTempEnd(e.target.value)}
                className='w-full bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB] cursor-pointer'
              />
            </div>
          </div>

          <button
            type='button'
            onClick={handleApplyCustom}
            className='w-full py-2 bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center space-x-1'
          >
            <Check className='w-3.5 h-3.5' />
            <span>确认区间筛选</span>
          </button>
        </div>
      )}
    </div>
  )
}
