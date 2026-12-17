import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RequestCache } from '../../src/lib/data/cache'
import { isCompletedRun, manifestSchema, qualitySchema } from '../../src/lib/data/manifest'
import { kaggleModelIds, modelOf } from '../../src/lib/data/modelIds'
import { assetUrl, datasetRoot, expandEndpoint } from '../../src/lib/data/paths'
import { centerOf, decodeMap, formatProbability, historyFor, indexGradients, layerSelection, lossAt, lossSlice, modelLayers,
  normalizeRow, scaledValue, selectIntervention, selectionKey } from '../../src/lib/data/adapters/experiment'
import { ablationSchema, catalogSchema, gradientSchema, historySchema, landscapeSchema } from '../../src/types/experiments'
import { readHash } from '../../src/app/navigation'

const record = (file: string): unknown => JSON.parse(readFileSync(new URL('../../public/resnet-data/' + file, import.meta.url), 'utf8'))
const manifest = manifestSchema.parse(record('manifest.json'))
const landscape = landscapeSchema.parse(record('data/landscapes/ResNet56.json'))

describe('dataset adapters', () => {
  it('maps prototype models to canonical ids', () => {
    expect(kaggleModelIds).toEqual({ plain20: 'Plain20', plain56: 'Plain56', res20: 'ResNet20', res56: 'ResNet56' })
    expect(modelOf(true, 56)).toBe('ResNet56')
  })
  it('builds base-aware asset URLs', () => {
    const origin = 'https://host.example/lab/#lab4'
    expect(assetUrl(datasetRoot('./', origin), 'manifest.json').href).toBe('https://host.example/lab/resnet-data/manifest.json')
    expect(assetUrl(datasetRoot('/other/', origin), 'images/dog.png').pathname).toBe('/other/resnet-data/images/dog.png')
    for (const path of ['../outside', '/abs', 'https://other.example', 'data/%2e%2e/a', 'data\\file']) {
      expect(() => assetUrl(datasetRoot('./', origin), path)).toThrow()
    }
  })
  it('expands observed manifest patterns safely', () => {
    expect(expandEndpoint(manifest.endpoints.ablation_pattern, { model: 'ResNet56', image_id: 'test_24' })).toBe('data/ablations/ResNet56/test_24.json')
    expect(() => expandEndpoint(manifest.endpoints.feature_pattern, { model: '../x', image_id: 'test_24' })).toThrow()
    expect(() => expandEndpoint('data/{unknown}.json')).toThrow()
  })
  it('filters and orders measured training history', () => {
    const rows = historyFor(historySchema.parse(record(manifest.endpoints.history)), 'Plain20')
    expect(rows).toHaveLength(182)
    expect(rows.map((row) => row.epoch)).toEqual(Array.from({ length: 182 }, (_, i) => i + 1))
    expect(rows.every((row) => row.model === 'Plain20')).toBe(true)
  })
  it('preserves unavailable full-validation observations', () => {
    const rows = historyFor(historySchema.parse(record(manifest.endpoints.history)), 'Plain20')
    expect(rows[0].val_full_accuracy).toBeNull()
    expect(rows.some((row) => row.val_full_accuracy !== null)).toBe(true)
  })
  it('uses only recorded checkpoints for gradient playback', () => {
    const rows = gradientSchema.parse(record(manifest.endpoints.gradients))
    const sparse = rows.filter((row) => row.epoch === 0 || row.epoch === 4 || row.epoch === 182)
    expect(indexGradients(sparse).epochs).toEqual([0, 4, 182])
  })
  it('indexes gradients by model, epoch, and real layer id', () => {
    const rows = gradientSchema.parse(record(manifest.endpoints.gradients))
    const find = indexGradients(rows)
    expect(find('ResNet56', 182, 'conv1')?.act_grad_l2).toBe(0.0558637306094169)
    expect(find('ResNet56', 182, 'conv1')?.act_grad_rms).toBe(0.00007715160609222949)
    expect(find('ResNet56', 182, 'conv1')?.weight_grad_l2).toBe(0.129323199391365)
    expect(find('ResNet56', 182, 'conv1')?.weight_grad_rms).toBe(0.0062220655381679)
    expect(find('Plain56', 182, 'conv1')).toMatchObject({
      act_grad_l2: 0.2144121974706649, act_grad_rms: 0.0002961177960969,
      weight_grad_l2: 0.5643318891525269, weight_grad_rms: 0.0271514300256967,
    })
    expect(find('ResNet56', 181, 'conv1')?.act_grad_l2).not.toBe(find('ResNet56', 182, 'conv1')?.act_grad_l2)
    expect(find('ResNet56', 182, 'unknown')).toBeUndefined()
  })
  it('filters by catalog kind and preserves compatible ids', () => {
    const catalog = catalogSchema.parse(record(manifest.endpoints.catalog))
    const layers = modelLayers(catalog, 'ResNet56', 'conv')
    expect(layers).toHaveLength(55)
    expect(modelLayers(catalog, 'ResNet20', 'block')).toHaveLength(9)
    expect(layerSelection(layers, 'layer2.0.conv1')?.layer_id).toBe('layer2.0.conv1')
    expect(layerSelection(layers, 'layer1.0')?.layer_id).toBe('conv1')
  })
  it('handles zero and unavailable values without a log floor', () => {
    expect([scaledValue(null, true), scaledValue(0, true), scaledValue(-1, true), scaledValue(Infinity, false)]).toEqual([null, null, null, null])
    expect([scaledValue(0, false), scaledValue(0.001, true)]).toEqual([0, -3])
  })
  it('uses the actual confusion row denominator', () => {
    expect(normalizeRow([2, 4, 2])).toEqual([25, 50, 25])
    expect(normalizeRow([0, 0])).toEqual([null, null])
  })
  it('reads loss grid rows as beta and columns as alpha', () => {
    expect(lossAt(landscape, 7, 14)).toBe(landscape.loss_grid[14][7])
    expect(lossAt(landscape, 7, 14)).not.toBe(landscape.loss_grid[7][14])
  })
  it('finds the checkpoint from zero-valued coordinates', () => {
    const [alpha, beta] = centerOf(landscape)
    expect(landscape.alpha_values[alpha]).toBe(0)
    expect(landscape.beta_values[beta]).toBe(0)
    expect(lossAt(landscape, alpha, beta)).toBe(landscape.center_loss)
  })
  it('extracts fixed-beta and fixed-alpha slices from the measured grid', () => {
    expect(lossSlice(landscape, 'alpha', 3, 5)).toEqual({ xs: landscape.alpha_values, ys: landscape.loss_grid[5] })
    expect(lossSlice(landscape, 'beta', 3, 5)).toEqual({ xs: landscape.beta_values, ys: landscape.loss_grid.map((row) => row[3]) })
  })
  it('decodes signed quantized values in row-major order', () => {
    const map = { min: -1, max: 1, width: 2, height: 2, pixels: [0, 64, 128, 255] }
    expect(decodeMap(map, 0, 0)).toBe(-1)
    expect(decodeMap(map, 1, 1)).toBe(1)
    expect(decodeMap(map, 0, 1)).toBeCloseTo(1 / 255)
    expect(decodeMap({ ...map, max: -1 }, 1, 1)).toBe(-1)
    expect(decodeMap(map, -1, 0)).toBeUndefined()
  })
  it('formats fractional probabilities in percent without hiding small positive values', () => {
    expect(formatProbability(0.9997366)).toBe('99.97366%')
    expect(formatProbability(0.000090745284978766)).toBe('0.0090745%')
    expect(formatProbability(1e-9)).toMatch(/e-/)
    expect(formatProbability(0)).toBe('0%')
  })
  it('selects a single recorded ablation by layer and channel or branch', () => {
    const file = ablationSchema.parse(record('data/ablations/ResNet56/test_24.json'))
    expect(selectIntervention(file.ablations, 'conv1', 3)?.pred_after).toBe('cat')
    expect(selectIntervention(file.ablations, 'layer1.0', null)?.ablation_id).toBe('layer1.0:residual_branch_off')
    expect(selectIntervention(file.ablations, 'conv1', null)).toBeUndefined()
  })
  it('invalidates active interventions as selection scope changes', () => {
    const start = selectionKey('ResNet56', 'test_24', 'conv1', 3)
    expect(selectionKey('Plain56', 'test_24', 'conv1', 3)).not.toBe(start)
    expect(selectionKey('ResNet56', 'test_12', 'conv1', 3)).not.toBe(start)
    expect(selectionKey('ResNet56', 'test_24', 'layer1.0', null)).not.toBe(start)
    expect(selectionKey('ResNet56', 'test_24', 'conv1', 4)).not.toBe(start)
  })
  it('interprets completion from manifest and quality report', () => {
    const quality = qualitySchema.parse(record(manifest.endpoints.quality))
    expect(isCompletedRun(manifest, quality)).toBe(true)
    expect(isCompletedRun(manifest, { ...quality, late_stopped: true })).toBe(false)
    expect(isCompletedRun(manifest, { ...quality, feature_image_model_pairs: 95 })).toBe(false)
  })
  it('parses all supported direct hash routes', () => {
    for (const id of ['overview', 'lab1', 'lab2', 'lab3', 'lab4', 'method', 'presentation']) expect(readHash('#' + id)).toBe(id)
    expect(readHash('#unknown')).toBe('overview')
  })
  it('deduplicates requests, retries failures and bounds cached results', async () => {
    const cache = new RequestCache(1)
    const load = async () => 'first'
    const initial = cache.get('x', load)
    expect(cache.get('x', load)).toBe(initial)
    await initial
    await expect(cache.get('failed', async () => { throw new Error('temporary') })).rejects.toThrow('temporary')
    await expect(cache.get('failed', async () => 'retry')).resolves.toBe('retry')
    await expect(cache.get('x', async () => 'reloaded')).resolves.toBe('reloaded')
  })
})
