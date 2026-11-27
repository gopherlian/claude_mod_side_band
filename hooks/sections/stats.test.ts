import { expect, test } from 'claude-code/testing'

import { OTHER_COLOR, RING_COLORS, effortCells, modelName, shortToolName, slicesFor, thinBar, toolRadial, toolRanking } from './stats'
import type { Cell } from './usage'

const MIN = 60_000
const NOW = Date.parse('2026-11-16T10:00:00Z')

test('a model id is shortened to its name and version; a name is left as it is', () => {
  expect(modelName('claude-sonnet-5-5')).toBe('Sonnet 5.5')
  expect(modelName('claude-opus-5-5-20260101')).toBe('Opus 5.5')
  expect(modelName('claude-fable-5-2')).toBe('Fable 5.2')
  expect(modelName('claude-haiku-5')).toBe('Haiku 5')
  expect(modelName('Opus 5.5')).toBe('Opus 5.5')
  expect(modelName('Sonnet')).toBe('Sonnet')
  expect(modelName('gpt-4o')).toBe('gpt-4o')
})

test('the effort is five pips filled up to its level, then its word', () => {
  expect(effortCells('low').map(c => c.text).join('')).toBe('●○○○○ low')
  expect(effortCells('medium').map(c => c.text).join('')).toBe('●●○○○ medium')
  expect(effortCells('high').map(c => c.text).join('')).toBe('●●●○○ high')
  expect(effortCells('xhigh').map(c => c.text).join('')).toBe('●●●●○ xhigh')
  expect(effortCells('max').map(c => c.text).join('')).toBe('●●●●● max')
})

test('the filled pips are lit, the empty ones faint, and the word is dim', () => {
  const [lit, faint, word] = effortCells('medium') as [Cell, Cell, Cell]

  expect(lit.text).toBe('●●')
  expect(faint.text).toBe('○○○')
  expect(lit.color).toBeDefined()
  expect(faint.color).toBeDefined()
  expect(lit.color).not.toBe(faint.color)
  expect(word).toEqual({ text: ' medium', dimColor: true })
})

test('an effort that is not a known level is only its word', () => {
  expect(effortCells('turbo')).toEqual([{ text: 'turbo', dimColor: true }])
})

test('an MCP tool is shown by its own name, without its server', () => {
  expect(shortToolName('mcp__engram__mem_save')).toBe('mem_save')
  expect(shortToolName('Bash')).toBe('Bash')
})

test('the tools are ranked by use, ties by name, and the same short name adds up', () => {
  expect(toolRanking({ Read: 2, Bash: 5, Edit: 2, mcp__a__find: 1, mcp__b__find: 1 })).toEqual([
    { name: 'Bash', count: 5 },
    { name: 'Edit', count: 2 },
    { name: 'find', count: 2 },
    { name: 'Read', count: 2 },
  ])
  expect(toolRanking({})).toEqual([])
})

test('a bar is `▬` where full, the thin line where not, and steps by halves of a cell', () => {
  expect(thinBar(0, 4)).toEqual({ fill: '', track: '────' })
  expect(thinBar(0.5, 4)).toEqual({ fill: '▬▬', track: '──' })
  expect(thinBar(0.375, 4)).toEqual({ fill: '▬╸', track: '──' })
  expect(thinBar(1, 4)).toEqual({ fill: '▬▬▬▬', track: '' })
})

const colours = (rows: { color?: string }[][]) => new Set(rows.flat().flatMap(cell => (cell.color ? [cell.color] : [])))
const cellsOf = (rows: { color?: string }[][], color: string) =>
  rows.flatMap((row, r) => row.flatMap((cell, col) => (cell.color === color ? [{ r, col }] : [])))

test('the radial chart is as tall as asked and twice as wide, in braille, and is empty with nothing to show', () => {
  const rows = toolRadial([30, 8, 4], 6)

  expect(rows).toHaveLength(6)
  for (const row of rows) {
    expect(row).toHaveLength(12)
    expect(row.map(cell => cell.text).join('')).toMatch(/^[\u2800-\u28ff]{12}$/)
  }
  expect(toolRadial([], 6)).toEqual([])
  expect(toolRadial([0], 6)).toEqual([])
  expect(toolRadial([5], 1)).toEqual([])
})

test('the chart is one ring with a hole: the centre is blank', () => {
  const rows = toolRadial([30, 8, 4], 6)

  expect(rows[2]![5]!.text).toBe('\u2800')
  expect(rows[3]![6]!.text).toBe('\u2800')
  expect(rows[0]!.some(cell => cell.text !== '\u2800')).toBe(true)
})

test('each tool has a slice in its own colour, the busiest first from the top, clockwise', () => {
  const rows = toolRadial([30, 8, 4], 6)

  expect([...colours(rows)].sort()).toEqual(RING_COLORS.slice(0, 3).sort())
  // The busiest is 30 of 42 calls: it starts at the top and goes past the bottom, so the left side is the others'.
  const first = cellsOf(rows, RING_COLORS[0]!)
  expect(first.some(({ r, col }) => r === 0 && col >= 6)).toBe(true)
  expect(first.filter(({ col }) => col >= 6).length).toBeGreaterThan(first.filter(({ col }) => col < 6).length)
  expect(cellsOf(rows, RING_COLORS[2]!).every(({ col }) => col < 6)).toBe(true)
})

test('the slices are proportional to the calls, not to their square root', () => {
  const rows = toolRadial([3, 1], 6)
  const big = cellsOf(rows, RING_COLORS[0]!).length
  const small = cellsOf(rows, RING_COLORS[1]!).length

  expect(big).toBeGreaterThan(small * 2)
})

test('a tool with few calls still has a slice, and the tools past the colours share a grey one', () => {
  expect(colours(toolRadial([1000, 1], 6)).has(RING_COLORS[1]!)).toBe(true)
  expect(slicesFor(6)).toBe(RING_COLORS.length)
  expect(slicesFor(1)).toBe(0)

  const many = toolRadial([9, 8, 7, 6, 5, 4, 3, 2], 6)
  expect(colours(many).has(OTHER_COLOR)).toBe(true)
  expect(colours(many).size).toBe(RING_COLORS.length + 1)
})
