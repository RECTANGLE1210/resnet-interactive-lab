import { historyFor } from '../../lib/data/adapters/experiment'
import { MODELS, type ModelId } from '../../lib/data/modelIds'
import type { TrainingRecord } from '../../types/experiments'

export const historyMetrics = [
  { v: 'train_curve_loss', l: 'Training subset loss' },
  { v: 'train_curve_accuracy', l: 'Training subset accuracy (%)' },
  { v: 'train_curve_error', l: 'Training subset error (%)' },
  { v: 'train_aug_loss', l: 'Augmented training loss' },
  { v: 'train_aug_accuracy', l: 'Augmented training accuracy (%)' },
  { v: 'val_loss', l: 'Validation subset loss' },
  { v: 'val_accuracy', l: 'Validation subset accuracy (%)' },
  { v: 'val_error', l: 'Validation subset error (%)' },
  { v: 'val_full_loss', l: 'Full validation loss' },
  { v: 'val_full_accuracy', l: 'Full validation accuracy (%)' },
  { v: 'val_full_error', l: 'Full validation error (%)' },
  { v: 'learning_rate', l: 'Learning rate' },
] as const
export type HistoryMetric = (typeof historyMetrics)[number]['v']

export function trainingSeries(history: TrainingRecord[], models: readonly ModelId[], metric: HistoryMetric) {
  return models.map((id) => {
    const rows = historyFor(history, id)
    return { id, ...MODELS[id], xs: rows.map((row) => row.epoch), ys: rows.map((row) => row[metric]) }
  })
}

export function learningRateChanges(rows: TrainingRecord[], model: ModelId) {
  const history = historyFor(rows, model)
  return history.filter((row, index) => index > 0 && row.learning_rate !== history[index - 1].learning_rate).map((row) => row.epoch)
}
