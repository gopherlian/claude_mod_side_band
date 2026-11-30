import { expect, test } from 'claude-code/testing'

import { OTHER_COLOR, RING_COLORS } from '../sections/stats'
import { project } from './project'
import { session } from './session'
import { system } from './system'
import { time } from './time'
import type { GroupContext } from './types'

const NOW = Date.parse('2026-11-16T10:00:00Z')
const endsIn = (ms: number) => new Date(NOW + ms).toISOString()

const ctx = (over: Partial<GroupContext> = {}): GroupContext => ({
  now: NOW,
  columns: 30,
  rows: 54,
  budget: 8,
  weather: {
    status: 'ready',
    place: 'Valencia',
    temperature: 22,
    summary: 'Overcast',
    icon: '☁',
    forecast: { max: 26, min: 21, rainPercent: 8, uv: 3, sunrise: '07:48', sunset: '17:44' },
  },
  usage: {
    contextTokens: 172_000,
    contextWindow: 1_000_000,
    contextPercent: 17,
    costUsd: 1.18,
    startedAt: NOW - 17 * 60_000,
    limits: [
      { kind: 'five_hour', percentUsed: 18, resetsAt: endsIn(2.5 * 3_600_000) },
      { kind: 'seven_day', percentUsed: 17, resetsAt: endsIn(28 * 3_600_000) },
    ],
  },
  stats: {
    toolCalls: 42,
    activeTools: 0,
    toolTimes: [NOW - 20_000],
    toolCounts: { Bash: 30, Read: 8, Edit: 4 },
    lastTurnMs: 9_000,
    model: 'Sonnet 5.5',
    effort: 'medium',
    categories: [
      { name: 'Messages', tokens: 100_000, kind: 'used' },
      { name: 'Free space', tokens: 900_000, kind: 'free' },
    ],
  },
  hardware: {
    cpu: { total: 2, cores: [] },
    gpus: [{ name: 'RTX', util: 0, memUsedMb: 800, memTotalMb: 10_000 }],
    npus: [],
  },
  system: { ramPercent: 17, swapPercent: 0, diskPercent: 6, downBps: 833, upBps: 800, netPeakBps: 1_048_576, dockers: [] },
  git: { branch: 'develop', changed: 0, ahead: 0, behind: 0 },
  ...over,
})

const texts = (lines: { text: string }[]) => lines.map(line => line.text)

test('the compact Claude column: context on one row, the windows, the cost, the model', () => {
  const rows = texts(session.strip!.lines(ctx({ budget: 7 })))

  expect(rows).toHaveLength(6)
  expect(rows[0]).toMatch(/^Context [▬─]+ +17%$/)
  expect(rows[1]).toMatch(/^Session .* 18% +2h30m$/)
  expect(rows[2]).toMatch(/^Weekly .* 17% +1d4h$/)
  expect(rows.join('\n')).not.toContain('time elapsed')
  expect(rows[3]).toMatch(/^Cost \$1\.18/)
  expect(rows[4]).toBe('Time 17m')
  expect(rows[5]).toBe('Sonnet 5.5 ●●○○○ medium')
  expect(rows.some(row => row.startsWith('tools'))).toBe(false)
  expect(rows.every(row => row.length <= 30)).toBe(true)
})

test('the tools stand in a block to the right of the Claude column: the header, a blank row, the bar with the calls at its left and the names at its right', () => {
  const rows = texts(session.strip!.aside!.lines(ctx({ columns: 34, budget: 8 })))

  expect(rows).toHaveLength(8)
  expect(rows[0]).toBe('tools 42 calls')
  expect(rows[1]).toBe(' ')
  // Bash has 4 of the 6 rows, its calls level with the middle of its run; Read and Edit one row each.
  expect(rows.slice(2)).toEqual(['   ▌  ● Bash  ● Edit', '30 ▌  ● Read', '   ▌', '   ▌', ' 8 ▌', ' 4 ▌'])
  expect(rows.every(row => row.length <= 34)).toBe(true)
})

