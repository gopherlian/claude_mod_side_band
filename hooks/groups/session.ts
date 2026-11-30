// The Claude session: context, plan windows, time, cost, tools, turn, model.
import { formatClock, formatDuration } from '../format'
import { OTHER_COLOR, RING_COLORS, effortCells, modelName, shortNames, shortToolName, slicesFor, toolRanking, toolStack, toolStackAcross } from '../sections/stats'
import { blank, compactUsageLines, softRule, usageLines } from '../sections/usage'
import type { Cell, Line } from '../sections/usage'
import { flushRight, wrapCells, wrapParts } from '../sections/wrap'
import { versionLine } from '../update'
import type { Group, GroupContext } from './types'

/** The cost stands out in green, the lighter shade of the CPU bar. */
const COST_COLOR = '#68d391'

/**
 * A row drawn from cells. Where it would pass `columns` it goes on further rows, at its spaces, each run keeping its
 * colour; in the strip (`budget`), where a column keeps its height, it is cut and drawn plain and dim instead.
 */
const rows = (cells: Cell[], columns: number, budget?: number): Line[] => {
  const text = cells.map(cell => cell.text).join('')
  if (text.length <= columns) return [{ text, cells }]
  if (budget !== undefined) return [{ text: text.slice(0, columns), dimColor: true }]

  return wrapCells(cells, columns).map(run => ({ text: run.map(cell => cell.text).join(''), cells: run }))
}

/** What the session has cost (green) and, after three minutes, the rate per hour, then how long it has run. */
const costRow = (ctx: GroupContext): Line[] => {
  const { usage } = ctx
  if (usage?.startedAt === undefined) return []

  const elapsed = ctx.now - usage.startedAt
  const time = rows([{ text: 'Time ', dimColor: true }, { text: formatDuration(elapsed) }], ctx.columns, ctx.budget)
  if (usage.costUsd === undefined) return time

  const cells: Cell[] = [
    { text: 'Cost ', dimColor: true },
    { text: `$${usage.costUsd.toFixed(2)}`, color: COST_COLOR },
  ]
  if (elapsed >= 3 * 60_000) {
    cells.push({ text: `  $${(usage.costUsd / (elapsed / 3_600_000)).toFixed(2)}/h`, dimColor: true })
  }

  return [...rows(cells, ctx.columns, ctx.budget), ...time]
}

/** At most this many rows of tools in each column; the tools that do not fit are counted in a last `+N more`. */
const TOOL_ROWS = 6
/** A tool's name is cut at this many cells (see `shortNames`). */
const NAME_WIDTH = 5
/** Cells between the two columns of the list. */
const COLUMN_GAP = 2
/** The stacked bar standing up in the strip is at most this many rows tall. */
const BAR_ROWS = 6
/** Cells between the stacked bar and the list in the strip. */
const BAR_GAP = 2
/** The list in the strip is at least this many cells wide, or the bar stays out and the list takes the whole width. */
const LIST_MIN = 7

/**
 * The tools used, the most used first, one entry each, all of the same width: the dot of its slice (a `▸` while it
 * runs, a blank where it has no slice), its name cut at 5 cells and its calls. The running tool's name is lit, the
 * others dim. `named` of the tools wear the colour of their slice in the stacked bar. Nothing is returned where `width`
 * leaves no room for a name of three cells.
 */
const toolEntries = (ctx: GroupContext, width: number, named: number, withCounts = true): Cell[][] => {
  const ranking = toolRanking(ctx.stats.toolCounts ?? {})
  const digits = String(ranking[0]?.count ?? 0).length
  const short = shortNames(ranking.map(tool => tool.name), Math.min(NAME_WIDTH, width - 2 - (withCounts ? 1 + digits : 0)))
  const name = Math.max(0, ...[...short.values()].map(text => text.length))
  if (ranking.length === 0 || name < 3) return []
  const running = ctx.stats.runningTool && shortToolName(ctx.stats.runningTool)

  return ranking.map((tool, rank) => [
    { text: tool.name === running ? '▸ ' : rank < named ? '● ' : '  ', color: rank < named ? RING_COLORS[rank] : OTHER_COLOR },
    { text: (short.get(tool.name) ?? '').padEnd(name), dimColor: tool.name !== running },
    ...(withCounts ? [{ text: ` ${String(tool.count).padStart(digits)}` }] : []),
  ])
}

