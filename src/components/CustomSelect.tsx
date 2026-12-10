import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Check, Search } from 'lucide-react'

export interface SelectOption {
  value: string
  label: string
  subLabel?: string
  badge?: string
  dotColor?: string
  icon?: React.ReactNode
}

interface CustomSelectProps {
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  searchable?: boolean
  className?: string
  triggerClassName?: string
  size?: 'sm' | 'md'
  usePortal?: boolean
  icon?: React.ReactNode
}

interface PortalCoords {
  top: number
  left: number
  width: number
  placeAbove: boolean
}

export function CustomSelect({
  options,
  value,
  onChange,
  placeholder = '请选择',
  searchable = false,
  className = '',
  triggerClassName = '',
  size = 'md',
  usePortal = true,
  icon,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [focusIndex, setFocusIndex] = useState(-1)
  const [coords, setCoords] = useState<PortalCoords | null>(null)

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const selectedOption = options.find((opt) => opt.value === value)

  const computePortalPosition = useCallback((): PortalCoords | null => {
    if (!triggerRef.current) return null
    const rect = triggerRef.current.getBoundingClientRect()
    const estimatedMenuHeight = searchable ? 300 : 250
    const spaceBelow = window.innerHeight - rect.bottom
    const placeAbove = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow
    const menuWidth = Math.max(rect.width, size === 'sm' ? 148 : 200)
    const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8)
    const left = Math.min(rect.left, maxLeft)

    return {
      top: placeAbove ? Math.max(8, rect.top - 6) : rect.bottom + 6,
      left: Math.max(8, left),
      width: menuWidth,
      placeAbove,
    }
  }, [searchable, size])

  const openDropdown = useCallback(() => {
    if (usePortal) {
      const nextCoords = computePortalPosition()
      if (!nextCoords) return
      setCoords(nextCoords)
    }
    setFocusIndex(-1)
    setIsOpen(true)
  }, [usePortal, computePortalPosition])

  const closeDropdown = useCallback(() => {
    setIsOpen(false)
    setSearchQuery('')
    setFocusIndex(-1)
    setCoords(null)
  }, [])

  useLayoutEffect(() => {
    if (!isOpen || !usePortal) return
    const nextCoords = computePortalPosition()
    if (nextCoords) {
      setCoords(nextCoords)
    }
  }, [isOpen, usePortal, computePortalPosition])

  useEffect(() => {
    if (!isOpen) return

    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node
      const insideTrigger = containerRef.current?.contains(target)
      const insideMenu = menuRef.current?.contains(target)
      if (!insideTrigger && !insideMenu) {
        closeDropdown()
      }
    }

    function handleReposition(event: Event) {
      if (!usePortal) return
      // 忽略菜单内部滚动
      if (
        menuRef.current &&
        event.target instanceof Node &&
        menuRef.current.contains(event.target)
      ) {
        return
      }
      const nextCoords = computePortalPosition()
      if (nextCoords) {
        setCoords(nextCoords)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [isOpen, usePortal, computePortalPosition, closeDropdown])

  const filteredOptions = searchable
    ? options.filter(
        (opt) =>
          opt.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          opt.value.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : options

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        openDropdown()
      }
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      closeDropdown()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setFocusIndex((prev) => Math.min(prev + 1, filteredOptions.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setFocusIndex((prev) => Math.max(prev - 1, 0))
    } else if (e.key === 'Enter' && focusIndex >= 0) {
      e.preventDefault()
      const opt = filteredOptions[focusIndex]
      if (opt) {
        onChange(opt.value)
        closeDropdown()
      }
    }
  }

  const isSmall = size === 'sm'
  const defaultTriggerStyle = isSmall
    ? 'bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg px-2.5 py-1 text-[11px]'
    : 'bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-[#2563EB]/50 text-slate-800 dark:text-slate-100 rounded-xl px-3.5 py-2 text-xs shadow-sm'

  const menuContent = (
    <div
      ref={menuRef}
      style={
        usePortal && coords
          ? {
              position: 'fixed',
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              width: `${coords.width}px`,
              maxWidth: '320px',
              transform: coords.placeAbove ? 'translateY(-100%)' : 'translateY(0)',
              zIndex: 99999,
            }
          : undefined
      }
      className={`${
        usePortal ? '' : 'absolute right-0 mt-1.5 min-w-[200px] max-w-[320px] w-full z-50'
      } bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden dropdown-fade-in`}
      onKeyDown={handleKeyDown}
    >
      {searchable && (
        <div className='p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70'>
          <div className='relative'>
            <Search className='w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2' />
            <input
              type='text'
              placeholder='搜索选项...'
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setFocusIndex(-1)
              }}
              className='w-full bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]'
              autoFocus
            />
          </div>
        </div>
      )}

      <div className='max-h-60 overflow-y-auto p-1.5 space-y-0.5' role='listbox'>
        {filteredOptions.length === 0 ? (
          <div className='text-center py-4 text-xs text-slate-400 dark:text-slate-500'>
            无匹配结果
          </div>
        ) : (
          filteredOptions.map((option, idx) => {
            const isSelected = option.value === value
            const isFocused = idx === focusIndex
            return (
              <button
                key={option.value}
                type='button'
                onClick={() => {
                  onChange(option.value)
                  closeDropdown()
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors ${
                  isSelected
                    ? 'bg-[#2563EB]/10 text-[#2563EB] dark:bg-blue-900/40 dark:text-blue-300'
                    : isFocused
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-100'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className='flex items-center space-x-2 truncate'>
                  {option.dotColor && (
                    <span
                      className='w-2 h-2 rounded-full shrink-0'
                      style={{ backgroundColor: option.dotColor }}
                    />
                  )}
                  {option.icon && <span className='shrink-0'>{option.icon}</span>}
                  <span className='truncate'>{option.label}</span>
                  {option.subLabel && (
                    <span className='text-[10px] text-slate-400 dark:text-slate-500 font-normal'>
                      ({option.subLabel})
                    </span>
                  )}
                </div>
                {isSelected && <Check className='w-3.5 h-3.5 text-[#2563EB] shrink-0 ml-2' />}
              </button>
            )
          })
        )}
      </div>
    </div>
  )

  return (
    <div
      ref={containerRef}
      className={`relative inline-block text-left ${className}`}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        type='button'
        onClick={() => (isOpen ? closeDropdown() : openDropdown())}
        aria-expanded={isOpen}
        aria-haspopup='listbox'
        className={`w-full border font-bold transition-all duration-150 flex items-center justify-between gap-1.5 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 ${
          triggerClassName || defaultTriggerStyle
        }`}
      >
        <div className='flex items-center space-x-1.5 truncate'>
          {icon && <span className='text-[#2563EB] shrink-0'>{icon}</span>}
          {selectedOption?.dotColor && (
            <span
              className='w-2 h-2 rounded-full shrink-0'
              style={{ backgroundColor: selectedOption.dotColor }}
            />
          )}
          {selectedOption?.icon && <span className='shrink-0'>{selectedOption.icon}</span>}
          <span className='truncate'>{selectedOption ? selectedOption.label : placeholder}</span>
        </div>
        <ChevronDown
          className={`${isSmall ? 'w-3 h-3' : 'w-4 h-4'} opacity-70 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen &&
        (!usePortal || coords !== null) &&
        (usePortal ? createPortal(menuContent, document.body) : menuContent)}
    </div>
  )
}
