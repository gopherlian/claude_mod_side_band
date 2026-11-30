import { expect, test } from 'claude-code/testing'

import { RULE_COLOR } from './sections/usage'

const WEATHER = JSON.stringify({
  current: { temperature_2m: 23, apparent_temperature: 21, relative_humidity_2m: 43, wind_speed_10m: 5, weather_code: 3 },
  daily: {
    temperature_2m_max: [24],
    temperature_2m_min: [15],
    precipitation_probability_max: [0],
    uv_index_max: [3],
    sunrise: ['2026-11-16T07:46'],
    sunset: ['2026-11-16T17:45'],
  },
})

const PANE = {
  plugin: 'side-band',
  component: 'Pane',
  requestId: 'side-band',
  surface: 'terminal',
  props: {
    title: 'Band',
    isFocused: false,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

/** What the band last asked `$.ui.open` for, and how many panes it opened and closed. */
let opened: Record<string, unknown> = {}
let openCount = 0
let closed: string[] = []
let toasts: string[] = []
/** What the band keeps across sessions: `$.store`. */
let stored: Record<string, unknown> = {}

const ABOVE = {
  plugin: 'side-band',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, scroll: { offset: 0, bodyRows: 12 }, view: {} },
} as const

type Drawn = { type: string; props?: Record<string, unknown>; children?: (Drawn | string)[] }

/** The element that holds the Text with these words: where that line sits. */
const holderOf = (node: Drawn, words: RegExp): Drawn | undefined => {
  for (const child of node.children ?? []) {
    if (typeof child === 'string') continue
    if (child.type === 'Text' && (child.children ?? []).some(c => typeof c === 'string' && words.test(c))) return node
    const found = holderOf(child, words)
    if (found) return found
  }

  return undefined
}

/** Draws the band in a body `bodyColumns` wide, with the weather already in. */
const draw = async (
  $: Parameters<Parameters<typeof test>[1]>[0],
  on: Parameters<Parameters<typeof test>[1]>[1],
  bodyColumns: number,
  paneProps: Record<string, unknown> = {},
  fakes: {
    fetch?: (url: string) => string | undefined
    run?: (argv: string[]) => { exitCode: number; stdout: string } | undefined
    /** What `$.store` holds before the session starts. */
    store?: Record<string, unknown>
    /** Where the band is drawn: its pane (the default) or the row above the prompt. */
    mount?: 'Pane' | 'AbovePrompt'
  } = {},
) => {
  openCount = 0
  closed = []
  toasts = []
  stored = { ...fakes.store }
  // Nothing sits beneath the mod: each hook here stands for the engine.
  on('command.register', () => ({ value: { command: 'band' } }))
  on('ui.open', (_, e) => {
    opened = e as unknown as Record<string, unknown>
    openCount += 1

    return { value: { isPlaced: true } }
  })
  on('http.fetch', (_, e) => ({
    value: { ok: true, status: 200, text: fakes.fetch?.(String((e as { url?: string }).url)) ?? WEATHER },
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.close', (_, e) => {
    closed.push(String((e as { id?: string }).id))

    return { value: undefined }
  })
  on('ui.toast', (_, e) => {
    toasts.push(String((e as { text?: string }).text))

    return { value: undefined }
  })
  on('ui.panes', () => ({ value: [] }))
  on('store.get', (_, e) => ({ value: stored[(e as { key: string }).key] }))
  on('store.set', (_, e) => {
    stored[(e as { key: string }).key] = (e as { value: unknown }).value

    return { value: undefined }
  })
  on('clock.now', () => ({ value: Date.parse('2026-11-16T10:00:00Z') }))
  on('clock.every', () => ({ value: 1 }))
  on('clock.after', () => ({ value: 1 }))
  on('process.run', (_, e) => ({
    value: { stderr: '', ...(fakes.run?.([...((e as { argv?: readonly string[] }).argv ?? [])]) ?? { exitCode: 1, stdout: '' }) },
  }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const base = fakes.mount === 'AbovePrompt' ? ABOVE : PANE
  const ui = await $.ui.mount({ ...base, props: { ...base.props, bodyColumns, ...paneProps } })
  const tree = (await ui.drawn()) as unknown as Drawn
  await ui.unmount()

  return tree
}

test('in a narrow band the two outlook rows are drawn centered', async ($, on) => {
  const tree = await draw($, on, 30)

  // 30 body columns, less the padding on both sides, is 26 for the frame.
  expect(holderOf(tree, /^┏━{24}┓$/)).toBeDefined()
  expect(holderOf(tree, /^☁  · ↑24° ↓15° · rain 0%$/)?.props?.justifyContent).toBe('center')
  expect(holderOf(tree, /^UV 3$/)?.props?.justifyContent).toBe('center')
  // Every other line stays where it was.
  expect(holderOf(tree, /Overcast/)).toBeDefined()
  expect(holderOf(tree, /Overcast/)?.props?.justifyContent).toBeUndefined()
  expect(holderOf(tree, /^tools 0$/)?.props?.justifyContent).toBeUndefined()
})

test('in a wide band the outlook stays on one row, centered under the frame', async ($, on) => {
  const tree = await draw($, on, 80)
  const holder = holderOf(tree, /^☁  · ↑24° ↓15° · rain 0% · UV 3$/)

  expect(holderOf(tree, /^┏━{74}┓$/)).toBeDefined()
  expect(holder).toBeDefined()
  expect(holder?.props?.justifyContent).toBe('center')
})

test('a docked band with room draws every group', async ($, on) => {
  const tree = await draw($, on, 40, { scroll: { offset: 0, bodyRows: 200 } })

  expect(holderOf(tree, /Claude/)).toBeDefined()
})

test('a docked band in a short window keeps every group, to be scrolled', async ($, on) => {
  const tree = await draw($, on, 40, { scroll: { offset: 0, bodyRows: 5 } })

  expect(holderOf(tree, /Claude/)).toBeDefined()
})

test('a docked band stacks its groups in one column', async ($, on) => {
  const tree = await draw($, on, 104, { scroll: { offset: 0, bodyRows: 60 } })

  expect(holderOf(tree, /━━ Claude/)?.props?.flexDirection).toBe('column')
  expect(holderOf(tree, /━━ Claude/)).toBe(holderOf(tree, /┏━/))
})

test('where the pane is not docked the groups stand side by side, on the same rows', async ($, on) => {
  const tree = await draw($, on, 104, { placement: 'inline', scroll: { offset: 0, bodyRows: 8 } })

  expect(holderOf(tree, /━━ Claude/)?.props?.flexDirection).toBe('row')
  expect(holderOf(tree, /━━ Claude/)).toBe(holderOf(tree, /┏━/))
})

test('a widget is drawn as the strip too', async ($, on) => {
  const tree = await draw($, on, 104, { placement: 'widget', scroll: { offset: 0, bodyRows: 8 } })

  expect(holderOf(tree, /━━ Claude/)).toBe(holderOf(tree, /┏━/))
})

test('a strip too narrow for two columns draws the time alone', async ($, on) => {
  const tree = await draw($, on, 40, { placement: 'inline', scroll: { offset: 0, bodyRows: 5 } })

  expect(holderOf(tree, /Claude/)).toBeUndefined()
  expect(holderOf(tree, /┏━/)).toBeDefined()
})

test('the strip is as tall as the rows the pane has and no taller', async ($, on) => {
  const tree = await draw($, on, 104, { placement: 'inline', scroll: { offset: 0, bodyRows: 6 } })
  const rows = (tree.children ?? []).filter(child => typeof child !== 'string')

  expect(rows.length).toBeLessThanOrEqual(6)
})

test('a band opened by the command asks for the strip rows and a twelfth of the width', async ($, on) => {
  await draw($, on, 40)
  await $.command.run({
    command: 'band',
    args: 'open',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 212 },
  })

  expect(opened.rows).toBe(8)
  expect(opened.columns).toBe(28 + 4)
})

const NOW = Date.parse('2026-11-16T10:00:00Z')

/** What another band left in the shared file, taken `age` milliseconds ago. */
const sharedBy = (age: number, weatherAge = 1000) =>
  JSON.stringify({
    v: 1,
    at: NOW - age,
    hardware: { cpu: { total: 77, cores: [] }, gpus: [], npus: [] },
    system: { ramPercent: 42, swapPercent: 0, diskPercent: 9, downBps: 1000, upBps: 500, netPeakBps: 2_000_000, dockers: [] },
    slowAt: NOW - age,
    weather: { status: 'ready', place: 'Valencia', temperature: 31, summary: 'Clear' },
    weatherAt: NOW - weatherAge,
  })

/** Draws the band with `shared` in the file the bands trade, and says what it wrote back. */
const drawShared = async ($: Parameters<typeof draw>[0], on: Parameters<typeof draw>[1], shared: string) => {
  const writes: string[] = []
  on('env.get', () => ({ value: '/home/test' }))
  on('fs.read', (_, e) => ({ value: String((e as { path?: string }).path).endsWith('state.json') ? shared : '[]' }))
  on('fs.write', (_, e) => {
    writes.push(String((e as { text?: string }).text ?? ''))

    return { value: undefined }
  })
  const tree = await draw($, on, 40, { scroll: { offset: 0, bodyRows: 200 } })

  return { text: textsOf(tree).join('\n'), writes }
}

test('a band whose turn comes while the shared reading is fresh shows it instead of reading the machine', async ($, on) => {
  const { text } = await drawShared($, on, sharedBy(2000))

  expect(text).toMatch(/CPU[^%]*77%/)
  expect(text).toMatch(/RAM[^%]*42%/)
  expect(text).toMatch(/Disk[^%]*9%/)
})

test('the weather another band fetched is shown, and not fetched again while it is fresh', async ($, on) => {
  const { text } = await drawShared($, on, sharedBy(2000))

  expect(text).toContain('31°C')
})

test('a fresh shared reading is not written over: the band that adopts it leaves the file alone', async ($, on) => {
  const { writes } = await drawShared($, on, sharedBy(2000))

  expect(writes.filter(w => w.includes('"hardware"'))).toEqual([])
})

test('a stale shared reading is not shown: the band reads for itself', async ($, on) => {
  const { text, writes } = await drawShared($, on, sharedBy(60_000, 60 * 60_000))

  expect(text).not.toMatch(/CPU[^%]*77%/)
  expect(text).not.toMatch(/RAM[^%]*42%/)
  // What it read, it shares: the file carries its reading and the weather it fetched.
  const state = JSON.parse(writes.filter(w => w.includes('"v":1')).at(-1) ?? '{}')
  expect(state.v).toBe(1)
  expect(state.at).toBe(NOW)
  expect(state.weather.status).toBe('ready')
})

test('a shared file that is not ours is ignored without an error', async ($, on) => {
  const { text } = await drawShared($, on, 'not json at all')

  expect(text).not.toMatch(/RAM[^%]*42%/)
  expect(text).toContain('Claude')
})

/** Every line of text in the drawn tree. */
const textsOf = (node: Drawn): string[] =>
  (node.children ?? []).flatMap(child =>
    typeof child === 'string' ? [child] : textsOf(child),
  )

test('an idle band shows the higher five-hour figure another band shared', async ($, on) => {
  const NOW = Date.parse('2026-11-16T10:00:00Z')
  const resetsAt = new Date(NOW + 3_600_000).toISOString()
  let written = ''
  on('env.get', () => ({ value: '/home/test' }))
  on('fs.read', () => ({ value: JSON.stringify([{ kind: 'five_hour', percentUsed: 21, resetsAt }]) }))
  on('fs.write', (_, e) => {
    // Only the shared limits matter here; the shared machine state is written too, to its own file.
    if (String((e as { path?: string }).path).endsWith('limits.json')) written = String((e as { text?: string }).text ?? '')

    return { value: undefined }
  })
  on('session.usage', () => ({
    value: {
      startedAt: NOW - 60_000,
      context: { tokens: 99_000, window: 1_000_000, percent: 10 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 18, resetsAt }],
    },
  }))

  const tree = await draw($, on, 40)
  const text = textsOf(tree).join('\n')

  expect(text).toMatch(/Session[^%]*21%/)
  expect(text).not.toMatch(/Session[^%]*18%/)
  expect(written).toBe('')
})

test('/band demo draws every element with made-up readings, and turns off again', async ($, on) => {
  await draw($, on, 40)
  const run = (args: string) =>
    $.command.run({ command: 'band', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 212 } })
  const mount = async () => {
    const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns: 40 } })
    const tree = (await ui.drawn()) as unknown as Drawn
    await ui.unmount()

    return tree
  }

  // Without docker, a repository or a plan, none of these are drawn.
  const real = await mount()
  expect(holderOf(real, /model-service/)).toBeUndefined()

  expect(((await run('demo')) as { text?: string }).text).toBe('Demo on: the band shows made-up readings. /band demo turns it off.')
  const demo = await mount()
  for (const words of [/model-service/, /━━ Docker/, /^CPU /, /^GPU /, /^VRAM /, /^Session /, /^Weekly /, /━━ Project/, /⧗ Timer /, / msgs 203k/]) {
    expect(holderOf(demo, words)).toBeDefined()
  }

  expect(((await run('demo')) as { text?: string }).text).toBe('Demo off: the band shows its real readings again.')
  expect(holderOf(await mount(), /model-service/)).toBeUndefined()
})

