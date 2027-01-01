/** Hands an AI client's tool call to the studio page and brings back its Reply. */
import { randomUUID } from 'node:crypto'
import type { Reply } from '../src/core/session'
import type { ToolCall } from '../src/shared/bridge'
import { CHANNEL } from './channels'

export type Page = { send(channel: string, ...args: unknown[]): void }

const no = (message: string): Reply => ({ ok: false, message })

const isReply = (value: unknown): value is Reply =>
  typeof value === 'object' && value !== null && typeof (value as Reply).ok === 'boolean' && typeof (value as Reply).message === 'string'

export function createStudioLink(timeoutMs = 30_000) {
  let page: Page | null = null
  const waiting = new Map<string, (reply: Reply) => void>()

  return {
    /** The page that will answer calls, or null when it closed, reloaded or stopped listening. */
    listening(next: Page | null): void {
      page = next
      if (next) return
      for (const done of waiting.values()) done(no('The studio page closed before answering. Call get_design to see where it stands.'))
    },

    reply(id: unknown, reply: unknown): void {
      waiting.get(String(id))?.(isReply(reply) ? reply : no('The studio sent an answer that could not be read.'))
    },

    forward(call: ToolCall): Promise<Reply> {
      const target = page
      if (!target) return Promise.resolve(no('The studio is not ready. Ask the person to open the Wear My India Studio window, then try again.'))
      const id = randomUUID()
      return new Promise((resolve) => {
        const done = (reply: Reply) => {
          clearTimeout(timer)
          waiting.delete(id)
          resolve(reply)
        }
        const timer = setTimeout(() => done(no('The studio did not answer in time. Call get_design to see whether the change was made.')), timeoutMs)
        waiting.set(id, done)
        target.send(CHANNEL.toolCall, id, call)
      })
    },
  }
}

export type StudioLink = ReturnType<typeof createStudioLink>
