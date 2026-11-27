// The machine: percent bars for CPU, GPU, memory and disk, then the network rates.
import { formatRate } from '../format'
import { compactMeter, meterLine, monitorLines, rateLine } from '../sections/monitor'
import { RESOURCE_TEXT_COLORS } from '../sections/palette'
import type { Resource } from '../sections/palette'
import { softRule } from '../sections/usage'
import type { Cell, Line } from '../sections/usage'
import { docker } from './docker'
import type { Group, GroupContext } from './types'

/** The resources that have a percent, in the order they are drawn: processors first, then memory and disk. */
const percents = (ctx: GroupContext): { label: string; percent: number; resource: Resource }[] => {
  const { hardware, system: s } = ctx
  const gpus = hardware?.gpus ?? []
  const npus = hardware?.npus ?? []

  return [
    ...(hardware?.cpu ? [{ label: 'CPU', percent: hardware.cpu.total, resource: 'cpu' as const }] : []),
    ...gpus.flatMap((gpu, i) => [
      { label: gpus.length > 1 ? `GPU${i}` : 'GPU', percent: gpu.util, resource: 'gpu' as const },
      ...(gpu.memUsedMb !== undefined && gpu.memTotalMb
        ? [{ label: gpus.length > 1 ? `VRAM${i}` : 'VRAM', percent: (gpu.memUsedMb / gpu.memTotalMb) * 100, resource: 'vram' as const }]
        : []),
    ]),
    ...npus.map((npu, i) => ({ label: npus.length > 1 ? `NPU${i}` : 'NPU', percent: npu.util, resource: 'npu' as const })),
    ...(s.ramPercent !== undefined ? [{ label: 'RAM', percent: s.ramPercent, resource: 'ram' as const }] : []),
    ...(s.swapPercent !== undefined ? [{ label: 'Swap', percent: s.swapPercent, resource: 'swap' as const }] : []),
    ...(s.diskPercent !== undefined ? [{ label: 'Disk', percent: s.diskPercent, resource: 'disk' as const }] : []),
  ]
}

const joined = (cells: Cell[]): Line => ({ text: cells.map(cell => cell.text).join(''), cells })

/** A column of the paired meters is at least this many cells wide, or the meters stay one to a row. */
const COLUMN_MIN = 15
/** Cells between the two columns of meters. */
const COLUMN_GAP = 2

/** The resources two to a row, in the order they are drawn, each as wide as half the band leaves. */
const pairedMeters = (ctx: GroupContext): Line[] => {
  const left = Math.floor((ctx.columns - COLUMN_GAP) / 2)
  const right = ctx.columns - COLUMN_GAP - left
  const meters = percents(ctx)

  return Array.from({ length: Math.ceil(meters.length / 2) }, (_, row) => {
    const [a, b] = [meters[row * 2], meters[row * 2 + 1]]
    const first = compactMeter(a!.label, a!.percent, left, a!.resource)

    return joined(b ? [...first, { text: ' '.repeat(COLUMN_GAP) }, ...compactMeter(b.label, b.percent, right, b.resource)] : first)
  })
}

export const system: Group = {
  id: 'system',
  label: 'System',
  priority: 3,
  lines: (ctx: GroupContext): Line[] => {
    const paired = ctx.columns >= COLUMN_MIN * 2 + COLUMN_GAP && percents(ctx).length > 1
    const lines = paired ? pairedMeters(ctx) : monitorLines(ctx.hardware, ctx.columns)
    const s = ctx.system

    if (!paired) {
      if (s.ramPercent !== undefined) lines.push(meterLine('RAM', s.ramPercent, ctx.columns, 'ram'))
      if (s.swapPercent !== undefined) lines.push(meterLine('Swap', s.swapPercent, ctx.columns, 'swap'))
      if (s.diskPercent !== undefined) lines.push(meterLine('Disk', s.diskPercent, ctx.columns, 'disk'))
    }
    if (s.downBps !== undefined && s.upBps !== undefined) {
      const peak = s.netPeakBps ?? Math.max(s.downBps, s.upBps)
      if (lines.length > 0) lines.push(softRule(ctx.columns))
      lines.push(rateLine('Down', s.downBps, peak, ctx.columns, 'down'))
      lines.push(rateLine('Up', s.upBps, peak, ctx.columns, 'up'))
    }

    return lines
  },
  // In the strip: the resources in one column and the rates under them; the containers stand to the right.
  strip: {
    min: 15,
    max: 21,
    lines: (ctx: GroupContext): Line[] => {
      const s = ctx.system
      const lines: Line[] = percents(ctx).map(m => joined(compactMeter(m.label, m.percent, ctx.columns, m.resource)))
      if (s.downBps !== undefined && s.upBps !== undefined) {
        lines.push(
          joined([
            { text: `↓ ${formatRate(s.downBps)}`, color: RESOURCE_TEXT_COLORS.down },
            { text: '  ' },
            { text: `↑ ${formatRate(s.upBps)}`, color: RESOURCE_TEXT_COLORS.up },
          ]),
        )
      }

      return lines.slice(0, ctx.budget ?? Number.POSITIVE_INFINITY)
    },
    aside: {
      min: 13,
      max: 21,
      lines: (ctx: GroupContext): Line[] => docker.lines(ctx).slice(0, ctx.budget ?? Number.POSITIVE_INFINITY),
    },
  },
}
