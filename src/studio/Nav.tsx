/** The parts of the saree, each with its lock, and "Find a setting" above them. */
import { Lock, LockOpen } from 'lucide-react'
import { useState } from 'react'
import type { Design } from '../core/design'
import type { Issue } from '../core/rules'
import { PARTS, type Part } from '../core/spec'
import { issuesOf } from './checks'
import { matchSetting, SETTINGS, type Setting } from './find'

const SHORT: Partial<Record<Part, string>> = { cloth: 'Cloth', names: 'Names', finish: 'Finish', fit: 'Fit' }

function Find({ onFind, onMiss }: { onFind: (setting: Setting) => void; onMiss: (message: string) => void }) {
  const [typed, setTyped] = useState('')
  const found = (setting: Setting) => {
    setTyped('')
    onFind(setting)
  }
  return (
    <label className="st-find">
      <span className="sr-only">Find a setting</span>
      <input
        list="st-settings" placeholder="Find a setting" value={typed}
        onChange={(e) => {
          // A suggestion picked from the list arrives as its full name.
          const picked = SETTINGS.find((s) => s.name === e.target.value)
          if (picked) found(picked)
          else setTyped(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || !typed.trim()) return
          const match = matchSetting(typed)
          if (match) found(match)
          else onMiss(`No setting found for “${typed.trim()}”.`)
        }}
      />
      <datalist id="st-settings">
        {SETTINGS.map((s) => (
          <option key={s.name} value={s.name} />
        ))}
      </datalist>
    </label>
  )
}

export function Nav({ part, locks, design, onPart, onLock, onFind, onMiss }: {
  part: Part
  locks: ReadonlySet<Part>
  design: Design
  onPart: (p: Part) => void
  onLock: (p: Part) => void
  onFind: (setting: Setting) => void
  onMiss: (message: string) => void
}) {
  const issues = issuesOf(design)
  return (
    <nav className="st-nav" aria-label="Parts of the saree">
      <Find onFind={onFind} onMiss={onMiss} />
      <ul>
        {PARTS.map((p) => {
          // Lettering is edited under Names, wherever it sits on the saree.
          const here = (i: Issue) => (p.id === 'names' ? /^(text|long)-/.test(i.id) : i.part === p.id)
          const blocked = issues.some((i) => i.severity === 'cannot' && here(i))
          return (
            <li key={p.id} className={p.id === part ? 'is-current' : ''}>
              <button type="button" aria-current={p.id === part ? 'true' : undefined} onClick={() => onPart(p.id)}>
                {SHORT[p.id] ?? p.name}
                {blocked && <b title="Something here cannot be made as drawn">!</b>}
              </button>
              <button
                type="button" className="st-lock" aria-pressed={locks.has(p.id)} onClick={() => onLock(p.id)}
                aria-label={`Lock ${p.name} against AI changes`} title={locks.has(p.id) ? 'Locked: AI cannot change this' : 'Lock against AI changes'}
              >
                {locks.has(p.id) ? <Lock size={14} /> : <LockOpen size={14} />}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