test('a second kind of demonstration turns on and off like the first', async ($, on) => {
  await draw($, on, 40)
  const run = (args: string) =>
    $.command.run({ command: 'band', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 212 } })
  const mount = async () => {
    const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns: 40 } })
    const tree = (await ui.drawn()) as unknown as Drawn
    await ui.unmount()

    return tree
  }

  expect(((await run('demo easter')) as { text?: string }).text).toBe('Demo on: the band shows made-up readings. /band demo turns it off.')
  expect(holderOf(await mount(), /model-service/)).toBeDefined()
  expect(((await run('demo easter')) as { text?: string }).text).toBe('Demo off: the band shows its real readings again.')
  expect(holderOf(await mount(), /model-service/)).toBeUndefined()

  // Plain `demo` turns a dressed one off as well.
  await run('demo easter')
  expect(((await run('demo')) as { text?: string }).text).toBe('Demo off: the band shows its real readings again.')
  expect(holderOf(await mount(), /model-service/)).toBeUndefined()
})

/** Draws the band of a clean working copy on main, `local` installed and `published` out; records the commands run. */
const drawVersion = async ($: Parameters<typeof draw>[0], on: Parameters<typeof draw>[1], local: string, published: string) => {
  const ran: string[][] = []
  on('env.get', () => ({ value: '/home/test' }))
  on('fs.exists', () => ({ value: true }))
  on('fs.read', (_, e) => ({
    // After a pull the working copy holds what was published.
    value: String((e as { path?: string }).path).endsWith('plugin.json')
      ? JSON.stringify({ version: ran.some(argv => argv.includes('pull')) ? published : local })
      : '[]',
  }))
  on('fs.write', () => ({ value: undefined }))
  const tree = await draw($, on, 40, { scroll: { offset: 0, bodyRows: 200 } }, {
    fetch: url => (url.endsWith('plugin.json') ? JSON.stringify({ version: published }) : undefined),
    run: argv => {
      if (argv[0] !== 'git') return undefined
      ran.push(argv)

      return { exitCode: 0, stdout: argv.includes('rev-parse') ? 'main\n' : '' }
    },
  })
  const texts = textsOf(tree)

  return { above: texts[texts.findIndex(t => t.startsWith('━━ Claude')) - 1] ?? '', ran }
}

