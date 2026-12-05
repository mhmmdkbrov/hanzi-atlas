import { Component, type ReactNode } from 'react'

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="rounded-xs border border-cinnabar/40 bg-cinnabar/5 p-6">
        <p className="font-serif text-lg text-ink">This page could not be shown.</p>
        <p className="mt-2 text-sm text-ink-2">{this.state.error.message}</p>
        <p className="mt-2 text-sm text-ink-3">Your learning data is safe. Try reloading; if you are offline, open the page once while online so it can be cached.</p>
        <button type="button" className="mt-4 text-sm text-accent underline" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    )
  }
}
