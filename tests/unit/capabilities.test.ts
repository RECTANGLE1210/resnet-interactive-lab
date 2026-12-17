import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { gradientDomain } from '../../src/features/gradient/domain'
import { shareBelow } from '../../src/features/landscape/share'
import { layerForStage, readLayer, STAGES } from '../../src/features/representation/selection'
import { indexGradients, modelLayers, scaledValue } from '../../src/lib/data/adapters/experiment'
import { coverageOf, historyCoverage, interventionSupport, isTemporal, nearestEpoch } from '../../src/lib/data/capabilities'
import { MODEL_IDS } from '../../src/lib/data/modelIds'
import { compact, percentage, probability } from '../../src/lib/format'
import { ceilToTick, linearTicks, spread } from '../../src/lib/scale'
import { ablationSchema, catalogSchema, featureSchema, gradientSchema, historySchema, landscapeSchema, summarySchema } from '../../src/types/experiments'

const record = (file: string): unknown => JSON.parse(readFileSync(new URL('../../public/resnet-data/data/' + file, import.meta.url), 'utf8'))
const history = historySchema.parse(record('training_history.json'))
const catalog = catalogSchema.parse(record('layer_catalog.json'))
const ablation = ablationSchema.parse(record('ablations/ResNet56/test_24.json'))
const layer = (model: string, id: string) => catalog.find((item) => item.model === model && item.layer_id === id)!

describe('temporal coverage decides which controls exist', () => {
  it('separates a history, sparse snapshots, one final value and no data', () => {
    const points = (values: (number | null)[]) => values.map((value, i) => ({ epoch: i + 1, value }))
    expect(coverageOf(points([3, 2, 1]))).toEqual({ kind: 'series', epochs: [1, 2, 3] })
    expect(coverageOf(points([null, 2, null, 1]))).toEqual({ kind: 'snapshots', epochs: [2, 4] })
    expect(coverageOf(points([null, null, 1]))).toEqual({ kind: 'final', epoch: 3 })
    expect(coverageOf(points([null, null]))).toEqual({ kind: 'none' })
  })
  it('counts a measured zero as a measurement', () => {
    expect(coverageOf([{ epoch: 1, value: 0 }, { epoch: 2, value: null }, { epoch: 3, value: 0 }])).toEqual({ kind: 'snapshots', epochs: [1, 3] })
  })
  it('gives no temporal access to final-only and missing measurements', () => {
    expect(isTemporal({ kind: 'final', epoch: 182 })).toBe(false)
    expect(isTemporal({ kind: 'none' })).toBe(false)
  })
  it('finds the recorded coverage of the training history', () => {
    for (const metric of ['train_curve_error', 'train_curve_loss', 'val_error', 'learning_rate'] as const) {
      const coverage = historyCoverage(history, metric)
      expect(coverage.kind).toBe('series')
      expect(isTemporal(coverage) && coverage.epochs.length).toBe(182)
    }
    expect(historyCoverage(history, 'val_full_accuracy')).toEqual({ kind: 'snapshots', epochs: [...Array.from({ length: 18 }, (_, i) => 10 * (i + 1)), 182] })
  })
  it('finds no test metric in the history, so test accuracy stays final-only', () => {
    expect(Object.keys(history[0]).filter((key) => key.includes('test'))).toEqual([])
    const summaries = summarySchema.parse(record('model_summary.json'))
    for (const model of MODEL_IDS) expect(summaries.filter((row) => row.model === model)).toHaveLength(1)
  })
  it('never returns an epoch that was not measured', () => {
    const coverage = historyCoverage(history, 'val_full_error')
    if (!isTemporal(coverage)) throw new Error('Expected snapshots.')
    for (let epoch = 0; epoch <= 200; epoch++) expect(coverage.epochs).toContain(nearestEpoch(coverage, epoch))
    expect(nearestEpoch(coverage, 181)).toBe(180) // A tie goes to the earlier epoch.
    expect(nearestEpoch(coverage, 184)).toBe(182)
    expect(nearestEpoch(coverage, 14)).toBe(10)
  })
})

