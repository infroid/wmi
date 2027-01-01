/** If a part of the studio fails to draw, the person gets a way back and their saree is not lost. */
import { Component, type ReactNode } from 'react'
import { blankDesign } from '../core/parse'
import { loadCurrent, saveCurrent, setAside } from './storage'

export class Recovery extends Component<{ children: ReactNode }, { failed: boolean; stuck: boolean }> {
  state = { failed: false, stuck: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  /** For a saree that stops the studio every time: put it in Designs and open a blank one. */
  startOver = () => {
    const current = loadCurrent()
    if (current && setAside(current) === 'failed') return this.setState({ stuck: true })
    saveCurrent(blankDesign())
    location.reload()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="st-broken" role="alert">
        <h1>The studio stopped drawing</h1>
        <p>Open it again to go on with your saree as this browser last kept it.</p>
        <div className="st-row">
          <button type="button" className="btn btn-primary" onClick={() => location.reload()}>Open the studio again</button>
          <button type="button" className="btn" onClick={this.startOver}>Start a new saree</button>
        </div>
        {this.state.stuck && <p>This browser could not put your saree in Designs, so it has been left as it is.</p>}
      </main>
    )
  }
}
