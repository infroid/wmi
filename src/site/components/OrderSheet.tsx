import { checkDesign } from '../../core/rules'
import { PARTS, specRows, type Row } from '../../core/spec'
import { orderSample } from '../data/looks'

const FIRST = new Set(['cloth', 'border', 'names'])

const rows = specRows(orderSample)
const toConfirm = checkDesign(orderSample).filter((issue) => issue.severity === 'confirm')

function Groups({ shown }: { shown: Row[] }) {
  return (
    <>
      {PARTS.filter((part) => shown.some((row) => row.part === part.id)).map((part) => (
        <div className="sheet-part" key={part.id}>
          <h4>{part.name}</h4>
          <dl>
            {shown
              .filter((row) => row.part === part.id)
              .map((row) => (
                <div key={row.key}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
          </dl>
        </div>
      ))}
    </>
  )
}

/** A real design written out by the same code that writes the studio's review and commission file. */
export function OrderSheet() {
  return (
    <aside className="order-sheet" aria-labelledby="sheet-title">
      <p className="sheet-tag">An example design</p>
      <h3 id="sheet-title">Your design, written out</h3>
      <Groups shown={rows.filter((row) => FIRST.has(row.part))} />
      <div className="sheet-part">
        <h4>Still to be checked</h4>
        <ul>
          {toConfirm.map((issue) => (
            <li key={issue.id}>{issue.message}</li>
          ))}
        </ul>
      </div>
      <details>
        <summary>Read the rest of the sheet</summary>
        <Groups shown={rows.filter((row) => !FIRST.has(row.part))} />
      </details>
    </aside>
  )
}
