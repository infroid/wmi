import type { ReactNode } from 'react'

/** A ledger of what can be chosen: each line a part and its options. */
export function Choices({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="choices">
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
