import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { ErrorState } from '@/components/ui/Callout'

interface State {
  failed: boolean
}

/** Last-resort fallback so a render error never leaves a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Render error', error.message, info.componentStack)
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="mx-auto max-w-lg p-6">
          <ErrorState
            message="This page hit an unexpected problem. Reload to try again."
            onRetry={() => window.location.reload()}
          />
        </div>
      )
    }
    return this.props.children
  }
}