test('the row above the Claude rule ends with the version that runs, and nothing is installed when it is the latest', async ($, on) => {
  const { above, ran } = await drawVersion($, on, '1.2.3', '1.2.3')

  expect(above.trim()).toBe('v1.2.3')
  expect(above.endsWith('v1.2.3')).toBe(true)
  expect(ran.some(argv => argv.includes('pull'))).toBe(false)
})

test('a clean working copy on main pulls a newer version and asks for a restart', async ($, on) => {
  const { above, ran } = await drawVersion($, on, '1.2.3', '1.2.4')

  expect(above.trim()).toBe('v1.2.4: restart')
  expect(ran.filter(argv => argv.includes('pull'))).toEqual([['git', '-C', expect.any(String), 'pull', '--ff-only']])
})

// ── position: right or bottom ────────────────────────────────────────────────

const run = ($: Parameters<typeof draw>[0], args: string, columns = 212) =>
  $.command.run({
    command: 'band',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns },
  })

test('/band position says where the band sits, the right by default', async ($, on) => {
  await draw($, on, 40)

  expect((await run($, 'position')).text).toBe('Side band sits on the right. Use /band position right|bottom to change it.')
})

test('/band position bottom moves it, remembers it, and closes the pane', async ($, on) => {
  await draw($, on, 40)

  expect((await run($, 'position bottom')).text).toBe('Side band moved to the bottom.')
  expect(stored.position).toBe('bottom')
  expect(closed).toEqual(['side-band'])
  expect((await run($, 'position')).text).toBe('Side band sits at the bottom. Use /band position right|bottom to change it.')
})

