import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface Props { children: ReactNode }
interface BoundaryState { failed: boolean }

/** Catches render errors so a fault in one feature shows a recovery message instead of a blank page. */
export default class ErrorBoundary extends Component<Props, BoundaryState> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Staff+ Accelerator rendering error', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <div className="error-panel panel" role="alert">
      <span className="eyebrow">UNEXPECTED ERROR</span>
      <h2>Something went wrong.</h2>
      <p>Your saved progress is untouched. Try again, or reload the page if the problem continues.</p>
      <button className="primary-btn" onClick={() => this.setState({ failed: false })}>Try again</button>
    </div>
  }
}
