import { studioLink } from '../data/links'
import { OrderSheet } from './OrderSheet'

// The studio reads the same build setting: without an intake service it saves a file and sends nothing.
const ONLINE = Boolean(import.meta.env.VITE_ORDER_ENDPOINT)

const SEND = ONLINE
  ? ['You send it to the atelier', 'You read the review and send it yourself. Nothing is sent for you.']
  : ['You send it to the atelier', 'Online sending is not open yet. For now the studio saves your commission file: the design, its pictures and every choice in words.']

const STEPS = [
  ['You design it', 'In the studio, one decision at a time. It keeps to what your craft can make and marks what needs the atelier.'],
  SEND,
  ['The atelier confirms', 'What can be made, the price and the time, for your saree and no other.'],
  ['You decide', 'Work starts only once you accept the price and time.'],
  ['It is made and delivered', 'Your saree is made to your design and sent to you.'],
]

export function Order() {
  return (
    <section className="chapter order" id="order" aria-labelledby="order-title">
      <header className="wrap chapter-head">
        <h2 id="order-title">From your screen to your wardrobe.</h2>
        <p>Made to order, in five steps. Nothing is made until you say yes.</p>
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
