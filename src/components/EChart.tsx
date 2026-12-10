import { CSSProperties, useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsCoreOption } from 'echarts/core'

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CanvasRenderer,
])

export interface EChartClickParams {
  name?: string
  dataIndex?: number
  seriesName?: string
}

interface EChartProps {
  option: EChartsCoreOption
  style?: CSSProperties
  className?: string
  ariaLabel?: string
  onChartClick?: (params: EChartClickParams) => void
}

// 按需引入的轻量 ECharts 封装组件，支持自适应尺寸、点击下钻与无闪烁更新
export default function EChart({ option, style, className, ariaLabel, onChartClick }: EChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<echarts.ECharts | null>(null)
  const onChartClickRef = useRef(onChartClick)

  useEffect(() => {
    onChartClickRef.current = onChartClick
  }, [onChartClick])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const chart = echarts.init(el)
    instanceRef.current = chart

    const handleClick = (params: unknown) => {
      if (!onChartClickRef.current) return
      const p = params as EChartClickParams
      onChartClickRef.current({
        name: p?.name,
        dataIndex: p?.dataIndex,
        seriesName: p?.seriesName,
      })
    }

    chart.on('click', handleClick)

    const resizeObserver = new ResizeObserver(() => {
      chart.resize()
    })
    resizeObserver.observe(el)

    return () => {
      chart.off('click', handleClick)
      resizeObserver.disconnect()
      chart.dispose()
      instanceRef.current = null
    }
  }, [])

  useEffect(() => {
    if (instanceRef.current) {
      instanceRef.current.setOption(option, { notMerge: true })
    }
  }, [option])

  return (
    <div ref={containerRef} style={style} className={className} role='img' aria-label={ariaLabel} />
  )
}
