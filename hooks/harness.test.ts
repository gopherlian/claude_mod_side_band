import { expect, test } from 'claude-code/testing'

import { endAgent, newestDocument, parseTasks, startAgent, stepOf, withDocument } from './harness'
import type { HarnessState } from './harness'

test('an SDD subagent is a step of eight, in order; a name outside the order has no number', () => {
  expect(stepOf('sdd-explore')).toEqual({ flow: 'SDD', name: 'explore', index: 1, of: 8 })
  expect(stepOf('sdd-apply')).toEqual({ flow: 'SDD', name: 'apply', index: 6, of: 8 })
  expect(stepOf('sdd-archive')).toMatchObject({ index: 8 })
  expect(stepOf('sdd-research')).toEqual({ flow: 'SDD', name: 'research' })
})

test('the judges, the fixer and the review lenses are steps of their own flows; other agents are none', () => {
  expect(stepOf('jd-judge-a')).toEqual({ flow: 'judgment day', name: 'judging' })
  expect(stepOf('jd-fix-agent')).toEqual({ flow: 'judgment day', name: 'fixing' })
  expect(stepOf('review-risk')).toEqual({ flow: 'review', name: 'risk' })
  expect(stepOf('Explore')).toBeUndefined()
})

test('an agent is running from its start to its end, and the step stays after it ends', () => {
  const idle: HarnessState = { running: [] }
  const busy = startAgent(startAgent(idle, 'sdd-spec', 'write the spec'), 'Explore', 'map the code')

  expect(busy.running.map(agent => agent.type)).toEqual(['sdd-spec', 'Explore'])
  expect(busy.step).toMatchObject({ name: 'spec' })

  const done = endAgent(busy, 'sdd-spec')
  expect(done.running).toEqual([{ type: 'Explore', description: 'map the code' }])
  expect(done.step).toMatchObject({ name: 'spec' })
  expect(endAgent(done, 'nobody')).toBe(done)
})

const DOC = `# Feature
Branch: main

## Specs
S1 "- [ ] not a task"

## Tasks
- [x] T1 S1 inline: first — commit: 17a6e0a
- [ ] T2 S2 inline: second — commit: pending
- [ ] T3 S3 delegated: third

## Log
- [ ] not a task either
`

test('the tasks of a feature document are counted, and the first open one is named without its commit', () => {
  expect(parseTasks(DOC)).toEqual({ done: 1, total: 3, next: 'T2 S2 inline: second' })
  expect(parseTasks('# nothing\n## Tasks\n\n## Log\n')).toBeUndefined()
  expect(parseTasks('- [ ] outside any section')).toBeUndefined()
  expect(parseTasks('## Tasks\n- [x] T1 done')).toEqual({ done: 1, total: 1, next: undefined })
})

test('the newest markdown file is the feature in hand', () => {
  expect(
    newestDocument([
      { name: 'old.md', kind: 'file', mtimeMs: 1 },
      { name: 'new.md', kind: 'file', mtimeMs: 9 },
      { name: 'newer.txt', kind: 'file', mtimeMs: 99 },
      { name: 'dir.md', kind: 'dir', mtimeMs: 99 },
    ]),
  ).toBe('new.md')
  expect(newestDocument([])).toBeUndefined()
})

const TABLE = `## Tasks

Intro line.

| ID | Issue | Specs | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | #1 | S1 S4 | inline | GREEN 3 passed | 789cc0af |
| T2 | #2 | S2 | delegated | MERGED into main | — |
| T3 | #3 | S3 | inline | RED | pending |
| T4 | #4 | S5 | inline | | |

T1 and T2 are disjoint.

## Log
| T9 | not | a | task | here | abc1234 |
`

test('the rows of a task table are tasks; one is done with a commit hash or a merge, the next is named', () => {
  expect(parseTasks(TABLE)).toEqual({ done: 2, total: 4, next: 'T3 S3 inline' })
  expect(parseTasks('## Tasks\n| ID | Commit |\n|---|---|\n| T1 | 17a6e0a |\n')).toEqual({
    done: 1,
    total: 1,
    next: undefined,
  })
  expect(parseTasks('## Tasks\n| Note |\n|---|\n| nothing |\n')).toBeUndefined()
})

test('an Explore agent is the ODD explore step, but never replaces a step of SDD', () => {
  const idle: HarnessState = { running: [] }
  expect(startAgent(idle, 'Explore', 'map').step).toEqual({ flow: 'ODD', name: 'explore' })
  expect(startAgent(startAgent(idle, 'sdd-apply', 'x'), 'Explore', 'map').step).toMatchObject({ flow: 'SDD', name: 'apply' })
  expect(startAgent(startAgent(idle, 'review-risk', 'x'), 'Explore', 'map').step).toMatchObject({ flow: 'ODD' })
})

test('a feature document with open tasks is ODD implementing, all done is closing; another flow keeps its step', () => {
  const idle: HarnessState = { running: [] }
  expect(withDocument(idle, { done: 1, total: 3 }).step).toEqual({ flow: 'ODD', name: 'implement' })
  expect(withDocument(idle, { done: 3, total: 3 }).step).toEqual({ flow: 'ODD', name: 'close' })
  expect(withDocument(idle, undefined).step).toBeUndefined()
  const sdd = startAgent(idle, 'sdd-spec', 'x')
  expect(withDocument(sdd, { done: 0, total: 2 }).step).toMatchObject({ flow: 'SDD', name: 'spec' })
})