test('the calls are in the colour of their tool, and the list has only dots and names', () => {
  const cells = session.strip!.aside!.lines(ctx({ columns: 34, budget: 8 })).slice(2)
  const count = (row: number) => cells[row]!.cells![0]!

  expect([count(1), count(4), count(5)].map(cell => [cell.text, cell.color])).toEqual([
    ['30', RING_COLORS[0]],
    [' 8', RING_COLORS[1]],
    [' 4', RING_COLORS[2]],
  ])
  expect(cells.map(line => line.cells![2]!.text)).toEqual(['▌', '▌', '▌', '▌', '▌', '▌'])
  expect(cells.map(line => line.cells![2]!.color)).toEqual([
    RING_COLORS[0], RING_COLORS[0], RING_COLORS[0], RING_COLORS[0], RING_COLORS[1], RING_COLORS[2],
  ])
  expect(cells[0]!.text).not.toMatch(/\d/)
})

test('the tools past the colours have their calls added up, in grey, level with the last run', () => {
  const toolCounts = { Bash: 30, Read: 20, Edit: 12, Grep: 9, Write: 7, Glob: 5, mcp__a__mem_save: 4, Task: 2 }
  const rows = session.strip!.aside!.lines(ctx({ columns: 34, budget: 8, stats: { ...ctx().stats, toolCounts } })).slice(2)
  const grey = rows.map(line => line.cells![0]!).filter(cell => cell.color === OTHER_COLOR)

  expect(grey.map(cell => cell.text.trim())).toEqual(['11'])
})

test('the bar shrinks with the rows, and with fewer than two rows it gives way to the list under the header, with its calls', () => {
  const five = texts(session.strip!.aside!.lines(ctx({ columns: 34, budget: 5 })))
  const two = texts(session.strip!.aside!.lines(ctx({ columns: 34, budget: 2 })))

  // Three rows of bar, one for each tool.
  expect(five).toHaveLength(5)
  expect(five.slice(2)).toEqual(['30 ▌  ● Bash  ● Edit', ' 8 ▌  ● Read', ' 4 ▌'])
  // One row of bar is too little to be one: the list alone, under the header, with the calls.
  expect(two).toEqual(['tools 42 calls', '  Bash 30    +2 more'])
  expect(texts(session.strip!.aside!.lines(ctx({ columns: 34, budget: 1 })))).toEqual(['tools 42 calls'])
  expect(texts(session.strip!.aside!.lines(ctx({ columns: 8, budget: 8 }))).join('')).not.toContain('▌')
})

test('the list has two columns, filled down the first and then the second, and a name is cut at five cells', () => {
  const toolCounts = { Bash: 30, Read: 20, Edit: 12, Grep: 9, Write: 7, Glob: 5, mcp__a__mem_save: 4, Task: 2, WebFetch_long_name: 1 }
  const stats = { ...ctx().stats, toolCounts }
  const wide = texts(session.strip!.aside!.lines(ctx({ columns: 26, budget: 8, stats })))
  const narrow = texts(session.strip!.aside!.lines(ctx({ columns: 12, budget: 8, stats })))

  expect(wide).toHaveLength(8)
  expect(wide.join('\n')).toContain('WebFe')
  expect(wide.join('\n')).not.toContain('WebFet')
  expect(wide.join('\n')).not.toMatch(/more/)
  expect(wide.every(row => row.length <= 26)).toBe(true)
  // Too narrow for two columns: one column, with the tools left out counted.
  expect(narrow.join('\n')).toMatch(/\+\d+ more/)
  expect(narrow.every(row => row.length <= 12)).toBe(true)
})

