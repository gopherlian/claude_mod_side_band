// What the band knows of the GentleAI harness: which step of its workflow the session is on, what is running, and how
// far the feature document has got. Everything here is a plain function of what the engine reports.

/** The steps of the SDD workflow, in order. */
export const SDD_STEPS = ['explore', 'propose', 'spec', 'design', 'tasks', 'apply', 'verify', 'archive']

const ODD_EXPLORE: Step = { flow: 'ODD', name: 'explore' }

/** A step of a workflow; `index` (1-based) and `of` only for a workflow that has an order. */
export type Step = { flow: string; name: string; index?: number; of?: number }

/** What the harness is doing, as far as the engine tells. */
export type HarnessState = {
  /** Subagents running now, oldest first. */
  running: { type: string; description: string }[]
  /** The step of the last subagent that belonged to a known workflow. */
  step?: Step
  /** The checklist of the project's feature document. */
  tasks?: { done: number; total: number; next?: string }
}

/** The step a subagent type belongs to; none for a type outside the harness's workflows. */
export const stepOf = (subagentType: string): Step | undefined => {
  const sdd = /^sdd-(.+)$/.exec(subagentType)
  if (sdd) {
    const name = sdd[1] ?? ''
    const at = SDD_STEPS.indexOf(name)

    return at < 0 ? { flow: 'SDD', name } : { flow: 'SDD', name, index: at + 1, of: SDD_STEPS.length }
  }
  if (/^jd-judge/.test(subagentType)) return { flow: 'judgment day', name: 'judging' }
  if (subagentType === 'jd-fix-agent') return { flow: 'judgment day', name: 'fixing' }
  const review = /^review-(.+)$/.exec(subagentType)
  if (review) return { flow: 'review', name: review[1] ?? '' }

  return undefined
}

/** A subagent starts: it is listed as running and, if it belongs to a workflow, sets the step. */
export const startAgent = (state: HarnessState, type: string, description: string): HarnessState => ({
  ...state,
  running: [...state.running, { type, description }],
  step: stepOf(type) ?? (type === 'Explore' && state.step?.flow !== 'SDD' ? ODD_EXPLORE : state.step),
})

/** A subagent ends: the oldest one of its type stops being listed. */
export const endAgent = (state: HarnessState, type: string): HarnessState => {
  const at = state.running.findIndex(agent => agent.type === type)

  return at < 0 ? state : { ...state, running: state.running.filter((_, i) => i !== at) }
}

/** The cells of a markdown table row. */
const cells = (row: string): string[] => row.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim())

/** A task is done when its row holds a commit (a hash under `Commit`) or says it was merged. */
const doneRow = (row: string[], commitAt: number, statusAt: number): boolean =>
  /\b[0-9a-f]{7,40}\b/.test(row[commitAt] ?? '') || /\bmerged\b/i.test(row[statusAt] ?? '')

/**
 * The tasks under `## Tasks` of a feature document: how many are done, and the first that is not. A task is a
 * checkbox line, or a row of a table whose first cell is its id (`T3`): its name is the id, the specs and the route.
 */
export const parseTasks = (text: string): HarnessState['tasks'] => {
  const section = /^## Tasks\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text)?.[1] ?? ''
  const items = [...section.matchAll(/^\s*- \[( |x|X)\] (.+)$/gm)]
  if (items.length > 0) {
    const open = items.find(item => item[1] === ' ')

    return {
      done: items.filter(item => item[1] !== ' ').length,
      total: items.length,
      next: open?.[2]?.replace(/\s+—\s+commit:.*$/, '').trim(),
    }
  }

  const rows = section.split('\n').filter(line => line.trim().startsWith('|')).map(cells)
  const header = rows.find(row => row.some(cell => /^commit$/i.test(cell))) ?? []
  const column = (name: RegExp, fallback: number): number => {
    const at = header.findIndex(cell => name.test(cell))

    return at < 0 ? fallback : at
  }
  const commitAt = column(/^commit$/i, -1)
  const statusAt = column(/^status$/i, -1)
  const specsAt = column(/^specs?$/i, -1)
  const routeAt = column(/^route$/i, -1)
  const tasks = rows.filter(row => /^T\d+$/i.test(row[0] ?? ''))
  if (tasks.length === 0) return undefined

  const open = tasks.find(row => !doneRow(row, commitAt, statusAt))
  const name = (row: string[]): string =>
    [row[0], specsAt < 0 ? '' : row[specsAt], routeAt < 0 ? '' : row[routeAt]].filter(Boolean).join(' ')

  return {
    done: tasks.filter(row => doneRow(row, commitAt, statusAt)).length,
    total: tasks.length,
    next: open && name(open),
  }
}

/** The feature document in hand puts a session that has no other workflow step on ODD: implementing, then closing. */
export const withDocument = (state: HarnessState, tasks: HarnessState['tasks']): HarnessState => {
  if (!tasks || (state.step && state.step.flow !== 'ODD')) return { ...state, tasks }

  return { ...state, tasks, step: { flow: 'ODD', name: tasks.done < tasks.total ? 'implement' : 'close' } }
}

/** The newest feature document among the entries of `odd/tasks`. */
export const newestDocument = (entries: { name: string; kind: string; mtimeMs: number }[]): string | undefined =>
  entries
    .filter(entry => entry.kind === 'file' && entry.name.endsWith('.md'))
    .sort((a, b) => b.mtimeMs - a.mtimeMs)[0]?.name
