import { describe, expect, it } from 'vitest'
import { blankDesign } from '../src/core/parse'
import { decodeLink, encodeLink } from '../src/studio/storage'

describe('share links', () => {
  it('carry the design and lettering but never measurements or notes', async () => {
    const design = blankDesign()
    design.texts = [{ id: 't1', text: 'मीरा २०२७', placement: 'pallu-end', heightCm: 3, colour: '#D2A862', technique: 'woven' }]
    design.notes = 'call after six'
    design.fit = { method: 'measurements', drape: 'gujarati', heightCm: 162, measurements: { bl_bust: 92, height: 162 } }
    const opened = await decodeLink(await encodeLink(design))
    expect(opened?.texts[0].text).toBe('मीरा २०२७')
    expect(opened?.fit).toEqual({ method: 'later', drape: 'gujarati', heightCm: null, measurements: {} })
    expect(opened?.notes).toBe('')
  })

  it('refuse junk and decompression bombs', async () => {
    expect(await decodeLink('not-a-design')).toBeNull()
    const bomb = new Blob([new Uint8Array(5_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const packed = Buffer.from(await new Response(bomb).arrayBuffer()).toString('base64url')
    expect(await decodeLink(packed)).toBeNull()
  })
})