test('names that are cut alike are shortened so that they can be told apart', () => {
  const toolCounts = { Bash: 14, mcp__e__mem_get_observation: 9, mcp__e__mem_context: 6, mcp__e__mem_current_project: 4, mcp__e__mem_search: 3, ToolSearch: 1 }
  const rows = texts(session.strip!.aside!.lines(ctx({ columns: 30, budget: 8, stats: { ...ctx().stats, toolCounts } })))

  for (const name of ['m_get', 'm_con', 'm_cur', 'm_sea', 'ToolS']) expect(rows.slice(2).join('\n')).toContain(name)
})

test('the compact Claude column is cut to its rows at the bottom', () => {
  const rows = texts(session.strip!.lines(ctx({ budget: 5 })))

  expect(rows).toHaveLength(5)
  expect(rows[4]).toMatch(/^Time /)
  expect(texts(session.strip!.lines(ctx({ budget: 3 })))).toHaveLength(3)
})

test('the compact context row keeps the warning colour on its label and number', () => {
  const [row] = session.strip!.lines(ctx({ usage: { ...ctx().usage!, contextPercent: 90 } }))

  expect(row!.cells![0]!.color).toBe('red')
  expect(row!.cells!.at(-1)!.color).toBe('red')
})

test('without usage the compact Claude column says so, and has no tools block', () => {
  expect(texts(session.strip!.lines(ctx({ usage: undefined })))).toEqual(['Usage unavailable'])
  expect(session.strip!.aside!.lines(ctx({ usage: undefined }))).toEqual([])
})

test('the compact System column is one column of bars, then the network', () => {
  const rows = texts(system.strip!.lines(ctx({ columns: 28 })))

  expect(rows).toHaveLength(7)
  expect(rows[0]).toMatch(/^CPU  [▬╸─]+ +2%$/)
  expect(rows[1]).toMatch(/^GPU  [▬╸─]+ +0%$/)
  expect(rows[2]).toMatch(/^VRAM [▬╸─]+ +8%$/)
  expect(rows[3]).toMatch(/^RAM  [▬╸─]+ +17%$/)
  expect(rows[4]).toMatch(/^Swap [▬╸─]+ +0%$/)
  expect(rows[5]).toMatch(/^Disk [▬╸─]+ +6%$/)
  expect(rows[6]).toBe('↓ 833B/s  ↑ 800B/s')
  expect(rows.some(row => row.startsWith('docker'))).toBe(false)
})

test('the compact System column draws what there is, one resource a row', () => {
  const rows = texts(system.strip!.lines(ctx({ columns: 28, hardware: { cpu: { total: 2, cores: [] }, gpus: [], npus: [] }, system: { ramPercent: 17, diskPercent: 6 } })))

  expect(rows).toHaveLength(3)
  expect(rows[0]).toMatch(/^CPU /)
  expect(rows[1]).toMatch(/^RAM /)
  expect(rows[2]).toMatch(/^Disk /)
  expect(system.strip!.lines(ctx({ hardware: undefined, system: {} }))).toEqual([])
})

test('the compact System column never passes its width', () => {
  for (const columns of [29, 30, 34, 40]) {
    for (const line of system.strip!.lines(ctx({ columns }))) {
      expect(line.text.length).toBeLessThanOrEqual(columns)
      expect((line.cells ?? [line]).map(cell => cell.text).join('')).toBe(line.text)
    }
  }
})

test('the containers stand in a block to the right of the System column, as in the stacked band', () => {
  const dockers = [{ name: 'a', networks: ['app'] }, { name: 'b', networks: ['app'] }]
  const rows = texts(system.strip!.aside!.lines(ctx({ columns: 28, system: { dockers } })))

  expect(rows[0]).toMatch(/^ +2 running$/)
  expect(rows[1]).toMatch(/^ +a$/)
  expect(rows[2]).toMatch(/^[▬╸─]+$/)
  expect(rows.every(row => row.length <= 28)).toBe(true)
  expect(texts(system.strip!.aside!.lines(ctx({ columns: 28, budget: 3, system: { dockers } })))).toHaveLength(3)
  expect(texts(system.strip!.aside!.lines(ctx({ columns: 28 })))[0]).toMatch(/^ +none running$/)
  expect(system.strip!.aside!.lines(ctx({ system: { ramPercent: 1 } }))).toEqual([])
})