const widthOf = (cells: Cell[]): number => cells.reduce((sum, cell) => sum + cell.text.length, 0)

/**
 * The tools as a list, `width` cells across and at most `rowsLeft` rows: each with its name and its calls. In two columns,
 * filled down the first and then the second, where both fit across; in one where they do not. The tools that do not fit
 * are counted in a last `+N more`.
 */
const toolList = (ctx: GroupContext, width: number, rowsLeft: number, named: number, withCounts = true): Line[] => {
  const entries = toolEntries(ctx, width, named, withCounts)
  if (entries.length === 0 || rowsLeft < 1) return []

  const entryWidth = widthOf(entries[0]!)
  const paired = entries.length > 1 && 2 * entryWidth + COLUMN_GAP <= width
  const capacity = paired ? 2 * rowsLeft : rowsLeft
  const shown: Cell[][] =
    entries.length > capacity && capacity > 1
      ? [...entries.slice(0, capacity - 1), [{ text: `  +${entries.length - capacity + 1} more`, dimColor: true }]]
      : entries.slice(0, capacity)
  const height = paired ? Math.ceil(shown.length / 2) : shown.length

  return Array.from({ length: height }, (_, r) => {
    const left = shown[r] ?? []
    const right = paired ? shown[r + height] : undefined
    const cells = right ? [...left, { text: ' '.repeat(COLUMN_GAP + entryWidth - widthOf(left)) }, ...right] : left

    return { text: cells.map(cell => cell.text).join(''), cells }
  })
}

/** `tools`, the calls so far and the tool running now, over the bar; on a narrow band it goes on a second row. */
const toolsHeader = (ctx: GroupContext): Line[] => {
  const { stats } = ctx
  const running = stats.runningTool ? ` ▸ ${shortToolName(stats.runningTool)}` : ''

  return rows(
    [{ text: 'tools ', dimColor: true }, { text: `${stats.toolCalls} calls` }, { text: running, dimColor: true }],
    ctx.columns,
    ctx.budget,
  )
}

const counts = (ctx: GroupContext): number[] => toolRanking(ctx.stats.toolCounts ?? {}).map(tool => tool.count)

/** A line of coloured cells. */
const cellsLine = (cells: Cell[]): Line => ({ text: cells.map(cell => cell.text).join(''), cells })

/**
 * The tools in the stacked band: the header, the stacked bar lying across the whole width, a run for each tool in
 * proportion to its calls, and under it the list, in two columns where they fit.
 */
const toolsBlock = (ctx: GroupContext): Line[] => {
  const bar = toolStackAcross(counts(ctx), ctx.columns)
  const named = slicesFor(counts(ctx).length, ctx.columns)

  return [...toolsHeader(ctx), ...(bar.length > 0 ? [cellsLine(bar)] : []), ...toolList(ctx, ctx.columns, TOOL_ROWS, named)]
}

/**
 * The tools in the strip: the header over the full width, a blank row, then the stacked bar standing up, a cell of colour for each
 * row, the calls of each tool at its left in its colour and the list of names at its right, both as tall as the rows left. Where there are not two rows or the width is too
 * narrow for both, the list goes under the header alone.
 */
