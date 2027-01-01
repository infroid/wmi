/** A first visit starts from a real saree, never a blank page. */
import { useMemo } from 'react'
import { craftOf, startFrom } from '../core/crafts'
import type { Design } from '../core/design'
import { Sample } from './controls'
import { Dialog } from './Dialog'
import { regionFor } from './pictures'

const FIRST = ['banarasi-kadhwa', 'kanchipuram-silk', 'paithani', 'chanderi', 'kerala-kasavu', 'lucknow-chikankari', 'kutch-ajrakh', 'uppada-jamdani']

function Look({ id, base, onPick }: { id: string; base: Design; onPick: (id: string) => void }) {
  const design = useMemo(() => startFrom(id, base), [id, base])
  const region = useMemo(() => ({ ...regionFor(design, 'pallu') }), [design])
  const craft = craftOf(id)
  return (
    <button type="button" className="st-look" onClick={() => onPick(id)}>
      <Sample design={design} region={region} />
      <strong>{craft.name}</strong>
      <small>{craft.kind} · {craft.place}</small>
    </button>
  )
}

export function Welcome({ base, notice, onPick, onClose }: { base: Design; notice?: string; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Dialog title="Where shall we begin?" wide onClose={onClose}>
      {notice && <p className="st-alert" role="alert">{notice}</p>}
      <p>Choose a saree to start from. Every thread of it can be changed, and you can switch craft later.</p>
      <div className="st-looks">
        {FIRST.map((id) => (
          <Look key={id} id={id} base={base} onPick={onPick} />
        ))}
      </div>
    </Dialog>
  )
}
