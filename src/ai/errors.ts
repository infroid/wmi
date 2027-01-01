/** What the SDK throws, in words for the person, with what they can do about it. */
import Anthropic from '@anthropic-ai/sdk'

/** `newKey`: another key could put it right. */
export type Problem = { text: string; detail?: string; newKey?: boolean }

const BUSY: Problem = { text: 'Claude is very busy just now. Try again in a moment.' }

const BY_STATUS: Record<number, Problem> = {
  401: { text: 'Claude did not accept that API key. Check it and enter it again.', newKey: true },
  402: { text: 'Your Claude account has a billing problem. Check it in the Claude Console.' },
  403: { text: 'This key is not allowed to do that. Try another model, or another key.', newKey: true },
  404: { text: 'Your Claude account cannot use this model. Choose another model above.' },
  413: { text: 'This chat has grown too large to send. Start a new chat; your saree stays as it is.' },
  429: { text: 'Your Claude account has reached a rate or spending limit. Wait a little, then try again.' },
  529: BUSY,
}

const STATUS_OF_TYPE: Record<string, number> = {
  authentication_error: 401,
  billing_error: 402,
  permission_error: 403,
  not_found_error: 404,
  request_too_large: 413,
  rate_limit_error: 429,
  overloaded_error: 529,
}

export function explain(error: unknown, online = true): Problem {
  if (error instanceof Anthropic.APIConnectionError) {
    const text = online
      ? 'Could not reach Claude. Check your connection, then try again.'
      : 'You are offline. The assistant needs a connection; your saree is safe here.'
    return { text }
  }
  if (!(error instanceof Anthropic.APIError)) return { text: 'The reply was interrupted. Try again.' }
  // An error sent inside a stream has a type but no status.
  const status = error.status ?? STATUS_OF_TYPE[error.type ?? ''] ?? 500
  if (BY_STATUS[status]) return BY_STATUS[status]
  if (status >= 500) return { text: 'Claude had a problem on its side. Try again in a moment.' }
  return { text: 'Claude could not accept that request.', detail: error.apiMessage ?? undefined }
}
