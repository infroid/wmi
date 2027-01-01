import { studioLink } from '../data/links'
import { OrderSheet } from './OrderSheet'

// The studio reads the same build setting: without an intake service it saves a file and sends nothing.
const ONLINE = Boolean(import.meta.env.VITE_ORDER_ENDPOINT)

const LAST_STEP = ONLINE
  ? ['You send it to the atelier', 'You send it yourself, from the review.']
  : ['Ordering is not open yet', 'There is nowhere to send your file so far, and no price or delivery time is given here.']

const STEPS = [
  ['You design it', 'In the studio, one decision at a time. It offers the yarns, patterns and borders listed for your craft.'],
  ['You read it over', 'The review shows the cloth end to end, writes out every choice and marks what still needs checking.'],
  ['You save it', 'One file holds the design, its pictures and every choice in words.'],
  LAST_STEP,
]

export function Order() {
  return (
    <section className="chapter order" id="order" aria-labelledby="order-title">
      <header className="wrap chapter-head">
        <h2 id="order-title">From first choice to full design.</h2>
        <p>Yours to design, read over and keep. Nothing is sent for you.</p>
      </header>
      <div className="wrap order-layout">
        <div>
          <ol className="thread">
            {STEPS.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <a className="btn btn-primary btn-large" href={studioLink()}>Design your saree</a>
        </div>
        <OrderSheet />
      </div>
    </section>
  )
}