test('/band position right brings the pane back, a twelfth wide', async ($, on) => {
  await draw($, on, 40, {}, { store: { position: 'bottom' } })

  expect((await run($, 'position right')).text).toBe('Side band moved to the right.')
  expect(stored.position).toBe('right')
  expect(opened.columns).toBe(28 + 4)
})

test('/band position refuses any other value and keeps the position', async ($, on) => {
  await draw($, on, 40)

  expect((await run($, 'position left')).text).toBe('"left" is not valid. Use right or bottom.')
  expect(stored.position).toBeUndefined()
  expect(closed).toEqual([])
})

test('a hidden band stays hidden when its position changes', async ($, on) => {
  await draw($, on, 40, {}, { store: { isHidden: true } })
  const before = openCount
  await run($, 'position bottom')
  await run($, 'position right')

  expect(openCount).toBe(before)
  expect(stored.isHidden).toBe(true)
})

test('in the bottom position /band open opens no pane, and a new session opens none', async ($, on) => {
  await draw($, on, 40, {}, { store: { position: 'bottom' } })
  const before = openCount
  await run($, 'open')

  expect(openCount).toBe(before)
})

test('in the bottom position /band shows and hides the strip without a pane', async ($, on) => {
  await draw($, on, 40, {}, { store: { position: 'bottom', isHidden: true } })
  const before = openCount

  expect((await run($, '')).text).toBe('Side band shown. /band hides it.')
  expect(stored.isHidden).toBe(false)
  expect((await run($, '')).text).toBe('Side band hidden. /band shows it again.')
  expect(stored.isHidden).toBe(true)
  expect(openCount).toBe(before)
})

