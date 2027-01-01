import { actionNamed } from '../../core/actions'

const CAN = [
  'Use the same controls you do: colours, borders, pallu bands, names, blouse and finishing.',
  'Look at a picture of the design before it answers.',
  'Take back its own changes. Yours stay yours.',
]

const CANNOT = [
  'Place or send an order.',
  'Change a part you have locked.',
]

/** The steps an assistant takes for one request, named as the studio names them. */
const STEPS = ['get_design', 'set_border', 'add_text', 'prepare_order']

export function Desktop() {
  return (
    <section className="chapter desktop" id="desktop" aria-labelledby="desktop-title">
      <header className="wrap chapter-head">
        <h2 id="desktop-title">Say what you want. Watch the saree change.</h2>
        <p>
          Help from AI, if you want it. The studio&rsquo;s assistant uses your own Claude API key, with usage billed to
          your account. A desktop studio, in preparation, also lets an AI app such as Claude Desktop design on your
          screen over MCP.
        </p>
      </header>
      <div className="wrap desktop-layout">
        <figure className="exchange">
          <p className="you">
            &ldquo;Make both borders wider, and put <span lang="hi">मीरा</span> at the corner of the pallu.&rdquo;
          </p>
          <ol>
            {STEPS.map((name) => (
              <li key={name}>{actionNamed(name)?.title}</li>
            ))}
          </ol>
          <figcaption>
            An example request and the studio actions it calls for. The last opens the review; you send it.
          </figcaption>
        </figure>
        <div className="rules">
          <div>
            <h3>An AI can</h3>
            <ul>
              {CAN.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>An AI cannot</h3>
            <ul>
              {CANNOT.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <p className="status">There is no desktop download yet. Until there is, design in your browser.</p>
        </div>
      </div>
    </section>
  )
}
