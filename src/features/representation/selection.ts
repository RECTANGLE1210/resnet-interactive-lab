import type { AblationRecord, Layer } from '../../types/experiments'

export const STAGES = ['stem', 'stage1', 'stage2', 'stage3'] as const
export type Stage = (typeof STAGES)[number]
export const STAGE_TITLES: Record<Stage, string> = { stem: 'First layer', stage1: 'Stage 1', stage2: 'Stage 2', stage3: 'Stage 3' }

/** Opening example. ResNet-56 calls this dog a cat once the recorded channel is set to zero. */
export const EXAMPLE = { model: 'ResNet56', image: 'test_24', layer: 'conv1', channel: 3 } as const

/** Splits a catalog ID such as layer2.4.conv1 into a block number and a part. */
export function readLayer(id: string) {
  const match = /^layer(\d)\.(\d+)(?:\.(conv[12]))?$/.exec(id)
  return match ? { block: Number(match[2]) + 1, part: match[3] ?? 'output' } : { block: null, part: 'conv1' }
}

export function layerTitle(id: string, short = false) {
  const { block, part } = readLayer(id)
  if (block === null) return short ? 'conv 1' : 'conv1'
  if (short) return 'block ' + block
  return 'Block ' + block + (part === 'output' ? ', output' : part === 'conv1' ? ', 1st conv' : ', 2nd conv')
}

/** Keeps a remembered layer when the network has it and otherwise opens the last convolution of the stage. */
export function layerForStage(layers: Layer[], stage: Stage, remembered?: string) {
  const own = layers.filter((layer) => layer.stage === stage)
  return own.find((layer) => layer.layer_id === remembered) ?? own.filter((layer) => layer.kind === 'conv').at(-1) ?? own[0]
}

/** Layers where a recorded intervention changes the predicted class. */
export function decisiveLayers(records: AblationRecord[]) {
  return new Set(records.filter((record) => record.prediction_changed).map((record) => record.layer_id))
}
