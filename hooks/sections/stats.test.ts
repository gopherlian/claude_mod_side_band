import { expect, test } from 'claude-code/testing'

import { OTHER_COLOR, RING_COLORS, effortCells, modelName, shortToolName, slicesFor, thinBar, toolRanking, toolStack, toolStackAcross, toolStackDown } from './stats'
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

const sizes = (counts: number[], cells: number) => toolStack(counts, cells).map(run => run.size)

test('the stacked bar gives each tool a run as long as its share of the calls, the busiest first', () => {
  expect(sizes([30, 8, 4], 21)).toEqual([15, 4, 2])
  expect(toolStack([30, 8, 4], 21).map(run => run.color)).toEqual(RING_COLORS.slice(0, 3))
  // Proportional to the calls, not to their square root.
  expect(sizes([3, 1], 8)).toEqual([6, 2])
})

test('the runs always add up to the cells, and a tool with few calls still has one', () => {
  for (const cells of [2, 5, 6, 7, 13, 30]) {
    for (const counts of [[1000, 1], [9, 8, 7, 6, 5, 4, 3, 2], [1, 1, 1], [5]]) {
      const runs = sizes(counts, cells)
      expect(runs.reduce((sum, size) => sum + size, 0)).toBe(cells)
      expect(runs.every(size => size >= 1)).toBe(true)
    }
  }
  expect(sizes([1000, 1], 10)).toEqual([9, 1])
})

test('the tools past the colours share a last grey run, and a bar too short for them keeps one cell for it', () => {
  const many = toolStack([9, 8, 7, 6, 5, 4, 3, 2], 20)

  expect(many).toHaveLength(RING_COLORS.length + 1)
  expect(many.map(run => run.color)).toEqual([...RING_COLORS, OTHER_COLOR])
  expect(slicesFor(8, 20)).toBe(RING_COLORS.length)
  expect(slicesFor(8, 4)).toBe(3)
  expect(slicesFor(3, 4)).toBe(3)
  expect(slicesFor(6, 6)).toBe(6)
  expect(slicesFor(7, 6)).toBe(5)
})

test('there is no bar with nothing to show, nor one shorter than two cells', () => {
  expect(toolStack([], 10)).toEqual([])
  expect(toolStack([0], 10)).toEqual([])
  expect(toolStack([5], 1)).toEqual([])
  expect(slicesFor(0, 10)).toBe(0)
})

test('lying down the bar is `▬` runs, standing up it is one `▌` cell a row, each in its tool colour', () => {
  expect(toolStackAcross([3, 1], 8)).toEqual([
    { text: '▬▬▬▬▬▬', color: RING_COLORS[0] },
    { text: '▬▬', color: RING_COLORS[1] },
  ])
  expect(toolStackDown([3, 1], 4)).toEqual([
    { text: '▌', color: RING_COLORS[0] },
    { text: '▌', color: RING_COLORS[0] },
    { text: '▌', color: RING_COLORS[0] },
    { text: '▌', color: RING_COLORS[1] },
  ])
})
