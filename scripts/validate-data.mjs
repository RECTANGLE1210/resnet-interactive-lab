import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { classOrder, isCompletedRun, manifestSchema, qualitySchema } from '../src/lib/data/manifest.ts'
import { MODELS, MODEL_IDS } from '../src/lib/data/modelIds.ts'
import { assetUrl, expandEndpoint } from '../src/lib/data/paths.ts'
import { ablationSchema, catalogSchema, confusionSchema, featureSchema, gradientSchema, historySchema,
  imageSchema, landscapeSchema, probeSchema, summarySchema } from '../src/types/experiments.ts'

const root = new URL('../public/resnet-data/', import.meta.url)
const parsed = new Set()
const runId = 'oneshot_cifar10_seed42_v3'
const epochs = 182
const sampleCount = 24
const split = [45000, 5000, 10000]

async function read(path, schema) {
  try {
    const raw = JSON.parse(await readFile(assetUrl(root, path), 'utf8'), (key, value) => {
      if (typeof value === 'number') assert.ok(Number.isFinite(value), 'Nonfinite number at ' + key)
      return value
    })
    const value = schema ? schema.parse(raw) : raw
    parsed.add(path)
    return value
  } catch (error) {
    throw new Error(path + '\n' + error.message, { cause: error })
  }
}

function unique(values, label) {
  assert.equal(new Set(values).size, values.length, 'Duplicate ' + label)
}

function near(value, expected, tolerance = 1e-7) {
  assert.ok(Math.abs(value - expected) <= tolerance, 'Expected ' + expected + ', received ' + value)
}

function labelMatches(id, label) {
  assert.equal(label, classOrder[id])
}

