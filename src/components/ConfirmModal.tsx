import { AlertTriangle, Info, X } from 'lucide-react'
import { useEffect } from 'react'

interface ConfirmModalProps {
  isOpen: boolean
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  type?: 'danger' | 'warning' | 'info'
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmModal({
  isOpen,
  title = '提示确认',
  message,
  confirmText = '确定',
  cancelText = '取消',
  type = 'danger',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel()
      // 危险操作弹窗禁止按 Enter 键直接确认，避免误删数据
      if (e.key === 'Enter' && type !== 'danger') onConfirm()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, type, onCancel, onConfirm])
  if (!isOpen) return null

  const isDanger = type === 'danger'
  const isWarning = type === 'warning'

  return (
    <div
      className='fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 select-none'
      role='dialog'
      aria-modal='true'
      aria-labelledby='confirm-modal-title'
    >
      <div className='bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 rounded-3xl p-6 shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-200 relative'>
        <button
          onClick={onCancel}
          className='absolute right-4 top-4 text-slate-400 dark:text-gray-500 hover:text-slate-600 dark:hover:text-slate-300 p-1 rounded-xl transition-colors'
        >
          <X className='w-4 h-4' />
        </button>

        <div className='flex items-start space-x-4'>
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isDanger
                ? 'bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800'
                : isWarning
                  ? 'bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                  : 'bg-blue-50 dark:bg-blue-950 text-[#2563EB] dark:text-blue-400 border border-blue-200 dark:border-blue-800'
            }`}
          >
            {isDanger || isWarning ? (
              <AlertTriangle className='w-5 h-5' />
            ) : (
              <Info className='w-5 h-5' />
            )}
          </div>

          <div className='flex-1 pt-0.5'>
            <h3 className='text-base font-bold text-slate-900 dark:text-white tracking-tight'>
              {title}
            </h3>
            <p className='text-xs font-medium text-[#64748B] dark:text-gray-400 mt-1.5 leading-relaxed break-all'>
              {message}
            </p>
          </div>
        </div>

        <div className='flex items-center justify-end space-x-3 mt-6 pt-4 border-t border-slate-100 dark:border-neutral-900'>
          {cancelText && (
            <button
              onClick={onCancel}
              className='px-4 py-2.5 bg-slate-100 dark:bg-neutral-900 hover:bg-slate-200 dark:hover:bg-neutral-700 text-slate-700 dark:text-gray-300 font-bold text-xs rounded-xl transition-all'
            >
              {cancelText}
            </button>
          )}

          <button
            onClick={onConfirm}
            className={`px-4 py-2.5 font-bold text-xs rounded-xl text-white shadow-md transition-all ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700 shadow-red-500/20'
                : isWarning
                  ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-500/20'
                  : 'bg-[#2563EB] hover:bg-blue-700 shadow-blue-500/20'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
