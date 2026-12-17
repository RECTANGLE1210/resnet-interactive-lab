import type { AblationRecord, Layer, TrainingRecord } from '../../types/experiments.ts'
import { selectIntervention } from './adapters/experiment.ts'

/**
 * What a measurement supports decides which controls may exist for it.
 * Coverage is read from the recorded values, never from the presence of an epoch column.
 */
export type Coverage =
  | { kind: 'series'; epochs: number[] } // measured at every recorded epoch
  | { kind: 'snapshots'; epochs: number[] } // measured at some recorded epochs only
  | { kind: 'final'; epoch: number } // one evaluation of the finished model
  | { kind: 'none' }

export type TemporalCoverage = Extract<Coverage, { epochs: number[] }>

const ascending = (a: number, b: number) => a - b

export function coverageOf(points: { epoch: number; value: number | null }[]): Coverage {
  const recorded = [...new Set(points.map((point) => point.epoch))].sort(ascending)
  const measured = [...new Set(points.filter((point) => point.value !== null).map((point) => point.epoch))].sort(ascending)
  if (!measured.length) return { kind: 'none' }
  if (measured.length === 1) return { kind: 'final', epoch: measured[0] }
  return { kind: measured.length === recorded.length ? 'series' : 'snapshots', epochs: measured }
}

export function isTemporal(coverage: Coverage): coverage is TemporalCoverage {
  return coverage.kind === 'series' || coverage.kind === 'snapshots'
}

export function historyCoverage(history: TrainingRecord[], metric: keyof TrainingRecord) {
  return coverageOf(history.map((row) => {
    const value = row[metric]
    return { epoch: row.epoch, value: typeof value === 'number' ? value : null }
  }))
}

/** Moves a requested epoch to the closest epoch that was measured. */
export function nearestEpoch(coverage: TemporalCoverage, requested: number) {
  return coverage.epochs.reduce((best, epoch) => Math.abs(epoch - requested) < Math.abs(best - requested) ? epoch : best, coverage.epochs[0])
}

export type InterventionSupport =
  | { supported: true; record: AblationRecord; target: 'channel' | 'branch' }
  | { supported: false; reason: string }

/** Finds the recorded intervention for a selection, or says why there is none. */
export function interventionSupport(records: AblationRecord[], layer: Layer, channel: number | null): InterventionSupport {
  if (layer.kind === 'block') {
    if (!layer.can_ablate_branch) {
      return { supported: false, reason: 'A plain block has no separate branch to switch off. Choose one of its convolutions to switch off a channel.' }
    }
    const record = selectIntervention(records, layer.layer_id, null)
    return record ? { supported: true, record, target: 'branch' } : { supported: false, reason: 'No branch result was recorded for this block.' }
  }
  if (channel === null) return { supported: false, reason: 'Choose a channel first.' }
  const record = selectIntervention(records, layer.layer_id, channel)
  return record ? { supported: true, record, target: 'channel' }
    : { supported: false, reason: 'Switching off channel ' + channel + ' was not recorded for this image.' }
}
