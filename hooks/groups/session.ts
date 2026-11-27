// The Claude session: context, plan windows, time, cost, tools, turn, model.
import { formatClock, formatDuration } from '../format'
import { OTHER_COLOR, RING_COLORS, effortCells, modelName, shortToolName, slicesFor, thinBar, toolRadial, toolRanking } from '../sections/stats'
import { RESOURCE_COLORS } from '../sections/palette'
import { blank, compactUsageLines, softRule, usageLines } from '../sections/usage'
import type { Cell, Line } from '../sections/usage'
import { flushRight, wrapCells, wrapParts } from '../sections/wrap'
import { versionLine } from '../update'
import type { Group, GroupContext } from './types'

/** The cost stands out in green, the lighter shade of the CPU bar. */
const COST_COLOR = '#68d391'
/** The tools take the green of the CPU bar. */
const SPARK_COLOR = RESOURCE_COLORS.cpu
/** The unfilled part of a thin bar. */
const TRACK_COLOR = '#4a5568'
/** The radial chart of the tools is at most this many rows tall (and as many cells wide, twice over). */
const CHART_ROWS = 6
/** Cells between the radial chart and the list of tools beside it, in the strip. */
const CHART_GAP = 3

const joined = (cells: Cell[]): Line => ({ text: cells.map(cell => cell.text).join(''), cells })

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

/** At most this many tools get a row of their own; the rest are counted in one more. */
const TOOL_ROWS = 6
const NAME_WIDTH = 12
/** In two columns a tool's name is cut at this many cells, so the bars keep some length. */
const NAME_WIDTH_PAIRED = 9
/** A column of the list is at least this many cells wide, or the list stays in one. */
const COLUMN_MIN = 18
/** Cells between the two columns of the list. */
const COLUMN_GAP = 2

/**
 * One row per tool used, the most used first, like a process list: its name, a bar as long as its calls next to the
 * busiest tool's, and the count. The tool running now has a `▸` and its name lit; the others are dim.
 * `rings` of the tools wear the colour of their slice in the radial chart. `rowsLeft` caps the rows; what does not fit is counted in a last `+N more` row.
 */
const toolListRows = (ctx: GroupContext, rowsLeft: number, rings = 0, part?: { from: number; last: boolean }): Line[] => {
  const all = toolRanking(ctx.stats.toolCounts ?? {})
  const from = part?.from ?? 0
  const ranking = all.slice(from)
  if (ranking.length === 0 || rowsLeft < 1) return []

  const cap = part ? rowsLeft : Math.min(TOOL_ROWS, rowsLeft)
  const more = (part ? part.last : true) && ranking.length > cap && cap > 1
  const listed = more ? cap - 1 : Math.min(cap, ranking.length)
  const rest = ranking.length - listed
  const busiest = all[0]?.count ?? 1
  const name = Math.min(part ? NAME_WIDTH_PAIRED : NAME_WIDTH, Math.max(...ranking.slice(0, listed).map(tool => tool.name.length)))
  const digits = String(busiest).length
  const barWidth = ctx.columns - 2 - name - 1 - 1 - digits
  if (barWidth < 4) return []
  const running = ctx.stats.runningTool && shortToolName(ctx.stats.runningTool)

  const lines = ranking.slice(0, listed).map((tool, i) => {
    const { fill, track } = thinBar(tool.count / busiest, barWidth)
    // A tool that has a slice wears its colour: a dot (a `▸` while it runs) and its bar.
    const rank = from + i
    const color = rank < rings ? RING_COLORS[rank] : OTHER_COLOR

    return joined([
      { text: tool.name === running ? '▸ ' : rank < rings ? '● ' : '  ', color },
      { text: tool.name.slice(0, name).padEnd(name), dimColor: tool.name !== running },
      { text: ` ${fill}`, color },
      { text: track, color: TRACK_COLOR },
      { text: ` ${String(tool.count).padStart(digits)}` },
    ])
  })

  return more ? [...lines, { text: `  +${rest} more`, dimColor: true }] : lines
}

/** `tools`, the calls so far and the tool running now, over the chart; on a narrow band it goes on a second row. */
const toolsHeader = (ctx: GroupContext): Line[] => {
  const { stats } = ctx
  const running = stats.runningTool ? ` ▸ ${shortToolName(stats.runningTool)}` : ''

  return rows(
    [{ text: 'tools ', dimColor: true }, { text: `${stats.toolCalls} calls` }, { text: running, dimColor: true }],
    ctx.columns,
    ctx.budget,
  )
}

/** The radial chart of the tools, `rows` rows tall: a line of coloured cells for each row. */
const radialLines = (ctx: GroupContext, rows: number, align?: 'center'): Line[] =>
  toolRadial(
    toolRanking(ctx.stats.toolCounts ?? {}).map(tool => tool.count),
    rows,
  ).map(cells => ({ text: cells.map(cell => cell.text).join(''), cells, align }))