test('the compact Project column is the branch and its state, hidden outside a repository', () => {
  expect(texts(project.strip!.lines(ctx()))).toEqual(['develop', 'clean'.padStart(30)])
  expect(texts(project.strip!.lines(ctx({ columns: 12, git: { branch: 'feat-7', changed: 3, ahead: 2, behind: 0 } })))).toEqual(['feat-7', '3 changed ↑2'])
  expect(project.strip!.lines(ctx({ git: undefined }))).toEqual([])
})

test('the time column is shaped to its rows: big clock with room, text without, outlook only where rows are left', () => {
  const rows = (budget: number, columns = 26) => texts(time.strip!.lines(ctx({ columns, budget })))

  expect(rows(8)).toHaveLength(7)
  expect(rows(8)[0]).toMatch(/^┏━+┓$/)
  expect(rows(8).join('\n')).toMatch(/[█▀▄]/)
  expect(rows(8).slice(-1)).toEqual([expect.stringContaining('rain 8%')])

  expect(rows(5)).toHaveLength(5)
  expect(rows(5).join('\n')).toMatch(/[█▀▄]/)
  expect(rows(4)).toHaveLength(4)
  expect(rows(4).join('\n')).not.toMatch(/[█▀▄]/)
  expect(rows(3)).toHaveLength(3)
  expect(rows(3).join('\n')).not.toMatch(/rain/)
  for (const budget of [3, 4, 5, 6, 7, 8]) {
    expect(rows(budget)[0]).toMatch(/^┏/)
    expect(rows(budget).some(row => row.startsWith('┗'))).toBe(true)
  }
})

test('without a budget the time group is what it always was', () => {
  expect(time.lines(ctx({ budget: undefined, columns: 30 }))).toEqual(time.lines(ctx({ columns: 30, budget: undefined, rows: 54 })))
  expect(time.lines(ctx({ budget: undefined, columns: 30 })).length).toBeGreaterThan(0)
})

test('in the strip the outlook is one row: where UV does not fit it is left out, never put on a row of its own', () => {
  const outlook = (columns: number) => texts(time.strip!.lines(ctx({ columns, budget: 9 }))).filter(row => /rain/.test(row))

  expect(outlook(40)).toEqual([expect.stringMatching(/↑26° ↓21° · rain 8% · UV 3$/)])
  expect(outlook(26)).toEqual([expect.stringMatching(/↑26° ↓21° · rain 8%$/)])
  expect(texts(time.strip!.lines(ctx({ columns: 26, budget: 9 }))).some(row => /^\s*UV 3$/.test(row))).toBe(false)
})

test('in the strip the version of the band is the last row of the time column, right-aligned, where a row is left', () => {
  const update = { status: 'current', version: '1.9.0' } as const
  const rows = (budget: number) => texts(time.strip!.lines(ctx({ columns: 26, budget, update })))

  expect(rows(8).at(-1)).toBe('v1.9.0'.padStart(26))
  expect(rows(8)).toHaveLength(8)
  // The clock keeps its rows: the version is the first thing the cut takes.
  expect(rows(7)).toHaveLength(7)
  expect(rows(7).at(-1)).toMatch(/rain 8%/)
  expect(texts(time.strip!.lines(ctx({ columns: 26, budget: 8 }))).join('\n')).not.toMatch(/v1\.9\.0/)
})

test('stacked, the time group draws no version row and keeps its two-row outlook', () => {
  const update = { status: 'current', version: '1.9.0' } as const

  expect(texts(time.lines(ctx({ columns: 26, budget: undefined, update }))).join('\n')).not.toMatch(/v1\.9\.0/)
})
