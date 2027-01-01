import { describe, expect, it } from 'vitest'
import { ACTIONS, toolDefs } from '../src/core/actions'
import { CRAFTS, startFrom } from '../src/core/crafts'
import { layoutOf, partAt } from '../src/core/layout'
import { MOTIFS } from '../src/core/motifs'
import { blankDesign, parseDesign } from '../src/core/parse'
import { checkDesign } from '../src/core/rules'
import { PERSON, Session, type Actor } from '../src/core/session'
import { chosenBy, differences, specRows } from '../src/core/spec'

const AI: Actor = { kind: 'ai', name: 'Claude' }
const open = () => new Session(blankDesign())

describe('craft catalogue', () => {
  it('has unique ids, sources and buildable looks for every craft', () => {
    expect(new Set(CRAFTS.map((c) => c.id)).size).toBe(CRAFTS.length)
    const motifs = new Set(MOTIFS.map((m) => m.id))
    for (const craft of CRAFTS) {
      expect(craft.sources.length, craft.id).toBeGreaterThan(0)
      const design = startFrom(craft.id, blankDesign())
      expect(parseDesign(design), craft.id).not.toBeNull()
      expect(checkDesign(design).filter((i) => i.severity === 'cannot'), craft.id).toEqual([])
      expect(craft.fibres, craft.id).toContain(design.cloth.fibre)
      expect(craft.patterns, craft.id).toContain(design.body.pattern)
      expect(craft.borders, craft.id).toContain(design.border.bottom.style)
      for (const s of design.pallu.sections) expect(craft.pallu, `${craft.id} ${s.id}`).toContain(s.kind)
      for (const id of craft.motifs) expect(motifs, `${craft.id} ${id}`).toContain(id)
      if (!craft.zari) expect(design.zari, craft.id).toBe('none')
      if (craft.ground) expect(craft.ground, craft.id).toContain(design.body.warp)
      expect(design.border.bottom.accent, craft.id).not.toBe(design.border.bottom.ground)
    }
  })
})

describe('layout', () => {
  it('finds the part under a point', () => {
    const design = blankDesign()
    const layout = layoutOf(design)
    expect(layout.length).toBe(630)
    expect(partAt(design, 300, 60)).toBe('body')
    expect(partAt(design, 300, 1)).toBe('border-top')
    expect(partAt(design, 300, layout.width - 1)).toBe('border-bottom')
    expect(partAt(design, 20, 60)).toBe('blouse')
    expect(partAt(design, layout.length - 5, 60)).toBe('pallu-section:s4')
    expect(partAt(design, -1, 60)).toBeNull()
  })
})

describe('actions', () => {
  it('describes every action as a tool with a unique name and a closed schema', () => {
    const defs = toolDefs()
    expect(defs.length).toBe(ACTIONS.length)
    expect(new Set(defs.map((d) => d.name)).size).toBe(defs.length)
    for (const d of defs) expect(d.inputSchema.additionalProperties, d.name).toBe(false)
  })

  it('changes, reports what changed, undoes and redoes', async () => {
    const session = open()
    const reply = await session.run('set_body', { motif: 'lotus', motifSizeCm: 5 }, PERSON)
    expect(reply.ok && reply.changes?.map((c) => c.key)).toEqual(['motif', 'motifSize'])
    await session.run('undo', {}, PERSON)
    expect(session.design.body.motif).toBe('ashrafi')
    await session.run('redo', {}, PERSON)
    expect(session.design.body.motif).toBe('lotus')
  })

  it('refuses what a craft cannot make, in words, and changes nothing', async () => {
    const session = open()
    await session.run('start_from', { craft: 'kerala-kasavu' }, PERSON)
    const before = session.design
    for (const [name, args] of [
      ['set_cloth', { fibre: 'chiffon' }],
      ['set_body', { warp: 'rani' }],
      ['set_border', { style: 'temple' }],
      ['add_text', { text: 'Meera', placement: 'pallu-end', technique: 'painted' }],
      ['set_body', { motif: 'unicorn' }],
      ['set_body', { warp: 'not a colour' }],
      ['set_cloth', { widthCm: 900 }],
      ['set_cloth', { surprise: true }],
      ['no_such_action', {}],
    ] as const) {
      const reply = await session.run(name, args, PERSON)
      expect(reply.ok, `${name} ${JSON.stringify(args)}`).toBe(false)
      expect(reply.message.length).toBeGreaterThan(10)
    }
    expect(session.design).toBe(before)
  })

  it('keeps colours and lettering when the craft changes, adapting only what it must', async () => {
    const session = open()
    await session.run('set_colours', { body: 'panna' }, PERSON)
    await session.run('add_text', { text: 'Meera 2027', placement: 'pallu-end' }, PERSON)
    const reply = await session.run('set_craft', { craft: 'pochampally-ikat' }, PERSON)
    expect(reply.ok && reply.message).toContain('changed')
    expect(session.design.body.warp).toBe('#0F6B52')
    expect(session.design.texts[0].technique).toBe('embroidered')
    expect(checkDesign(session.design).filter((i) => i.severity === 'cannot')).toEqual([])
  })

  it('draws, uses and deletes an own motif', async () => {
    const session = open()
    const rows = Array.from({ length: 10 }, (_, y) => (y % 2 ? 'mm....mm..' : '..aa..zz..'))
    expect((await session.run('draw_motif', { name: 'Our initials', rows }, AI)).ok).toBe(true)
    expect((await session.run('set_body', { motif: 'custom:c1' }, AI)).ok).toBe(true)
    expect((await session.run('draw_motif', { name: 'bad', rows: ['mm', 'm'] }, AI)).ok).toBe(false)
    await session.run('delete_motif', { id: 'c1' }, AI)
    expect(session.design.motifs).toEqual([])
    expect(session.design.body.motif).toBe('ashrafi')
    expect(parseDesign(session.design)).not.toBeNull()
  })

  it('checks measurements and never invents them', async () => {
    const session = open()
    expect((await session.run('set_fit', { measurements: { bl_bust: 20 } }, AI)).ok).toBe(false)
    expect((await session.run('set_fit', { measurements: { nose: 20 } }, AI)).ok).toBe(false)
    await session.run('set_fit', { measurements: { bl_bust: 92 } }, AI)
    expect(session.design.fit).toMatchObject({ method: 'measurements', measurements: { bl_bust: 92 } })
    await session.run('set_fit', { measurements: { bl_bust: 0 } }, AI)
    expect(session.design.fit.measurements).toEqual({})
  })
})