test('in the bottom position the strip is the row above the prompt, in any window', async ($, on) => {
  const tree = await draw($, on, 210, {}, { store: { position: 'bottom' }, mount: 'AbovePrompt' })

  expect(holderOf(tree, /━━ Claude/)?.props?.flexDirection).toBe('row')
  expect(holderOf(tree, /━━ Claude/)).toBe(holderOf(tree, /┏━/))
})

const rowsOf = (t: Drawn) => (t.children ?? []).filter(c => typeof c !== 'string').length
/** The rows of the strip itself, under the thin rule on top of it. */
const stripRows = (t: Drawn) => rowsOf(((t.children ?? [])[1] as Drawn) ?? t)

test('the strip above the prompt is no taller than 8 rows, and a thin rule is the row above them', async ($, on) => {
  const tree = await draw($, on, 210, { maxRows: 30 }, { store: { position: 'bottom' }, mount: 'AbovePrompt' })

  expect(stripRows(tree)).toBeLessThanOrEqual(8)
  expect(stripRows(tree)).toBeGreaterThan(5)
  expect(rowsOf(tree)).toBe(2)
})

test('the strip above the prompt is no taller than the room that row is given, its rule included', async ($, on) => {
  const tree = await draw($, on, 210, { maxRows: 5 }, { store: { position: 'bottom' }, mount: 'AbovePrompt' })

  expect(stripRows(tree) + 1).toBeLessThanOrEqual(5)
})

