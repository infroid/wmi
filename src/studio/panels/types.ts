import type { Args } from '../../core/actions'
import type { Design } from '../../core/design'
import type { Reply } from '../../core/session'

export type Act = (name: string, args: Args, mergeKey?: string) => Promise<Reply>

/** Opens the motif graph. `use` is told the new motif's reference, so that it can go where it was asked for. */
export type Draw = (use: (motif: string) => void) => void

export type PanelProps = { design: Design; act: Act }
