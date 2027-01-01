import { Vector3, type InstancedMesh, type MeshStandardMaterial } from 'three'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CRAFTS, startFrom } from '../src/core/crafts'
import type { Design } from '../src/core/design'
import { blankDesign } from '../src/core/parse'
import { tassels } from '../src/render/drape-tassels'
import { longLettering } from '../src/studio/checks'
import { designIn, dossierHtml } from '../src/studio/dossier'
import { matchSetting } from '../src/studio/find'
import { blank, resample } from '../src/studio/graph'
import { decodeLink, encodeLink, forget, keep, loadLocks, loadSaved, saveLocks, setAside } from '../src/studio/storage'

// Node has no canvas to paint the pictures with.
vi.mock('../src/studio/pictures', () => ({ clothPicture: () => 'data:,', pictureOf: async () => 'data:,' }))

/** This device's storage, which can be made to refuse writes. */
const device = { items: new Map<string, string>(), full: false }
vi.stubGlobal('localStorage', {
  getItem: (key: string) => device.items.get(key) ?? null,
  setItem: (key: string, value: string) => {
    if (device.full) throw new Error('QuotaExceededError')
    device.items.set(key, value)
  },
})
beforeEach(() => {
  device.items.clear()
  device.full = false
})

/** A saree with work in it: neither blank nor an untouched look. */
const worked = (id: string, name = id): Design => ({ ...blankDesign(), id, name, notes: `work on ${id}` })
const names = () => loadSaved().map((s) => s.design.name)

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

describe('the saree being worked on', () => {
  it('is set aside when another takes its place, without writing over a saved version', () => {
    expect(keep(worked('a', 'Version one'))).toBe('kept')
    expect(setAside({ ...worked('a', 'Version one'), notes: 'changed since' })).toBe('aside')
    expect(names()).toEqual(['Version one (unsaved changes)', 'Version one'])
    expect(loadSaved()[1].design.notes).toBe('work on a')
    expect(new Set(loadSaved().map((s) => s.design.id)).size).toBe(2)
  })

  it('is not kept twice, nor when it can be made again', () => {
    keep(worked('a'))
    expect(setAside(worked('a'))).toBe('nothing')
    expect(setAside(blankDesign())).toBe('nothing')
    expect(setAside(startFrom(CRAFTS[1].id, blankDesign()))).toBe('nothing')
    // A craft look laid over a saved saree keeps its lettering, and can be made again from that save.
    expect(setAside(startFrom(CRAFTS[1].id, worked('a')))).toBe('nothing')
    expect(names()).toEqual(['a'])
  })

  it('never pushes a saved design off the list', () => {
    for (let i = 0; i < 24; i++) expect(keep(worked(`kept-${i}`))).toBe('kept')
    expect(keep(worked('one-more'))).toBe('full')
    for (let i = 0; i < 12; i++) expect(setAside(worked(`aside-${i}`))).toBe('aside')
    expect(names().filter((n) => n.startsWith('kept-'))).toHaveLength(24)
    expect(names().filter((n) => n.startsWith('aside-'))).toEqual([11, 10, 9, 8, 7, 6, 5, 4].map((i) => `aside-${i}`))
    expect(keep(worked('kept-3', 'renamed'))).toBe('kept')
  })

  it('is never reported kept when this device refuses the write', () => {
    keep(worked('a'))
    device.full = true
    expect(keep(worked('b'))).toBe('failed')
    expect(setAside(worked('c'))).toBe('failed')
    expect(forget('a')).toBe(false)
    expect(names()).toEqual(['a'])
  })
})

describe('what comes back to the studio', () => {
  it('keeps the parts locked against an AI', () => {
    expect(loadLocks()).toEqual([])
    saveLocks(['body', 'pallu'])
    expect(loadLocks()).toEqual(['body', 'pallu'])
    device.items.set('wmi.locks', '["body","nonsense"]')
    expect(loadLocks()).toEqual(['body'])
    device.items.set('wmi.locks', '{')
    expect(loadLocks()).toEqual([])
  })

  it('takes no private field from a hand-made link', async () => {
    const design = { ...worked('x'), occasion: 'a wedding', fit: { method: 'measurements', drape: 'nivi', heightCm: 162, measurements: { height: 162 } } }
    const packed = new Blob([JSON.stringify(design)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const opened = await decodeLink(Buffer.from(await new Response(packed).arrayBuffer()).toString('base64url'))
    expect(opened).toMatchObject({ notes: '', occasion: '', fit: { method: 'later', heightCm: null, measurements: {} } })
  })

  it('opens a saved commission file as it was', () => {
    const design = { ...worked('y', 'Reopened <script>'), occasion: 'a wedding' }
    expect(designIn(dossierHtml(design, { name: 'Asha', reach: 'asha@example.com', city: '' }))).toEqual(design)
    expect(designIn('<html><body>nothing here</body></html>')).toBeNull()
  })
})

describe('in the studio', () => {
  it('keeps a drawing through a change of graph size and back', () => {
    const drawn = blank(24).map((row, y) => (y === 3 ? `mm${row.slice(2)}` : row))
    const larger = resample(drawn, 32)
    expect(larger).toHaveLength(32)
    expect(larger.join('')).toContain('m')
    expect(resample(larger, 24)).toEqual(drawn)
  })

  it('flags lettering longer than its place', () => {
    const design = blankDesign()
    design.texts = [{ id: 't1', text: 'Meera', placement: 'pallu-end', heightCm: 5, colour: '#D2A862', technique: 'woven' }]
    expect(longLettering(design, () => 3)).toEqual([])
    expect(longLettering(design, () => 60)).toMatchObject([{ id: 'long-t1', severity: 'cannot' }])
  })

  it('finds a setting from part of its name', () => {
    expect(matchSetting(' Tassel ')?.part).toBe('finish')
    expect(matchSetting('no such setting')).toBeUndefined()
    expect(matchSetting('  ')).toBeUndefined()
  })

  it('draws no metal tassels on a saree without zari', () => {
    const metal = (zari: boolean) => {
      const head = tassels([new Vector3()], 'kuchu', 6, '#D2A862', zari).children[0] as InstancedMesh
      return (head.material as MeshStandardMaterial).metalness
    }
    expect(metal(true)).toBeGreaterThan(0)
    expect(metal(false)).toBe(0)
  })
})
