interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  className?: string
}

export default function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center py-12 text-center ${className}`}>
      {icon || (
        <div className='w-16 h-16 rounded-2xl bg-slate-100 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 flex items-center justify-center mb-4'>
          <svg
            width='28'
            height='28'
            viewBox='0 0 24 24'
            fill='none'
            stroke='#94A3B8'
            strokeWidth='1.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          >
            <circle cx='12' cy='12' r='10' />
            <line x1='8' y1='12' x2='16' y2='12' />
          </svg>
        </div>
      )}
      <h3 className='text-sm font-bold text-slate-600 dark:text-gray-300'>{title}</h3>
      {description && (
        <p className='text-xs text-slate-400 dark:text-gray-500 mt-1 max-w-xs'>{description}</p>
      )}
      {action && (
        <button
          onClick={action.onClick}
          className='mt-4 px-4 py-2 bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-900 text-slate-700 dark:text-gray-300 font-bold text-xs rounded-xl shadow-sm transition-all'
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
