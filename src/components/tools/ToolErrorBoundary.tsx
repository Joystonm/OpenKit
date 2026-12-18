import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
  toolName: string
}

interface State {
  error: Error | null
}

/**
 * Catches a crash inside a tool so one broken tool never takes the page
 * down. The user gets a plain message and a way to retry.
 */
export class ToolErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('[OpenKit] Tool crashed:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="border-2 border-ink bg-accent-coral p-8 text-center">
          <h2 className="font-display text-xl font-bold">This tool hit an error</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm">
            {this.state.error.message || 'An unexpected error stopped the tool from running.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="btn btn-md btn-dark"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-md btn-default"
            >
              Reload the page
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
