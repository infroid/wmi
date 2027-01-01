import type { Args } from '../../core/actions'
import type { Design } from '../../core/design'

export type Act = (name: string, args: Args, mergeKey?: string) => void

export type PanelProps = { design: Design; act: Act }
