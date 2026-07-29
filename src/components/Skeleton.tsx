interface SkeletonProps {
  className?: string
  lines?: number
}

export function SkeletonCard({ className = '' }: SkeletonProps) {
  return (
    <div
      className={`bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-5 rounded-2xl animate-pulse ${className}`}
    >
      <div className='h-3 w-24 bg-slate-200 dark:bg-neutral-700 rounded mb-3' />
      <div className='h-6 w-20 bg-slate-200 dark:bg-neutral-700 rounded mb-2' />
      <div className='h-2.5 w-32 bg-slate-100 dark:bg-neutral-800 rounded' />
    </div>
  )
}

export function SkeletonChart({ className = '' }: SkeletonProps) {
  return (
    <div
      className={`bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl animate-pulse ${className}`}
    >
      <div className='h-4 w-40 bg-slate-200 dark:bg-neutral-700 rounded mb-6' />
      <div className='space-y-3'>
        <div className='flex items-end space-x-2 h-32'>
          <div className='flex-1 bg-slate-200 dark:bg-neutral-700 rounded-t h-20' />
          <div className='flex-1 bg-slate-200 dark:bg-neutral-700 rounded-t h-28' />
          <div className='flex-1 bg-slate-200 dark:bg-neutral-700 rounded-t h-16' />
          <div className='flex-1 bg-slate-200 dark:bg-neutral-700 rounded-t h-24' />
          <div className='flex-1 bg-slate-200 dark:bg-neutral-700 rounded-t h-12' />
        </div>
      </div>
    </div>
  )
}

export function SkeletonTable({ lines = 6, className = '' }: SkeletonProps) {
  return (
    <div
      className={`bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 p-4 rounded-2xl animate-pulse ${className}`}
    >
      <div className='h-8 bg-slate-100 dark:bg-neutral-800 rounded-t-lg border-b border-slate-200 dark:border-neutral-800' />
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className='flex items-center space-x-4 py-3 border-b border-slate-100 dark:border-neutral-900'
        >
          <div className='w-5 h-5 bg-slate-200 dark:bg-neutral-700 rounded shrink-0' />
          <div className='flex-1 h-3 bg-slate-200 dark:bg-neutral-700 rounded' />
          <div className='w-24 h-3 bg-slate-100 dark:bg-neutral-800 rounded' />
          <div className='w-16 h-3 bg-slate-100 dark:bg-neutral-800 rounded' />
        </div>
      ))}
    </div>
  )
}

export function PopupSkeleton() {
  return (
    <div className='p-4 bg-[#F0F2F8] dark:bg-black space-y-3 animate-pulse'>
      <div className='flex items-center justify-between border-b border-slate-200/80 dark:border-neutral-800/80 pb-3'>
        <div className='flex items-center space-x-2.5'>
          <div className='w-8 h-8 bg-slate-200 dark:bg-neutral-700 rounded-lg' />
          <div>
            <div className='h-4 w-24 bg-slate-200 dark:bg-neutral-700 rounded' />
            <div className='h-3 w-16 bg-slate-100 dark:bg-neutral-800 rounded mt-1' />
          </div>
        </div>
        <div className='flex space-x-2'>
          <div className='w-8 h-8 bg-slate-200 dark:bg-neutral-700 rounded-lg' />
          <div className='w-8 h-8 bg-slate-200 dark:bg-neutral-700 rounded-lg' />
        </div>
      </div>
      <div className='grid grid-cols-2 gap-2.5'>
        <div className='bg-white dark:bg-black p-3 rounded-2xl border border-slate-200 dark:border-neutral-800'>
          <div className='h-3 w-20 bg-slate-200 dark:bg-neutral-700 rounded mb-2' />
          <div className='h-5 w-16 bg-slate-200 dark:bg-neutral-700 rounded' />
        </div>
        <div className='bg-white dark:bg-black p-3 rounded-2xl border border-slate-200 dark:border-neutral-800'>
          <div className='h-3 w-20 bg-slate-200 dark:bg-neutral-700 rounded mb-2' />
          <div className='h-5 w-16 bg-slate-200 dark:bg-neutral-700 rounded' />
        </div>
      </div>
      <div className='space-y-2'>
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className='bg-white dark:bg-black p-2.5 rounded-xl border border-slate-200 dark:border-neutral-800 flex items-center space-x-2.5'
          >
            <div className='w-5 h-5 bg-slate-200 dark:bg-neutral-700 rounded shrink-0' />
            <div className='flex-1 space-y-1.5'>
              <div className='flex justify-between'>
                <div className='h-3 w-32 bg-slate-200 dark:bg-neutral-700 rounded' />
                <div className='h-3 w-12 bg-slate-100 dark:bg-neutral-800 rounded' />
              </div>
              <div className='h-1.5 bg-slate-100 dark:bg-neutral-800 rounded-full' />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
