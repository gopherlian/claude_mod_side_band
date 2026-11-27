// The strip: where the pane is not docked, the groups stand side by side, left to right, each as a compact column.
import { SOFT_RULE_COLOR, blank, titledRule } from '../sections/usage'
import type { Cell, Line } from '../sections/usage'
import { groups } from './index'
import type { Group, GroupContext, Strip } from './types'

/** Cells between two columns: a space, the faint bar, a space. */
export const STRIP_GAP = 3

/** What a column's rows are drawn with; between two columns this goes on every row. */
const SEPARATOR: Cell[] = [{ text: ' ' }, { text: '┊', color: SOFT_RULE_COLOR }, { text: ' ' }]

/**
 * `line` as cells exactly `width` across: cut where it is wider (each run keeps
 * its colour), padded with spaces where it is narrower, and centred where it
 * says so.
 */
export const cellsOf = (line: Line, width: number): Cell[] => {
  if (width <= 0) return []

  const runs: Cell[] = line.cells ?? [{ text: line.text, color: line.color, dimColor: line.dimColor }]
  const cut: Cell[] = []
  let used = 0
  for (const run of runs) {
    if (used >= width) break
    const text = run.text.slice(0, width - used)
    if (text !== '') cut.push(text === run.text ? run : { ...run, text })
    used += text.length
  }

  const free = width - used
  const left = line.align === 'center' ? Math.floor(free / 2) : 0

  return [
    ...(left > 0 ? [{ text: ' '.repeat(left) }] : []),
    ...cut,
    ...(free - left > 0 ? [{ text: ' '.repeat(free - left) }] : []),
  ]
}

/** Cells between a column's rows and the block to their right. */
export const ASIDE_GAP = 2

type Span = { min: number; max: number }

/** The width each block takes: its least, then what is left shared one cell at a time, up to each one's most. */
const widthsOf = (forms: Span[], total: number, gap = STRIP_GAP): number[] => {
  const widths = forms.map(form => form.min)
  let spare = total - (widths.reduce((sum, w) => sum + w, 0) + gap * (forms.length - 1))
  for (let grew = true; spare > 0 && grew; ) {
    grew = false
    forms.forEach((form, i) => {
      if (spare > 0 && (widths[i] ?? 0) < form.max) {
        widths[i] = (widths[i] ?? 0) + 1
        spare -= 1
        grew = true
      }
    })
  }

  return widths
}

/**
 * The lines to draw in `rows` rows, `ctx.columns` cells across: every group
 * that has a compact form and something to show, side by side in the order of
 * `all`, each under the rule that names it (the first has none: its frame is
 * its head) and a faint bar between them. A group that is `under` another
 * shown group is drawn in that group's column, below it, under its own rule;
 * a group's `aside` is drawn to the right of its rows. Where the columns do not
 * all fit across, the group with the highest priority number goes, whole, the
 * first never. A column is cut at the bottom to the rows it has. After the
 * columns, the credit, after a blank row, if all of it fits.
 */
export const arrangeStrip = (ctx: GroupContext, rows: number, all: Group[] = groups, credit: Line[] = []): Line[] => {
  const forms = (group: Group): Strip => group.strip!
  const titled = (group: Group) => (group.label === undefined ? 0 : 1)
  const body = (group: Group, columns: number, budget = Math.max(1, rows - titled(group))) =>
    forms(group).lines({ ...ctx, columns, budget })
  const asideOf = (group: Group) => {
    const aside = forms(group).aside
    const room = Math.max(1, rows - titled(group))

    return aside && aside.lines({ ...ctx, columns: aside.min, budget: room }).length > 0 ? aside : undefined
  }
  /** What a column asks of the width: its rows, and its aside beside them. */
  const spanOf = (group: Group): Span => {
    const form = forms(group)
    const aside = asideOf(group)

    return aside ? { min: form.min + ASIDE_GAP + aside.min, max: form.max + ASIDE_GAP + aside.max } : form
  }

  let shown = all.filter(group => group.strip && body(group, forms(group).min).length > 0)
  const leaders = (items: Group[]) =>
    items.filter(group => !(forms(group).under && items.some(other => other.id === forms(group).under)))
  const needs = (items: Group[]) => items.reduce((sum, g) => sum + spanOf(g).min, 0) + STRIP_GAP * (items.length - 1)
  while (leaders(shown).length > 1 && needs(leaders(shown)) > ctx.columns) {
    const worst = leaders(shown).reduce((a, b) => (b.priority > a.priority ? b : a))
    shown = shown.filter(group => group !== worst)
  }
  if (shown.length === 0) return []

  const heads = leaders(shown)
  const spans = heads.map(spanOf)
  const widths = heads.length === 1 ? [Math.min(ctx.columns, spans[0]!.max)] : widthsOf(spans, ctx.columns)
  const rule = (group: Group, width: number): Line => cellsLine(cellsOf(titledRule(group.label!, width), width))

  const columns = heads.map((group, i) => {
    const width = widths[i] ?? 0
    const below = shown.filter(other => forms(other).under === group.id)
    const aside = asideOf(group)
    const hasAside = aside !== undefined && width >= forms(group).min + ASIDE_GAP + aside.min
    const [rowsWidth, asideWidth] = hasAside ? widthsOf([forms(group), aside], width, ASIDE_GAP) : [width, 0]

    // What is stacked below is drawn first, so the group above it keeps the rows that are left.
    const stacked = below.flatMap(other => [rule(other, width), ...body(other, width)])
    const head = body(group, rowsWidth!, Math.max(1, rows - titled(group) - stacked.length))
    const side = hasAside ? aside!.lines({ ...ctx, columns: asideWidth!, budget: Math.max(1, rows - titled(group)) }) : []
    const height = Math.max(head.length, side.length)
    const split = Array.from({ length: height }, (_, r) =>
      cellsLine([
        ...cellsOf(head[r] ?? { text: '' }, rowsWidth!),
        ...(hasAside ? [{ text: ' '.repeat(ASIDE_GAP) }, ...cellsOf(side[r] ?? { text: '' }, asideWidth!)] : []),
      ]),
    )

    return [...(group.label === undefined ? [] : [rule(group, width)]), ...split, ...stacked].slice(0, rows)
  })

  const height = Math.max(...columns.map(column => column.length))
  const out: Line[] = Array.from({ length: height }, (_, r) => {
    const cells = columns.flatMap((column, i) => [
      ...(i > 0 ? SEPARATOR : []),
      ...cellsOf(column[r] ?? { text: '' }, widths[i] ?? 0),
    ])

    return cellsLine(cells)
  })

  if (credit.length > 0 && rows - out.length >= credit.length + 1) out.push(blank(), ...credit)

  return out
}

const cellsLine = (cells: Cell[]): Line => ({ text: cells.map(cell => cell.text).join(''), cells })