async function verify() {
  const manifest = await read('manifest.json', manifestSchema)
  const from = (key, schema, args) => read(expandEndpoint(manifest.endpoints[key], args), schema)
  assert.equal(manifest.run_id, runId)
  assert.equal(manifest.seed, 42)
  assert.deepEqual([manifest.train_count, manifest.validation_count, manifest.test_count], split)
  assert.deepEqual(manifest.input_shape, [3, 32, 32])
  assert.equal(manifest.demo_images, sampleCount)
  assert.equal(manifest.training.epochs_target, epochs)
  manifest.models.forEach(({ key, depth, skip }) => {
    assert.equal(depth, MODELS[key].depth)
    assert.equal(skip, MODELS[key].skip)
    assert.equal(manifest.training.epochs_per_model[key], epochs)
  })
  assert.ok((await stat(assetUrl(root, 'README_WEB_DATA.md'))).isFile())
  console.log('PASS Manifest identity, splits, classes and models')

  const history = await from('history', historySchema)
  const summaries = await from('summary', summarySchema)
  const catalog = await from('catalog', catalogSchema)
  const gradients = await from('gradients', gradientSchema)
  const confusions = await from('confusion', confusionSchema)
  const images = await from('samples', imageSchema)
  const probes = await from('probes', probeSchema)
  const quality = await from('quality', qualitySchema)
  assert.equal(history.length, 728)
  assert.equal(gradients.length, 40260)
  assert.equal(catalog.length, 220)
  assert.equal(probes.length, 76)
  assert.equal(images.length, sampleCount)
  assert.deepEqual(confusions.classes, classOrder)
  unique(history.map((x) => x.model + '/' + x.epoch), 'model/epoch history keys')
  unique(gradients.map((x) => x.model + '/' + x.epoch + '/' + x.layer_id), 'gradient keys')
  unique(images.map((x) => x.image_id), 'demo IDs')
  unique(images.map((x) => x.test_index), 'demo test indices')
  unique(probes.map((x) => x.model + '/' + x.layer_id), 'probe keys')

  for (const { label_id, label, image_path, image_id, test_index, width, height } of images) {
    labelMatches(label_id, label)
    assert.equal(image_id, 'test_' + test_index)
    assert.ok(test_index < manifest.test_count)
    assert.deepEqual([width, height], [32, 32])
    const png = await readFile(assetUrl(root, image_path))
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', image_path)
    assert.equal(png.readUInt32BE(16), width, image_path)
    assert.equal(png.readUInt32BE(20), height, image_path)
  }
  console.log('PASS 24 original CIFAR-10 PNGs')

  let interventions = 0
  let featurePairs = 0
  let ablationPairs = 0
  for (const model of MODEL_IDS) {
    const metadata = MODELS[model]
    const modelHistory = history.filter((row) => row.model === model)
    assert.equal(modelHistory.length, epochs)
    for (const row of modelHistory) {
      assert.ok(row.epoch >= 1 && row.epoch <= epochs)
      assert.deepEqual([row.train_size, row.val_size, row.val_n], [45000, 5000, 2000])
      const full = [row.val_full_loss, row.val_full_accuracy, row.val_full_error, row.val_full_n]
      assert.ok(full.every((x) => x === null) || (full.every((x) => x !== null) && row.val_full_n === 5000))
      near(row.train_curve_accuracy + row.train_curve_error, 100)
      near(row.val_accuracy + row.val_error, 100)
      if (row.val_full_accuracy !== null) near(row.val_full_accuracy + row.val_full_error, 100)
    }

    const summary = summaries.find((row) => row.model === model)
    assert.equal(summary.epochs, epochs)
    assert.equal(summary.run_id, runId)
    assert.equal(summary.seed, manifest.seed)
    assert.equal(summary.depth, metadata.depth)
    assert.equal(summary.skip, metadata.skip)
    assert.deepEqual([summary.final_train.n, summary.final_val.n, summary.final_test.n], split)
    for (const metrics of [summary.final_train, summary.final_val, summary.final_test]) near(metrics.accuracy + metrics.error, 100)

    const layers = catalog.filter((row) => row.model === model)
    const byId = new Map(layers.map((row) => [row.layer_id, row]))
    const blocks = (metadata.depth - 2) / 2
    assert.equal(byId.size, layers.length, model + ' duplicate layer IDs')
    unique(layers.map((row) => row.order), model + ' layer order')
    assert.equal(layers.filter((row) => row.kind === 'conv').length, metadata.depth - 1)
    assert.equal(layers.filter((row) => row.kind === 'block').length, blocks)
    for (const layer of layers) {
      const stageIndex = Number(layer.stage.at(-1)) || 1
      const stride = 2 ** (stageIndex - 1)
      assert.deepEqual(layer.shape, [16 * stride, 32 / stride, 32 / stride])
      assert.equal(layer.channels, layer.shape[0])
      assert.equal(layer.depth, metadata.depth)
      assert.equal(layer.skip, metadata.skip)
      assert.equal(layer.can_ablate_channel, layer.kind === 'conv')
      assert.equal(layer.can_ablate_branch, metadata.skip && layer.kind === 'block')
      assert.ok(layer.order < layers.length)
    }

    const modelGradients = gradients.filter((row) => row.model === model)
    assert.equal(modelGradients.length, metadata.depth === 20 ? 5124 : 15006)
    for (const row of modelGradients) {
      const layer = byId.get(row.layer_id)
      assert.ok(layer && row.epoch >= 0 && row.epoch <= epochs)
      assert.equal(row.kind, layer.kind)
      assert.equal(row.order, layer.order)
      assert.equal(row.stage, layer.stage)
      assert.equal(row.gradient_batch_size, 32)
    }
    const matrix = confusions.matrices[model]
    assert.equal(matrix.flat().reduce((sum, x) => sum + x, 0), manifest.test_count)
    near(100 * matrix.reduce((sum, row, i) => sum + row[i], 0) / manifest.test_count, summary.final_test.accuracy)

    const landscape = await from('landscape_pattern', landscapeSchema, { model })
    assert.equal(landscape.model, model)
    assert.equal(landscape.run_id, runId)
    assert.equal(landscape.grid_size, 65)
    assert.equal(landscape.grid_size, manifest.landscape.grids_per_model[model])
    assert.equal(landscape.checkpoint_epoch, epochs)
    assert.equal(landscape.evaluated_samples, manifest.landscape.samples_per_point)
    for (const axis of [landscape.alpha_values, landscape.beta_values]) {
      assert.equal(axis[0], -manifest.landscape.radius)
      assert.equal(axis.at(-1), manifest.landscape.radius)
    }

    const modelProbes = probes.filter((row) => row.model === model)
    assert.equal(modelProbes.length, blocks + 1)
    assert.deepEqual(await read('data/probes/' + model + '.json', probeSchema), modelProbes)
    modelProbes.forEach((row) => {
      assert.ok(row.layer_id === 'stem' || byId.get(row.layer_id)?.kind === 'block')
      assert.deepEqual([row.train_samples, row.validation_samples], [5000, 2000])
    })

    for (const image of images) {
      const args = { model, image_id: image.image_id }
      const context = model + '/' + image.image_id
      const feature = await from('feature_pattern', featureSchema, args)
      const ablation = await from('ablation_pattern', ablationSchema, args)
      featurePairs++
      ablationPairs++
      for (const pair of [feature, ablation]) {
        assert.equal(pair.model, model, context)
        assert.equal(pair.image_id, image.image_id, context)
        assert.equal(pair.run_id, runId, context)
      }
      assert.equal(feature.label, image.label)
      assert.equal(feature.test_index, image.test_index)
      assert.equal(feature.gradcam.target_class, image.label_id)
      assert.equal(feature.gradcam.target_label, image.label)
      assert.equal(ablation.target_true_class, image.label)
      assert.deepEqual(feature.prediction, ablation.baseline)
      labelMatches(feature.prediction.pred_id, feature.prediction.pred_label)

      unique(feature.activation_layers.map((x) => x.layer_id), context + ' activation layer IDs')
      for (const activation of feature.activation_layers) {
        const layer = byId.get(activation.layer_id)
        assert.ok(layer, context + ' unknown activation layer ' + activation.layer_id)
        assert.deepEqual(activation.shape, layer.shape)
        assert.equal(activation.kind, layer.kind)
        assert.equal(activation.stage, layer.stage)
        assert.equal(activation.order, layer.order)
        unique(activation.channels.map((x) => x.channel), context + ' activation channels')
        for (const { channel, map } of activation.channels) {
          assert.ok(channel < layer.channels)
          assert.deepEqual([map.height, map.width], layer.shape.slice(1))
        }
      }

      unique(ablation.ablations.map((x) => x.ablation_id), context + ' intervention IDs')
      for (const row of ablation.ablations) {
        const layer = byId.get(row.layer_id)
        assert.ok(layer, context + ' unknown intervention layer ' + row.layer_id)
        if (row.type === 'residual_branch_zero') {
          assert.ok(layer.can_ablate_branch && metadata.skip && row.channel === null)
          assert.equal(row.ablation_id, row.layer_id + ':residual_branch_off')
        } else {
          assert.ok(layer.can_ablate_channel && row.channel !== null && row.channel < layer.channels)
          assert.equal(row.ablation_id, row.layer_id + ':channel:' + row.channel)
        }
        labelMatches(row.pred_after_id, row.pred_after)
        assert.equal(row.prediction_changed, row.pred_after_id !== ablation.baseline.pred_id)
        near(row.true_class_prob_before, ablation.baseline.probabilities[image.label_id])
        near(row.true_class_prob_after, row.prob_after[image.label_id])
        near(row.delta_true_prob_after_minus_before, row.true_class_prob_after - row.true_class_prob_before)
      }
      if (context === 'ResNet56/test_24') {
        const guided = ablation.ablations.find((row) => row.ablation_id === 'conv1:channel:3')
        assert.equal(ablation.baseline.pred_label, 'dog')
        assert.equal(guided?.pred_after, 'cat')
        near(ablation.baseline.probabilities[5], 0.9997366, 1e-10)
        near(guided.prob_after[3], 0.9989610910415649, 1e-10)
        near(guided.prob_after[5], 0.000090745284978766, 1e-10)
        near(guided.downstream_feature_delta_rms, 1.8634028434753418, 1e-10)
      }
      interventions += ablation.ablations.length
    }
    console.log('PASS ' + model + ' history, catalog, gradients, confusion, landscape, probes and interventions')
  }
  assert.equal(featurePairs, 96)
  assert.equal(ablationPairs, 96)
  assert.equal(interventions, 29280)
  assert.ok(isCompletedRun(manifest, quality))
  assert.deepEqual([quality.history_rows, quality.gradient_rows, quality.linear_probes], [history.length, gradients.length, probes.length])

  const entries = await readdir(root, { recursive: true, withFileTypes: true })
  for (const item of entries) {
    assert.ok(item.isDirectory() || item.isFile(), 'Unexpected filesystem entry: ' + item.name)
    if (!item.isFile()) continue
    const path = item.parentPath.slice(fileURLToPath(root).length).replaceAll('\\', '/')
    const key = path ? path + '/' + item.name : item.name
    if (key.endsWith('.json') && !parsed.has(key)) await read(key)
    assert.ok((await stat(assetUrl(root, key))).size < 100 * 1024 ** 2, 'File exceeds 100 MiB: ' + key)
  }
  console.log('PASS ' + parsed.size + ' JSON files, 96 feature pairs, 96 ablation pairs, 29,280 interventions and guided dog-to-cat example')
}

try {
  await verify()
} catch (error) {
  console.error('FAIL ' + error.message)
  process.exitCode = 1
}