describe('interventions', () => {
  it('returns the recorded result for a supported channel and branch', () => {
    expect(interventionSupport(ablation.ablations, layer('ResNet56', 'conv1'), 3)).toMatchObject({ supported: true, target: 'channel', record: { ablation_id: 'conv1:channel:3', pred_after: 'cat' } })
    expect(interventionSupport(ablation.ablations, layer('ResNet56', 'layer1.0'), 3)).toMatchObject({ supported: true, target: 'branch', record: { channel: null } })
  })
  it('refuses unsupported interventions without substituting another one', () => {
    const missing = ablation.ablations.filter((item) => item.ablation_id !== 'conv1:channel:3')
    expect(interventionSupport(missing, layer('ResNet56', 'conv1'), 3).supported).toBe(false)
    expect(interventionSupport(ablation.ablations, layer('ResNet56', 'conv1'), null).supported).toBe(false)
    const plain = ablationSchema.parse(record('ablations/Plain56/test_24.json'))
    expect(interventionSupport(plain.ablations, layer('Plain56', 'layer1.0'), 3).supported).toBe(false)
  })
  it('matches every displayed channel of the opening example with its own recorded result', () => {
    const feature = featureSchema.parse(record('features/ResNet56/test_24.json'))
    for (const activation of feature.activation_layers) {
      const entry = layer('ResNet56', activation.layer_id)
      if (entry.kind === 'block') continue
      for (const { channel } of activation.channels) {
        const support = interventionSupport(ablation.ablations, entry, channel)
        expect(support.supported && [support.record.layer_id, support.record.channel]).toEqual([activation.layer_id, channel])
      }
    }
  })
})

describe('figure helpers', () => {
  it('opens an existing layer for every stage of every network', () => {
    for (const model of MODEL_IDS) for (const stage of STAGES) {
      const found = layerForStage(modelLayers(catalog, model), stage, 'layer9.0')!
      expect(found.stage).toBe(stage)
      expect(found.kind).toBe('conv')
    }
    expect(readLayer('layer2.4.conv1')).toEqual({ block: 5, part: 'conv1' })
    expect(readLayer('layer2.4')).toEqual({ block: 5, part: 'output' })
    expect(readLayer('conv1').block).toBeNull()
  })
  it('uses one gradient scale that covers both networks at every epoch after the start', () => {
    const find = indexGradients(gradientSchema.parse(record('gradient_profiles.json')))
    const layers = modelLayers(catalog, 'Plain56', 'block')
    const [low, high] = gradientDomain(find, ['Plain56', 'ResNet56'], layers, 'act_grad_l2', true)
    const values = (['Plain56', 'ResNet56'] as const).flatMap((model) => find.epochs.filter((epoch) => epoch > 0).flatMap((epoch) =>
      layers.map((item) => scaledValue(find(model, epoch, item.layer_id)?.act_grad_l2, true)!)))
    expect(values).toHaveLength(2 * 182 * 27)
    expect(Math.min(...values)).toBeGreaterThanOrEqual(low)
    expect(Math.max(...values)).toBeLessThanOrEqual(high)
  })
  it('counts grid points below a threshold from the measured grid', () => {
    const grid = landscapeSchema.parse(record('landscapes/ResNet56.json'))
    const below = grid.loss_grid.flat().filter((value) => value < Math.log(10)).length
    expect(shareBelow(grid, Math.log(10))).toBe(below / 4225)
  })
  it('keeps small and extreme numbers honest', () => {
    expect([compact(0), compact(0.00157227), compact(116.9)]).toEqual(['0', '0.00157', '117'])
    expect([probability(0), probability(1e-9), probability(0.99999999)]).toEqual(['0%', '<0.001%', '>99.99%'])
    expect([percentage(0), percentage(0.008889)]).toEqual(['0%', '0.0089%'])
  })
  it('places ticks and labels without exceeding the axis', () => {
    expect(linearTicks(0, 80, 4)).toContain(80)
    expect(ceilToTick(76.7)).toBeGreaterThanOrEqual(76.7)
    const sorted = [...spread([10, 11, 12], 16, 0, 100)].sort((a, b) => a - b)
    expect(sorted[1] - sorted[0]).toBeGreaterThanOrEqual(16)
    expect(sorted[2] - sorted[1]).toBeGreaterThanOrEqual(16)
  })
})
