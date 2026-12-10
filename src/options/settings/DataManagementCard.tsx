import { CalendarX, Download, Trash2, Upload } from 'lucide-react'

interface DataManagementCardProps {
  onExportJson: () => void
  onExportCsv: () => void
  onTriggerImport: () => void
  onClearOldLogs: () => void
  onClearAllLogs: () => void
}

export default function DataManagementCard({
  onExportJson,
  onExportCsv,
  onTriggerImport,
  onClearOldLogs,
  onClearAllLogs,
}: DataManagementCardProps) {
  return (
    <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm space-y-4'>
      <h3 className='text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2 border-b border-slate-100 dark:border-neutral-900 pb-3'>
        <Download className='w-4 h-4 text-[#2563EB]' />
        <span>数据备份、恢复与清理管理</span>
      </h3>

      <div className='space-y-3'>
        <div className='bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 p-4 rounded-xl flex items-center justify-between gap-4'>
          <div className='min-w-0 flex-1'>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              导出全量 JSON 备份
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5 truncate'>
              将本地所有细粒度访问日志下载为 JSON 文件
            </span>
          </div>
          <button
            onClick={onExportJson}
            className='px-3.5 py-2 bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 text-slate-800 dark:text-gray-200 font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition-all shrink-0'
          >
            <Download className='w-3.5 h-3.5 text-[#2563EB]' />
            <span className='whitespace-nowrap'>导出 JSON</span>
          </button>
        </div>

        <div className='bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 p-4 rounded-xl flex items-center justify-between gap-4'>
          <div className='min-w-0 flex-1'>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              导出 CSV 表格
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5 truncate'>
              将当前筛选的访问日志导出为 Excel 可读 CSV
            </span>
          </div>
          <button
            onClick={onExportCsv}
            className='px-3.5 py-2 bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 text-slate-800 dark:text-gray-200 font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition-all shrink-0'
          >
            <Download className='w-3.5 h-3.5 text-emerald-600' />
            <span className='whitespace-nowrap'>导出 CSV</span>
          </button>
        </div>

        <div className='bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 p-4 rounded-xl flex items-center justify-between gap-4'>
          <div className='min-w-0 flex-1'>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              导入 JSON 备份历史
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5 truncate'>
              从备份文件中恢复旧的历史浏览记录（自动去重与字段校验）
            </span>
          </div>
          <button
            onClick={onTriggerImport}
            className='px-3.5 py-2 bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 text-slate-800 dark:text-gray-200 font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition-all shrink-0'
          >
            <Upload className='w-3.5 h-3.5 text-[#2563EB]' />
            <span className='whitespace-nowrap'>选择文件导入</span>
          </button>
        </div>

        <div className='bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 p-4 rounded-xl flex items-center justify-between gap-4'>
          <div className='min-w-0 flex-1'>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              定期清理旧历史数据
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5 truncate'>
              一键擦除 30 天前的旧细粒度切页日志，释放存储
            </span>
          </div>
          <button
            onClick={onClearOldLogs}
            className='px-3.5 py-2 bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 hover:bg-amber-50 dark:hover:bg-amber-950 text-amber-700 dark:text-amber-400 font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition-all shrink-0'
          >
            <CalendarX className='w-3.5 h-3.5 text-amber-600' />
            <span className='whitespace-nowrap'>清理 30 天前记录</span>
          </button>
        </div>

        <div className='bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 p-4 rounded-xl flex items-center justify-between gap-4'>
          <div className='min-w-0 flex-1'>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              清空全量数据库
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5 truncate'>
              彻底擦除所有本地存储的浏览记录，不可恢复
            </span>
          </div>
          <button
            onClick={onClearAllLogs}
            className='px-3.5 py-2 bg-red-50 dark:bg-red-950 hover:bg-red-100 dark:hover:bg-red-900 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 font-bold text-xs rounded-xl shadow-sm flex items-center space-x-1.5 transition-all shrink-0'
          >
            <Trash2 className='w-3.5 h-3.5 text-red-600' />
            <span className='whitespace-nowrap'>清空所有数据</span>
          </button>
        </div>
      </div>
    </div>
  )
}
