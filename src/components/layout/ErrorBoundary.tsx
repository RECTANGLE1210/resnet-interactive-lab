import { Component, type ReactNode } from 'react'
import { Btn } from '../controls/Controls'
import { Empty } from './Panels'

export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: string }> {
  state: { error?: string } = {}
  static getDerivedStateFromError(error: Error) { return { error: error.message } }

  render() {
    if (!this.state.error) return this.props.children
    return <div className="space-y-2"><Empty kind="error" text={this.state.error} />
      <Btn onClick={() => this.setState({ error: undefined })}>Retry view</Btn></div>
  }
}
