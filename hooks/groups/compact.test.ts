import { expect, test } from 'claude-code/testing'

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

test('the compact Claude column: context on one row, the windows, the cost, the model, the tools', () => {
  const rows = texts(session.strip!.lines(ctx({ budget: 7 })))

  expect(rows).toHaveLength(7)
  expect(rows[0]).toMatch(/^Context [▬─]+ +17%$/)
  expect(rows[1]).toMatch(/^Session .* 18% +2h30m$/)
  expect(rows[2]).toMatch(/^Weekly .* 17% +1d4h$/)
  expect(rows.join('\n')).not.toContain('time elapsed')
  expect(rows[3]).toMatch(/^Cost \$1\.18/)
  expect(rows[4]).toBe('Time 17m')
  expect(rows[5]).toBe('Sonnet 5.5 ●●○○○ medium')
  expect(rows[6]).toMatch(/^tools [·▂▃▄▅▆▇█]{10} 42$/)
  expect(rows.every(row => row.length <= 30)).toBe(true)
})

test('with six rows to spare the tools are a header and a braille chart three rows tall, between blank rows', () => {
  const rows = texts(session.strip!.lines(ctx({ budget: 12 })))

  expect(rows).toHaveLength(12)
  expect(rows[6]).toBe('tools 42 calls · last 10 min')
  expect(rows[7]).toBe(' ')
  for (const row of rows.slice(8, 11)) expect(row).toMatch(/^[\u2800-\u28ff]{30}$/)
  expect(rows[11]).toBe(' ')
  expect(texts(session.strip!.lines(ctx({ budget: 11 })))[6]).toMatch(/^tools [·▂▃▄▅▆▇█]{10} 42$/)
})

test('after the chart the tools list gets the rows left, and counts the tools it has no row for', () => {
  const rows = texts(session.strip!.lines(ctx({ budget: 14 })))

  expect(rows).toHaveLength(14)
  expect(rows[12]).toMatch(/^ {2}Bash +▬+╸?─* +30$/)
  expect(rows[13]).toBe('  +2 more')
  expect(texts(session.strip!.lines(ctx({ budget: 15 })))[14]).toMatch(/^ {2}Edit /)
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

test('without usage the compact Claude column says so', () => {
  expect(texts(session.strip!.lines(ctx({ usage: undefined })))).toEqual(['Usage unavailable'])
})

test('the compact System column puts two resources on a row, then the network, then docker', () => {
  const rows = texts(system.strip!.lines(ctx({ columns: 29 })))

  expect(rows).toHaveLength(5)
  expect(rows[0]).toMatch(/^CPU  [▬╸─]{5} +2% GPU  [▬╸─]{5} +0%$/)
  expect(rows[1]).toMatch(/^VRAM [▬╸─]{5} +8% RAM  [▬╸─]{5} +17%$/)
  expect(rows[2]).toMatch(/^Swap [▬╸─]{5} +0% Disk [▬╸─]{5} +6%$/)
  expect(rows[3]).toBe('↓ 833B/s  ↑ 800B/s')
  expect(rows[4]).toBe('docker · none running')
})

test('the compact System column pairs what there is: no GPU, no VRAM, and an odd one gets a row of its own', () => {
  const rows = texts(system.strip!.lines(ctx({ columns: 29, hardware: { cpu: { total: 2, cores: [] }, gpus: [], npus: [] }, system: { ramPercent: 17 } })))

  expect(rows[0]).toMatch(/^CPU  .* 2% RAM .* 17%$/)
  expect(rows).toHaveLength(1)
  expect(texts(system.strip!.lines(ctx({ columns: 29, hardware: { cpu: { total: 2, cores: [] }, gpus: [], npus: [] }, system: { ramPercent: 17, diskPercent: 6 } })))[1]).toMatch(/^Disk /)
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

test('the compact System column counts containers instead of drawing them', () => {
  const dockers = [{ name: 'a', networks: [] }, { name: 'b', networks: [] }]

  expect(texts(system.strip!.lines(ctx({ system: { dockers } }))).pop()).toBe('docker · 2 running')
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
