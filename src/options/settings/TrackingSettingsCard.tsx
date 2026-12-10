import { Sliders, ToggleLeft, ToggleRight, Sun, Moon, Monitor } from 'lucide-react'
import { AppSettings } from '../../storage/types'
import { CustomSelect, SelectOption } from '../../components/CustomSelect'
import { applyTheme, watchSystemTheme } from '../../lib/theme'

const idleOptions: SelectOption[] = [
  { value: '30', label: '30 秒无操作判断空闲' },
  { value: '60', label: '1 分钟无操作判断空闲' },
  { value: '180', label: '3 分钟无操作判断空闲' },
  { value: '300', label: '5 分钟无操作判断空闲' },
  { value: '600', label: '10 分钟无操作判断空闲' },
]

const refreshIntervalOptions: SelectOption[] = [
  { value: '1', label: '实时（每秒）', subLabel: '推荐' },
  { value: '3', label: '每 3 秒自动刷新' },
  { value: '5', label: '每 5 秒自动刷新' },
  { value: '10', label: '每 10 秒自动刷新' },
  { value: '30', label: '每 30 秒自动刷新' },
]

const darkModeOptions: SelectOption[] = [
  { value: 'light', label: '亮色模式' },
  { value: 'dark', label: '暗色模式' },
  { value: 'system', label: '跟随系统' },
]

interface TrackingSettingsCardProps {
  settings: AppSettings
  onUpdateField: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void
}

export default function TrackingSettingsCard({
  settings,
  onUpdateField,
}: TrackingSettingsCardProps) {
  return (
    <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm space-y-5'>
      <h3 className='text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2 border-b border-slate-100 dark:border-neutral-900 pb-3'>
        <Sliders className='w-4 h-4 text-[#2563EB]' />
        <span>追踪算法与行为策略</span>
      </h3>

      <div className='space-y-4'>
        <div className='flex items-center justify-between'>
          <div>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              启用无操作判断空闲检测
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
              默认关闭（在前台聚焦窗口即算活跃）；开启后无键盘鼠标操作超过设定阈值将自动暂停统计
            </span>
          </div>
          <button
            onClick={() => onUpdateField('enableIdleDetection', !settings.enableIdleDetection)}
            className='hover:opacity-80 transition-opacity'
          >
            {settings.enableIdleDetection ? (
              <ToggleRight className='w-8 h-8 text-[#2563EB]' />
            ) : (
              <ToggleLeft className='w-8 h-8 text-slate-300 dark:text-gray-400' />
            )}
          </button>
        </div>

        {settings.enableIdleDetection && (
          <div className='flex items-center justify-between border-t border-slate-100 dark:border-neutral-900 pt-3'>
            <div>
              <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
                无操作判断空闲的超时阈值
              </span>
              <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
                在此时间内若检测不到鼠标或键盘交互，系统将自动暂停活跃时间的累加
              </span>
            </div>
            <CustomSelect
              options={idleOptions}
              value={String(settings.idleThresholdSeconds)}
              onChange={(val) => onUpdateField('idleThresholdSeconds', Number(val))}
              className='w-56'
            />
          </div>
        )}

        <div className='flex items-center justify-between border-t border-slate-100 dark:border-neutral-900 pt-3'>
          <div>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              在浏览器图标上实时显示角标时间
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
              在工具栏扩展图标角标上实时展示当前网页今日活跃使用时长（如: 15s / 42m / 2h）
            </span>
          </div>
          <button
            onClick={() => onUpdateField('showBadge', !settings.showBadge)}
            className='hover:opacity-80 transition-opacity'
          >
            {settings.showBadge ? (
              <ToggleRight className='w-8 h-8 text-[#2563EB]' />
            ) : (
              <ToggleLeft className='w-8 h-8 text-slate-300 dark:text-gray-400' />
            )}
          </button>
        </div>

        <div className='flex items-center justify-between border-t border-slate-100 dark:border-neutral-900 pt-3'>
          <div>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              自动归并二级与多级子域名
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
              如将 blog.github.com 自动无缝归并到 github.com 主域名下统一统计
            </span>
          </div>
          <button
            onClick={() => onUpdateField('mergeSubdomains', !settings.mergeSubdomains)}
            className='text-[#2563EB] hover:opacity-80 transition-opacity'
          >
            {settings.mergeSubdomains ? (
              <ToggleRight className='w-8 h-8 text-[#2563EB]' />
            ) : (
              <ToggleLeft className='w-8 h-8 text-slate-300 dark:text-gray-400' />
            )}
          </button>
        </div>

        <div className='flex items-center justify-between border-t border-slate-100 dark:border-neutral-900 pt-3'>
          <div>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              开启界面数据自动刷新
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
              后台自动定时把未落盘的内存时间落盘并无缝刷新视图中的统计数据
            </span>
          </div>
          <button
            onClick={() => onUpdateField('autoRefresh', !settings.autoRefresh)}
            className='hover:opacity-80 transition-opacity'
          >
            {settings.autoRefresh ? (
              <ToggleRight className='w-8 h-8 text-[#2563EB]' />
            ) : (
              <ToggleLeft className='w-8 h-8 text-slate-300 dark:text-gray-400' />
            )}
          </button>
        </div>

        {settings.autoRefresh && (
          <div className='flex items-center justify-between border-t border-slate-100 dark:border-neutral-900 pt-3'>
            <div>
              <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
                自动刷新间隔频率
              </span>
              <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
                设置仪表盘与弹窗视图定时轮询刷新的时间间隔
              </span>
            </div>
            <CustomSelect
              options={refreshIntervalOptions}
              value={String(settings.autoRefreshIntervalSeconds || 5)}
              onChange={(val) => onUpdateField('autoRefreshIntervalSeconds', Number(val))}
              className='w-44'
            />
          </div>
        )}
      </div>

      {/* 暗色模式 */}
      <div className='flex items-center justify-between border-t border-slate-100 dark:border-neutral-900 pt-3'>
        <div>
          <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
            暗色模式
          </span>
          <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
            选择亮色、暗色或跟随系统主题自动切换
          </span>
        </div>
        <CustomSelect
          options={darkModeOptions}
          value={settings.darkMode}
          onChange={(val) => {
            const mode = val as 'light' | 'dark' | 'system'
            onUpdateField('darkMode', mode)
            applyTheme(mode)
            watchSystemTheme(mode)
          }}
          className='w-36'
          icon={
            settings.darkMode === 'dark' ? (
              <Moon className='w-3.5 h-3.5' />
            ) : settings.darkMode === 'system' ? (
              <Monitor className='w-3.5 h-3.5' />
            ) : (
              <Sun className='w-3.5 h-3.5' />
            )
          }
        />
      </div>
    </div>
  )
}
