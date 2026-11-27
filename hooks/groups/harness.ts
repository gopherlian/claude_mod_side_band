// The GentleAI harness: which step of its workflow the session is on, what is running, how far the feature has got.
// Shown only where the harness is installed.
import { SDD_STEPS } from '../harness'
import type { HarnessState, Step } from '../harness'
import { RESOURCE_COLORS } from '../sections/palette'
import { thinBar } from '../sections/stats'
import { wrap } from '../sections/wrap'
import type { Cell, Line } from '../sections/usage'
import type { Group, GroupContext } from './types'

const PIP_ON = '#4dd0e1'
const PIP_OFF = '#4a5568'
const TASKS_COLOR = RESOURCE_COLORS.cpu
const LABEL_WIDTH = 6

/** In the strip (`cut`) a row that is too wide keeps its colours: the column cuts it where it ends. */
const joined = (cells: Cell[], columns: number, cut = false): Line => {
  const text = cells.map(cell => cell.text).join('')

  return cut || text.length <= columns ? { text, cells } : { text: text.slice(0, columns), dimColor: true }
}

/** The step: pips filled up to its place in an ordered workflow, then `n/of` and its name; else the flow and the name. */
/** With no step yet, the pips are all empty and a dash stands where the name would be. */
const stepRow = (step: Step | undefined, columns: number, cut: boolean): Line => {
  const label: Cell = { text: 'Step'.padEnd(LABEL_WIDTH), dimColor: true }
  if (!step) {
    return joined([label, { text: '○'.repeat(SDD_STEPS.length), color: PIP_OFF }, { text: ' -', dimColor: true }], columns, cut)
  }
  if (step.index === undefined || step.of === undefined) {
    return joined([label, { text: `${step.flow} · ${step.name}` }], columns, cut)
  }

  return joined(
    [
      label,
      { text: '●'.repeat(step.index), color: PIP_ON },
      { text: '○'.repeat(step.of - step.index), color: PIP_OFF },
      { text: ` ${step.index}/${step.of} ${step.name}` },
    ],
    columns,
    cut,
  )
}

/** The text of `Now` over as many rows as it takes: the first after the label, the rest under the text. */
const wrapped = (marker: Cell, text: string, tail: string, columns: number, dim: boolean, cut: boolean): Line[] => {
  const indent = LABEL_WIDTH + marker.text.length
  // In the strip the text stays on one row and is cut where the column ends.
  const parts = cut ? [text] : wrap(text, Math.max(1, columns - indent))
  const last = parts.length - 1

  return parts.map((part, i) =>
    joined(
      [
        i === 0 ? { text: 'Now'.padEnd(LABEL_WIDTH), dimColor: true } : { text: ' '.repeat(LABEL_WIDTH) },
        i === 0 ? marker : { text: ' '.repeat(marker.text.length) },
        { text: part, dimColor: dim },
        ...(i === last && tail ? [{ text: tail, dimColor: true }] : []),
      ],
      columns,
      cut,
    ),
  )
}

/** What is running now, whole over as many rows as it needs: the oldest agent's task, `+N` for the others. Else the
 * next task, else `-`. */
const nowRows = (state: HarnessState, columns: number, cut: boolean): Line[] => {
  const [first] = state.running
  if (first) {
    const many = state.running.length > 1 ? ` +${state.running.length - 1}` : ''

    return wrapped({ text: '▸ ', color: PIP_ON }, first.description || first.type, many, columns, false, cut)
  }
  const next = state.tasks?.next
  if (next) return wrapped({ text: '· ', dimColor: true }, next, '', columns, true, cut)

  return [joined([{ text: 'Now'.padEnd(LABEL_WIDTH), dimColor: true }, { text: '-', dimColor: true }], columns, cut)]
}

/**
 * The feature document's checklist: a bar and `done/total`. With no checklist, or one that is all done, there is no
 * work in hand: the bar is empty and the count is `-/-`.
 */
const tasksRow = (state: HarnessState, columns: number, cut: boolean): Line[] => {
  const open = state.tasks && state.tasks.done < state.tasks.total ? state.tasks : undefined
  const count = open ? ` ${open.done}/${open.total}` : ' -/-'
  const width = columns - LABEL_WIDTH - count.length
  const { fill, track } = thinBar(open ? open.done / open.total : 0, width)

  return [
    joined(
      [
        { text: 'Tasks'.padEnd(LABEL_WIDTH), dimColor: true },
        ...(width >= 4 ? [{ text: fill, color: TASKS_COLOR }, { text: track, color: PIP_OFF }] : []),
        { text: count, dimColor: !open },
      ],
      columns,
      cut,
    ),
  ]
}

const rows = (ctx: GroupContext): Line[] => {
  const { harness } = ctx
  if (!harness) return []

  const cut = ctx.budget !== undefined

  return [stepRow(harness.step, ctx.columns, cut), ...nowRows(harness, ctx.columns, cut), ...tasksRow(harness, ctx.columns, cut)]
}

export const harness: Group = {
  id: 'harness',
  label: 'GentleAI',
  priority: 4,
  lines: rows,
  // In the strip it is the width of the Project column it shares: what does not fit is cut where the column ends.
  strip: { min: 24, max: 24, lines: ctx => rows(ctx).slice(0, ctx.budget ?? Number.POSITIVE_INFINITY) },
}
