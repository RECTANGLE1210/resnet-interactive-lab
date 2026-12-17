import { scaledValue, type GRADIENT_METRICS, type indexGradients } from '../../lib/data/adapters/experiment'
import type { ModelId } from '../../lib/data/modelIds'
import type { Layer } from '../../types/experiments'

/**
 * Epoch 2 is the opening view. Losses on the measured batch are close for the 56-layer pair (1.96 and 1.86),
 * so a difference in gradient size is not explained by a difference in loss. Epoch 0 is a poor opening:
 * ResNet-56 starts at a batch loss of about 1,361, far above the 2.3 of uniform guessing.
 */
export const GRADIENT_START = 2

/** One scale for both networks and for every epoch after initialization, so that a replay stays comparable. */
export function gradientDomain(find: ReturnType<typeof indexGradients>, models: readonly ModelId[], layers: Layer[], field: (typeof GRADIENT_METRICS)[number]['field'], log: boolean): [number, number] {
  let low = Infinity
  let high = -Infinity
  for (const epoch of find.epochs) {
    if (epoch === 0) continue
    for (const model of models) for (const layer of layers) {
      const scaled = scaledValue(find(model, epoch, layer.layer_id)?.[field], log)
      if (scaled === null) continue
      low = Math.min(low, scaled)
      high = Math.max(high, scaled)
    }
  }
  if (low === Infinity) return [0, 1]
  return log ? [low - 0.08, high + 0.08] : [0, high]
}
