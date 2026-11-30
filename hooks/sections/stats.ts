// Small graphics for the Claude group: the model's name, the effort as pips, the tool calls as a stacked bar.
import type { Cell } from './usage'

const MODEL_ID = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{6,8})?$/

/** `claude-sonnet-5-5` is `Sonnet 5.5`; a name that is not an id is left as it is. */
export const modelName = (model: string): string => {
  const found = MODEL_ID.exec(model)
  if (!found) return model
  const [, family = '', major = '', minor] = found

  return `${family.charAt(0).toUpperCase()}${family.slice(1)} ${minor === undefined ? major : `${major}.${minor}`}`
}

const EFFORT_LEVELS = ['low', 'medium', 'high', 'xhigh', 'max']
const PIP_ON = '#4dd0e1'
const PIP_OFF = '#4a5568'

/** The effort as five pips filled up to its level, then its word; an unknown level is only the word. */
export const effortCells = (effort: string): Cell[] => {
  const level = EFFORT_LEVELS.indexOf(effort) + 1
  if (level === 0) return [{ text: effort, dimColor: true }]

  return [
    { text: '●'.repeat(level), color: PIP_ON },
    ...(level < EFFORT_LEVELS.length ? [{ text: '○'.repeat(EFFORT_LEVELS.length - level), color: PIP_OFF }] : []),
    { text: ` ${effort}`, dimColor: true },
  ]
}

/** How far back the record of tool call times looks. */
export const SPARK_SPAN_MS = 10 * 60_000

/** `mcp__server__mem_save` is `mem_save`: the tool's own name without the server in front of it. */
export const shortToolName = (tool: string): string => (tool.startsWith('mcp__') ? (tool.split('__').pop() ?? tool) : tool)

/** The tools used this session, the most used first, ties by name; the same short name adds up. */
export const toolRanking = (counts: Record<string, number>): { name: string; count: number }[] => {
  const merged = new Map<string, number>()
  for (const [tool, count] of Object.entries(counts)) {
    merged.set(shortToolName(tool), (merged.get(shortToolName(tool)) ?? 0) + count)
  }

  return [...merged]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

const WORDS = /[_\-. ]+|(?<=[a-z0-9])(?=[A-Z])/

/**
 * The names of the tools cut to `width` cells, each one still told from the others. A name that is cut to something
 * another name is cut to as well is shortened in a way that keeps what tells them apart: the words they all start with
 * (`mem_` in `mem_context` and `mem_current`) shrink to their initial, and what follows is cut to the width
 * (`m_con`, `m_cur`). Where even that leaves two names equal, the last cell is a number.
 */
export const shortNames = (names: string[], width: number): Map<string, string> => {
  const out = new Map(names.map(name => [name, name.slice(0, width)]))
  const groups = (): string[][] => {
    const by = new Map<string, string[]>()
    for (const [name, short] of out) by.set(short, [...(by.get(short) ?? []), name])

    return [...by.values()].filter(group => group.length > 1)
  }

  const split = (name: string): string[] => name.split(WORDS).filter(word => word !== '')
  for (const group of groups()) {
    const words = group.map(split)
    const limit = Math.min(...words.map(list => list.length)) - 1
    let common = 0
    while (common < limit && words.every(list => list[common] === words[0]![common])) common += 1
    if (common === 0) continue
    // The whole family (every name that starts with those words) is shortened alike, so the list reads the same way.
    const start = words[0]!.slice(0, common)
    for (const name of names) {
      const list = split(name)
      if (list.length <= common || !start.every((word, i) => list[i] === word)) continue
      const head = start.map(word => word.charAt(0)).join('')
      out.set(name, `${head}_${list.slice(common).join('_')}`.slice(0, width))
    }
  }

  for (const group of groups()) {
    group.forEach((name, i) => out.set(name, `${name.slice(0, Math.max(1, width - 1))}${i + 1}`.slice(0, width)))
  }

  return out
}

/**
 * The bar every gauge of the band is drawn with, `width` cells long: `▬` where it is full, `╸` for a half cell and the
 * thin `─` for the rest.
 */
export const thinBar = (fraction: number, width: number): { fill: string; track: string } => {
  const halves = Math.round(Math.min(1, Math.max(0, fraction)) * width * 2)
  const full = Math.floor(halves / 2)
  const half = halves % 2 === 1

  return { fill: '▬'.repeat(full) + (half ? '╸' : ''), track: '─'.repeat(Math.max(0, width - full - (half ? 1 : 0))) }
}

/** The colour of each slice of the radial chart, the busiest tool's first; the list of tools wears the same ones. */
export const RING_COLORS = ['#4dd0e1', '#68d391', '#b794f4', '#ecc94b', '#63b3ed', '#f687b3']

/** The colour of the tools that have no slice of their own, in the chart and in the list. */
export const OTHER_COLOR = '#718096'

/**
 * How many tools get a slice of their own in a stacked bar `cells` cells long, out of `total` tools used: one for each
 * colour. Where more tools were used than that, the last cell run is the grey one of the rest, so it takes a cell too.
 */
export const slicesFor = (total: number, cells: number): number => {
  if (cells < 2) return 0
  const room = Math.min(RING_COLORS.length, cells)

  return total <= room ? total : Math.min(RING_COLORS.length, cells - 1)
}

/** A run of a stacked bar: `size` cells of one colour. */
export type StackRun = { size: number; color: string; calls: number }

/**
 * The tools as one stacked bar `cells` cells long, in whole cells: each tool a run as long as its share of all the
 * calls, the busiest first, the tools past the colours sharing a last grey run. Each run also says how many `calls` it stands for. `counts` are the calls of each tool,
 * the most used first. Every run has at least one cell, so a tool with few calls still shows; the rest of the cells
 * go by the largest remainder, so the runs always add up to `cells`.
 */
export const toolStack = (counts: number[], cells: number): StackRun[] => {
  const named = slicesFor(counts.length, cells)
  const total = counts.reduce((sum, count) => sum + count, 0)
  if (named === 0 || total <= 0) return []

  const rest = counts.slice(named).reduce((sum, count) => sum + count, 0)
  const calls = [...counts.slice(0, named), ...(rest > 0 ? [rest] : [])]
  const exact = calls.map(count => (count / total) * cells)
  const sizes = exact.map(size => Math.max(1, Math.floor(size)))

  let spare = cells - sizes.reduce((sum, size) => sum + size, 0)
  while (spare !== 0) {
    const order = sizes
      .map((size, i) => ({ i, gap: exact[i]! - size }))
      .filter(slice => spare > 0 || sizes[slice.i]! > 1)
      .sort((a, b) => (spare > 0 ? b.gap - a.gap : a.gap - b.gap))
    const pick = order[0]
    if (!pick) break
    sizes[pick.i] = sizes[pick.i]! + Math.sign(spare)
    spare -= Math.sign(spare)
  }

  return sizes.map((size, i) => ({ size, calls: calls[i]!, color: RING_COLORS[i] && i < named ? RING_COLORS[i]! : OTHER_COLOR }))
}

/** The stacked bar lying down, `cells` across: a `▬` run for each tool, in its colour. */
export const toolStackAcross = (counts: number[], cells: number): Cell[] =>
  toolStack(counts, cells).map(run => ({ text: '▬'.repeat(run.size), color: run.color }))

/** The stacked bar standing up, `cells` tall: one `▌` cell for each row, in the colour of the tool that owns it. */
export const toolStackDown = (counts: number[], cells: number): Cell[] =>
  toolStack(counts, cells).flatMap(run => Array.from({ length: run.size }, () => ({ text: '▌', color: run.color })))