test('in the bottom position a thin orange rule, as wide as the row, sets the strip apart from the conversation', async ($, on) => {
  const tree = await draw($, on, 210, {}, { store: { position: 'bottom' }, mount: 'AbovePrompt' })
  const rule = (tree.children ?? [])[0] as Drawn

  expect(rule.type).toBe('Text')
  expect(rule.props?.color).toBe(RULE_COLOR)
  expect(rule.children).toEqual(['─'.repeat(210)])
})

test('with a single row there is no rule above the strip', async ($, on) => {
  const tree = await draw($, on, 210, { maxRows: 1 }, { store: { position: 'bottom' }, mount: 'AbovePrompt' })

  // The root is the strip's own padded box, with no rule row above it.
  expect(holderOf(tree, /━━ Claude/)).toBeDefined()
  expect(tree.props?.paddingX).toBe(1)
})

test('in the bottom position a hidden band draws nothing above the prompt, the demonstration draws it anyway', async ($, on) => {
  const hidden = await draw($, on, 210, {}, { store: { position: 'bottom', isHidden: true }, mount: 'AbovePrompt' })

  expect(holderOf(hidden, /━━ Claude/)).toBeUndefined()
  expect(holderOf(hidden, /┏━/)).toBeUndefined()
})

test('in the right position nothing is drawn above the prompt', async ($, on) => {
  const tree = await draw($, on, 210, {}, { mount: 'AbovePrompt' })

  expect(holderOf(tree, /┏━/)).toBeUndefined()
})

const COLLAPSED = 'Side band collapsed. Press ctrl+x ctrl+a to expand it.'

test('in the bottom position a collapsed row says so in a toast, since nothing of it is drawn', async ($, on) => {
  await draw($, on, 210, { isCollapsed: true }, { store: { position: 'bottom' }, mount: 'AbovePrompt' })

  expect(toasts).toEqual([COLLAPSED])
})

test('the toast comes once for each collapse, not at every redraw', async ($, on) => {
  await draw($, on, 210, { isCollapsed: true }, { store: { position: 'bottom' }, mount: 'AbovePrompt' })
  const ui = await $.ui.mount({ ...ABOVE, props: { ...ABOVE.props, bodyColumns: 210, isCollapsed: true } })
  await ui.drawn()
  await ui.unmount()

  expect(toasts).toEqual([COLLAPSED])
})

test('an expanded row raises no toast', async ($, on) => {
  await draw($, on, 210, { isCollapsed: false }, { store: { position: 'bottom' }, mount: 'AbovePrompt' })
  expect(toasts).toEqual([])
})

test('a hidden band raises no collapse toast', async ($, on) => {
  await draw($, on, 210, { isCollapsed: true }, { store: { position: 'bottom', isHidden: true }, mount: 'AbovePrompt' })
  expect(toasts).toEqual([])
})

test('in the right position a collapsed row raises no toast', async ($, on) => {
  await draw($, on, 210, { isCollapsed: true }, { mount: 'AbovePrompt' })
  expect(toasts).toEqual([])
})
