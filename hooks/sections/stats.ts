// Small graphics for the Claude group: the model's name, the effort as pips, the tool calls as a radial chart.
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

/** A slice is never narrower than this share of the turn, so a tool with few calls still shows. */
const MIN_SLICE = 0.05

/** The dots of a braille cell: `[column][row]`, as the bits of its character. */
const DOT_BITS = [
  [0x01, 0x02, 0x04, 0x40],
  [0x08, 0x10, 0x20, 0x80],
]

/** How many tools get a slice of their own in a radial chart `rows` rows tall: one for each colour. */
export const slicesFor = (rows: number): number => (rows >= 2 ? RING_COLORS.length : 0)

/**
 * The tools as one ring cut in slices, in a braille canvas `rows` rows tall and `2 * rows` cells wide (a cell is twice
 * as tall as it is wide and holds 2 x 4 dots, so the dots are square and the chart is round). From the top, clockwise,
 * each tool has a slice as wide as its share of all the calls, the busiest first; the tools past the colours share a
 * last grey slice. `counts` are the calls of each tool, the most used first. A cell shows the colour of the slice that
 * has most dots in it.
 */
export const toolRadial = (counts: number[], rows: number): Cell[][] => {
  const total = counts.reduce((sum, count) => sum + count, 0)
  const named = Math.min(counts.length, slicesFor(rows))
  if (named === 0 || total <= 0) return []

  const shares = counts.slice(0, named).map(count => Math.max(MIN_SLICE, count / total))
  const others = counts.slice(named).reduce((sum, count) => sum + count, 0)
  if (others > 0) shares.push(Math.max(MIN_SLICE, others / total))
  const sum = shares.reduce((acc, share) => acc + share, 0)
  const ends = shares.map((_, i) => shares.slice(0, i + 1).reduce((acc, share) => acc + share, 0) / sum)

  const centre = rows * 2 - 0.5
  const thickness = Math.max(2, Math.round(centre * 0.36))

  return Array.from({ length: rows }, (_, row) => {
    const cells: Cell[] = []
    for (let col = 0; col < rows * 2; col += 1) {
      let mask = 0
      const dots = Array<number>(shares.length).fill(0)
      for (let dx = 0; dx < 2; dx += 1) {
        for (let dy = 0; dy < 4; dy += 1) {
          const x = col * 2 + dx - centre
          const y = row * 4 + dy - centre
          const distance = Math.hypot(x, y)
          if (distance > centre || distance < centre - thickness) continue
          const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1
          const slice = Math.min(shares.length - 1, ends.findIndex(end => turn < end))
          mask |= DOT_BITS[dx]?.[dy] ?? 0
          dots[slice] = (dots[slice] ?? 0) + 1
        }
      }
      const best = dots.indexOf(Math.max(...dots))
      cells.push(mask === 0 ? { text: '\u2800' } : { text: String.fromCharCode(0x2800 + mask), color: RING_COLORS[best] ?? OTHER_COLOR })
    }

    return cells
  })
}
