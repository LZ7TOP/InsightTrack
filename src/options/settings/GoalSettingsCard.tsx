import { Bell, ToggleLeft, ToggleRight } from 'lucide-react'
import { AppSettings } from '../../storage/types'
import { CustomSelect, SelectOption } from '../../components/CustomSelect'

const goalOptions: SelectOption[] = [
  { value: '2', label: '每日 2 小时' },
  { value: '4', label: '每日 4 小时' },
  { value: '6', label: '每日 6 小时' },
  { value: '8', label: '每日 8 小时' },
]

interface GoalSettingsCardProps {
  settings: AppSettings
  onUpdateField: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void
}

export default function GoalSettingsCard({ settings, onUpdateField }: GoalSettingsCardProps) {
  return (
    <div className='bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-6 rounded-2xl shadow-sm space-y-5'>
      <h3 className='text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2 border-b border-slate-100 dark:border-neutral-900 pb-3'>
        <Bell className='w-4 h-4 text-[#BC4800]' />
        <span>注意力目标与健康提醒</span>
      </h3>

      <div className='space-y-4'>
        <div className='flex items-center justify-between'>
          <div>
            <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
              启用注意力目标与健康提醒
            </span>
            <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
              默认关闭；开启后可配置单日活跃时长预算目标与超出提醒
            </span>
          </div>
          <button
            onClick={() => onUpdateField('enableDailyGoal', !settings.enableDailyGoal)}
            className='hover:opacity-80 transition-opacity'
          >
            {settings.enableDailyGoal ? (
              <ToggleRight className='w-8 h-8 text-[#2563EB]' />
            ) : (
              <ToggleLeft className='w-8 h-8 text-slate-300 dark:text-gray-400' />
            )}
          </button>
        </div>

        {settings.enableDailyGoal && (
          <>
            <div className='flex items-center justify-between border-t border-slate-100 dark:border-neutral-900 pt-3'>
              <div>
                <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
                  每日活跃时间目标上限
                </span>
                <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
                  设置单日使用浏览器的健康活跃时长预算目标
                </span>
              </div>
              <CustomSelect
                options={goalOptions}
                value={String(settings.dailyGoalHours)}
                onChange={(val) => onUpdateField('dailyGoalHours', Number(val))}
                className='w-44'
              />
            </div>

            <div className='flex items-center justify-between border-t border-slate-100 dark:border-neutral-900 pt-3'>
              <div>
                <span className='text-xs font-bold text-slate-800 dark:text-gray-200 block'>
                  超出目标时发送桌面通知提醒
                </span>
                <span className='text-[11px] text-[#64748B] dark:text-gray-400 block mt-0.5'>
                  当今日活跃总时长突破所设定的目标上限时弹出通知提示
                </span>
              </div>
              <button
                onClick={() => onUpdateField('notifyOnGoalReached', !settings.notifyOnGoalReached)}
                className='text-[#2563EB] hover:opacity-80 transition-opacity'
              >
                {settings.notifyOnGoalReached ? (
                  <ToggleRight className='w-8 h-8 text-[#2563EB]' />
                ) : (
                  <ToggleLeft className='w-8 h-8 text-slate-300 dark:text-gray-400' />
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