const toolsBeside = (ctx: GroupContext): Line[] => {
  const budget = ctx.budget ?? Number.POSITIVE_INFINITY
  const header = toolsHeader(ctx)
  const rowsLeft = Math.min(BAR_ROWS, budget - header.length - 1)
  const runs = rowsLeft >= 2 ? toolStack(counts(ctx), rowsLeft) : []
  // The calls of each tool stand to the left of the bar, in its colour, level with the middle of its run.
  const digits = Math.max(1, ...runs.map(run => String(run.calls).length))
  const listWidth = ctx.columns - digits - 1 - 1 - BAR_GAP
  if (runs.length === 0 || listWidth < LIST_MIN) {
    return [...header, ...toolList(ctx, ctx.columns, Math.min(TOOL_ROWS, budget - header.length), 0)].slice(0, budget)
  }

  const list = toolList(ctx, listWidth, rowsLeft, slicesFor(counts(ctx).length, rowsLeft), false)
  const bar = runs.flatMap(run =>
    Array.from({ length: run.size }, (_, i): Cell[] => [
      i === Math.floor((run.size - 1) / 2) ? { text: String(run.calls).padStart(digits), color: run.color } : { text: ' '.repeat(digits) },
      { text: ' ' },
      { text: '▌', color: run.color },
    ]),
  )
  const beside = bar.map((cells, r) => cellsLine([...cells, ...(list[r] ? [{ text: ' '.repeat(BAR_GAP) }, ...list[r]!.cells!] : [])]))

  return [...header, blank(), ...beside]
}

/** The current turn's time, or the last one's, at the right edge; nothing before the first turn. */
const turnRow = (ctx: GroupContext): Line[] => {
  const { stats } = ctx
  const turn =
    stats.turnStartedAt !== undefined
      ? `turn ${formatClock(ctx.now - stats.turnStartedAt)}`
      : stats.lastTurnMs !== undefined
        ? `last ${formatClock(stats.lastTurnMs)}`
        : ''

  return turn ? wrapParts([turn], ctx.columns).map(text => ({ text: flushRight(text, ctx.columns), dimColor: true })) : []
}

/** The model by its short name and how hard it thinks, as pips. */
const modelRow = (ctx: GroupContext): Line[] => {
  const { stats } = ctx
  const model = stats.model ?? stats.stepModel
  if (!model) return []

  return rows(
    [{ text: modelName(model) }, ...(stats.effort ? [{ text: ' ' }, ...effortCells(stats.effort)] : [])],
    ctx.columns,
    ctx.budget,
  )
}

export const session: Group = {
  id: 'session',
  label: 'Claude',
  priority: 1,
  heading: (ctx: GroupContext): Line | undefined => (ctx.update ? versionLine(ctx.update, ctx.columns) : undefined),
  lines: (ctx: GroupContext): Line[] => {
    const { usage, stats } = ctx
    const model = modelRow(ctx)
    // The cost, the tools and the turn are three blocks, each set apart from the next by a faint rule.
    const facts = [costRow(ctx), toolsBlock(ctx), turnRow(ctx)]
      .filter(block => block.length > 0)
      .flatMap((block, i) => (i > 0 ? [softRule(ctx.columns), ...block] : block))

    return [
      ...usageLines(usage && { ...usage, categories: stats.categories }, ctx.columns, ctx.now),
      // A faint rule sets the bars apart from the session's facts.
      ...(usage && facts.length > 0 ? [softRule(ctx.columns)] : []),
      ...facts,
      ...(model.length > 0 ? [softRule(ctx.columns), ...model] : []),
    ]
  },
  // In the strip the facts stand in one column, the tools in a block to its right, drawn as in the stacked band.
  strip: {
    min: 28,
    max: 40,
    lines: (ctx: GroupContext): Line[] => {
      const { usage, stats } = ctx
      const lines = compactUsageLines(usage && { ...usage, categories: stats.categories }, ctx.columns, ctx.now)
      if (!usage) return lines.slice(0, ctx.budget ?? Number.POSITIVE_INFINITY)

      return [...lines, ...costRow(ctx), ...modelRow(ctx)].slice(0, ctx.budget ?? Number.POSITIVE_INFINITY)
    },
    aside: {
      min: 16,
      max: 26,
      lines: (ctx: GroupContext): Line[] => (ctx.usage ? toolsBeside(ctx) : []),
    },
  },
}