/** How many tools the radial chart `rows` rows tall gives a slice: the list colours that many. */
const ringsOf = (ctx: GroupContext, rows: number): number =>
  Math.min(Object.keys(ctx.stats.toolCounts ?? {}).length > 0 ? toolRanking(ctx.stats.toolCounts ?? {}).length : 0, slicesFor(rows))

/** The list beside the chart in the stacked band is at least this many cells wide, or the list goes under it. */
const LIST_MIN = 18
/** Cells between the chart and the list in the stacked band. */
const STACKED_GAP = 1

/**
 * The tools in the stacked band: the header, then between two blank rows the radial chart at the left with the list
 * at its right (the chart as tall as the width leaves, centred beside the list); where the band is too narrow for both,
 * the chart is centred above the list.
 */
const toolsBlock = (ctx: GroupContext): Line[] => {
  const rows = Math.min(CHART_ROWS, Math.floor((ctx.columns - STACKED_GAP - LIST_MIN) / 2))
  if (rows >= 3 && Object.keys(ctx.stats.toolCounts ?? {}).length > 0) {
    const chart = radialLines(ctx, rows)
    const list = toolListRows({ ...ctx, columns: ctx.columns - rows * 2 - STACKED_GAP }, TOOL_ROWS, ringsOf(ctx, rows))
    const height = Math.max(rows, list.length)
    const top = Math.floor((height - rows) / 2)
    const blankChart: Line = { text: ' '.repeat(rows * 2), cells: [{ text: ' '.repeat(rows * 2) }] }
    const beside = Array.from({ length: height }, (_, r) => {
      const left = chart[r - top] ?? blankChart
      const cells = [...left.cells!, { text: ' '.repeat(STACKED_GAP) }, ...(list[r]?.cells ?? [{ text: list[r]?.text ?? '', dimColor: list[r]?.dimColor }])]

      return { text: cells.map(cell => cell.text).join(''), cells }
    })

    return [...toolsHeader(ctx), blank(), ...beside, blank()]
  }

  const wide = Math.min(CHART_ROWS, Math.floor(ctx.columns / 2))
  const chart = radialLines(ctx, wide, 'center')

  return [
    ...toolsHeader(ctx),
    ...(chart.length > 0 ? [blank(), ...chart, blank()] : []),
    ...toolListRows(ctx, TOOL_ROWS, chart.length > 0 ? ringsOf(ctx, wide) : 0),
  ]
}

/** Two columns of the list side by side, the first padded to `width` cells. */
const pairedRows = (left: Line[], right: Line[], width: number): Line[] =>
  left.map((line, r) => {
    const pad = width - line.text.length
    const cells = [...(line.cells ?? [{ text: line.text }]), { text: ' '.repeat(COLUMN_GAP + Math.max(0, pad)) }, ...(right[r]?.cells ?? [{ text: right[r]?.text ?? '' }])]

    return { text: cells.map(cell => cell.text).join(''), cells }
  })

/**
 * The tools in the strip: the header over the full width, then a blank row, the radial chart with the list at its right, both as
 * tall as the rows left. Where there are not three rows or the width is too narrow for both, the list goes under the
 * header alone.
 */
const toolsBeside = (ctx: GroupContext): Line[] => {
  const budget = ctx.budget ?? Number.POSITIVE_INFINITY
  const header = toolsHeader(ctx)
  const rows = Math.min(CHART_ROWS, budget - header.length - 1, Math.floor(ctx.columns / 4))
  const listWidth = ctx.columns - rows * 2 - CHART_GAP
  const chart = rows >= 3 && listWidth >= 16 ? radialLines(ctx, rows) : []
  if (chart.length === 0) return [...header, ...toolListRows(ctx, budget - header.length)].slice(0, budget)

  const rings = ringsOf(ctx, rows)
  const total = Object.keys(ctx.stats.toolCounts ?? {}).length
  const paired = total > rows && listWidth >= COLUMN_MIN * 2 + COLUMN_GAP
  const half = Math.floor((listWidth - COLUMN_GAP) / 2)
  const list = paired
    ? pairedRows(
        toolListRows({ ...ctx, columns: half }, rows, rings, { from: 0, last: false }),
        toolListRows({ ...ctx, columns: listWidth - COLUMN_GAP - half }, rows, rings, { from: rows, last: true }),
        half,
      )
    : toolListRows({ ...ctx, columns: listWidth }, rows, rings)
  const beside = chart.map((line, r) => {
    const cells = [...line.cells!, { text: ' '.repeat(CHART_GAP) }, ...(list[r]?.cells ?? [{ text: list[r]?.text ?? '', dimColor: list[r]?.dimColor }])]

    return { text: cells.map(cell => cell.text).join(''), cells }
  })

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
      min: 34,
      max: 56,
      lines: (ctx: GroupContext): Line[] => (ctx.usage ? toolsBeside(ctx) : []),
    },
  },
}