describe('what an assistant may do', () => {
  it('cannot change a locked part, even as a side effect', async () => {
    const session = open()
    session.toggleLock('border')
    for (const [name, args] of [
      ['set_border', { widthCm: 12 }],
      ['set_colours', { body: 'panna', border: 'neel' }],
      ['start_from', { craft: 'paithani' }],
    ] as const) {
      const reply = await session.run(name, args, AI)
      expect(reply.ok, name).toBe(false)
      expect(reply.message).toContain('locked')
    }
    expect((await session.run('set_body', { warp: 'panna' }, AI)).ok).toBe(true)
    expect((await session.run('set_border', { widthCm: 12 }, PERSON)).ok).toBe(true)
  })

  it('undoes only its own steps', async () => {
    const session = open()
    await session.run('set_body', { motif: 'lotus' }, PERSON)
    expect((await session.run('undo', {}, AI)).ok).toBe(false)
    await session.run('set_body', { motif: 'phool' }, AI)
    expect((await session.run('undo', {}, AI)).ok).toBe(true)
    expect(session.design.body.motif).toBe('lotus')
  })

  it('cannot pass as the person by calling itself "you"', async () => {
    const session = open()
    await session.run('set_body', { motif: 'lotus' }, PERSON)
    expect((await session.run('undo', {}, { kind: 'ai', name: 'you' })).ok).toBe(false)
    expect(session.design.body.motif).toBe('lotus')
  })

  it('has no way to order; the review only opens on screen', async () => {
    const session = open()
    expect(ACTIONS.filter((a) => /(^|_)(order|send|pay|submit)(_|$)/.test(a.name)).map((a) => a.name)).toEqual(['prepare_order'])
    expect((await session.run('prepare_order', {}, AI)).ok).toBe(false)
    const shown: string[] = []
    session.attach({ show: (v) => shown.push(v), picture: async () => 'data:image/png;base64,' })
    expect((await session.run('prepare_order', {}, AI)).ok).toBe(true)
    expect(shown).toEqual(['review'])
  })
})

describe('spec', () => {
  it('lists every changed value and who chose it', async () => {
    const session = open()
    await session.run('start_from', { craft: 'paithani' }, PERSON)
    await session.run('set_body', { warp: 'panna' }, AI)
    await session.run('set_blouse', { make: 'stitched' }, PERSON)
    const who = chosenBy(session.history.getSnapshot().log)
    expect(who.get('warp')).toBe('Claude')
    expect(who.get('frontNeck')).toBe('you')
    expect(who.get('motif')).toBeUndefined()
    expect(differences(session.design, session.design)).toEqual([])
    const keys = specRows(session.design).map((r) => r.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('untrusted designs', () => {
  it('rejects anything that does not fit', () => {
    const good = blankDesign()
    expect(parseDesign(structuredClone(good))).not.toBeNull()
    for (const bad of [
      null, 'x', {}, { ...good, schema: 'other' }, { ...good, craft: 'nope' },
      { ...good, body: { ...good.body, warp: 'red' } },
      { ...good, cloth: { ...good.cloth, widthCm: 1e9 } },
      { ...good, fit: { ...good.fit, heightCm: 'tall' } },
      { ...good, motifs: [{ id: 'c1', name: 'x', rows: ['<svg onload=1>'] }] },
    ]) expect(parseDesign(bad)).toBeNull()
  })
})
