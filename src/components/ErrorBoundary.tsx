import { Component, ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error('ErrorBoundary caught:', error, info.componentStack)
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div className='flex flex-col items-center justify-center min-h-[400px] bg-white dark:bg-black border border-red-200 rounded-2xl p-8 text-center space-y-4'>
          <div className='w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 flex items-center justify-center'>
            <svg
              width='24'
              height='24'
              viewBox='0 0 24 24'
              fill='none'
              stroke='#DC2626'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
            >
              <circle cx='12' cy='12' r='10' />
              <line x1='12' y1='8' x2='12' y2='12' />
              <line x1='12' y1='16' x2='12.01' y2='16' />
            </svg>
          </div>
          <div>
            <h3 className='text-base font-bold text-slate-900 dark:text-white'>页面渲染异常</h3>
            <p className='text-xs text-slate-500 dark:text-gray-400 mt-1 max-w-md'>
              {this.state.error?.message || '未知错误'}
            </p>
          </div>
          <button
            onClick={this.handleRetry}
            className='px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition-all'
          >
            重试加载
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
