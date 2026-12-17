import type { AblationRecord, EncodedMap, GradientRecord, Layer, LossLandscape, TrainingRecord } from '../../../types/experiments.ts'
import type { ModelId } from '../modelIds.ts'

export const GRADIENT_METRICS = [
  { id: 'aL2', field: 'act_grad_l2', label: 'Activation L2' },
  { id: 'aRMS', field: 'act_grad_rms', label: 'Activation RMS' },
  { id: 'wL2', field: 'weight_grad_l2', label: 'Weight L2' },
  { id: 'wRMS', field: 'weight_grad_rms', label: 'Weight RMS' },
] as const

export function historyFor(history: TrainingRecord[], id: ModelId) {
  return history.filter((row) => row.model === id).sort((a, b) => a.epoch - b.epoch)
}

export function modelLayers(catalog: Layer[], id: ModelId, kind?: Layer['kind']) {
  return catalog.filter((row) => row.model === id && (!kind || row.kind === kind)).sort((a, b) => a.order - b.order)
}

export function layerSelection<T extends { layer_id: string }>(layers: T[], selected: string | null): T | undefined {
  return layers.find((layer) => layer.layer_id === selected) ?? layers[0]
}

const gradientKey = (model: ModelId, epoch: number, layer: string) => model + '/' + epoch + '/' + layer
export function indexGradients(rows: GradientRecord[]) {
  const byKey = new Map(rows.map((row) => [gradientKey(row.model, row.epoch, row.layer_id), row]))
  const epochs = [...new Set(rows.map((row) => row.epoch))].sort((a, b) => a - b)
  const find = (model: ModelId, epoch: number, layerId: string) => byKey.get(gradientKey(model, epoch, layerId))
  return Object.assign(find, { epochs })
}

export function scaledValue(value: number | null | undefined, log: boolean) {
  if (value == null || !Number.isFinite(value) || (log && value <= 0)) return null
  return log ? Math.log10(value) : value
}

export function normalizeRow(row: number[]) {
  const total = row.reduce((sum, count) => sum + count, 0)
  return row.map((count) => total > 0 ? 100 * count / total : null)
}

export function centerOf(landscape: LossLandscape): [number, number] {
  return [landscape.alpha_values.indexOf(0), landscape.beta_values.indexOf(0)]
}

export function nearestCoordinateIndex(axis: number[], value: number) {
  return axis.reduce((best, current, index) => Math.abs(current - value) < Math.abs(axis[best] - value) ? index : best, 0)
}

export function lossAt(landscape: LossLandscape, alpha: number, beta: number) {
  return landscape.loss_grid[beta]?.[alpha]
}

export function lossSlice(landscape: LossLandscape, axis: 'alpha' | 'beta', alpha: number, beta: number) {
  return axis === 'alpha'
    ? { xs: landscape.alpha_values, ys: landscape.loss_grid[beta] }
    : { xs: landscape.beta_values, ys: landscape.loss_grid.map((row) => row[alpha]) }
}

export function decodeMap(map: EncodedMap, x: number, y: number) {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return undefined
  return map.min + map.pixels[y * map.width + x] * (map.max - map.min) / 255
}

export function formatProbability(value: number) {
  const percent = value * 100
  return (percent > 0 && percent < 0.001 ? percent.toExponential(3) : Number(percent.toFixed(7)).toString()) + '%'
}

export function selectIntervention(records: AblationRecord[], layer: string, channel: number | null) {
  return records.find((record) => record.layer_id === layer &&
    (channel === null ? record.type === 'residual_branch_zero' : record.type === 'conv_output_channel_zero' && record.channel === channel))
}

export function selectionKey(model: ModelId, image: string, layer: string, channel: number | null) {
  return JSON.stringify([model, image, layer, channel])
}
