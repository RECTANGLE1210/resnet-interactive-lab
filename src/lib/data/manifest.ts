import { z } from 'zod'
import { MODEL_IDS } from './modelIds.ts'

export const modelId = z.enum(MODEL_IDS)
export const depth = z.union([z.literal(20), z.literal(56)])
export const classOrder = ['airplane', 'automobile', 'bird', 'cat', 'deer', 'dog', 'frog', 'horse', 'ship', 'truck'] as const

const endpointNames = ['history', 'summary', 'gradients', 'catalog', 'confusion', 'samples',
  'landscape_pattern', 'feature_pattern', 'ablation_pattern', 'probes', 'quality'] as const
export type EndpointName = (typeof endpointNames)[number]
const countsPerModel = z.record(modelId, z.number().int().positive())

export const manifestSchema = z.object({
  schema_version: z.literal('3.0.0'), run_id: z.string().min(1), dataset: z.literal('CIFAR10'),
  seed: z.number().int(), experimental_data: z.literal(true),
  train_count: z.number().int().positive(), validation_count: z.number().int().positive(), test_count: z.number().int().positive(),
  input_shape: z.tuple([z.number().int(), z.number().int(), z.number().int()]),
  classes: z.array(z.string()).refine((values) => values.join(',') === classOrder.join(','), 'Expected CIFAR-10 class order'),
  models: z.array(z.object({ key: modelId, depth, skip: z.boolean() })).length(4)
    .refine((models) => new Set(models.map((model) => model.key)).size === 4, 'Duplicate model IDs'),
  training: z.object({
    optimizer: z.string(), momentum: z.number(), weight_decay: z.number(), batch_size: z.number().int(),
    epochs_target: z.number().int().positive(), epochs_per_model: countsPerModel, lr_schedule: z.string(),
    grad_every: z.number().int().positive(), train_metrics: z.string(), validation_metrics: z.string(),
  }),
  landscape: z.object({ grids_per_model: countsPerModel, normalized: z.string(), samples_per_point: z.number().int(), radius: z.number(), trained_checkpoint: z.string(), BN: z.string() }),
  demo_images: z.number().int().positive(),
  features: z.object({ topk: z.number().int(), ablated_channels_per_conv: z.number().int(), residual_branch_ablation: z.boolean() }),
  endpoints: z.record(z.enum(endpointNames), z.string().min(1)),
  limitations: z.array(z.string()),
})

export const qualitySchema = z.object({
  models_trained: countsPerModel, target_epochs: z.number().int().positive(),
  gradient_rows: z.number().int(), history_rows: z.number().int(),
  landscape_grid_per_model: countsPerModel, feature_image_model_pairs: z.number().int(),
  ablation_image_model_pairs: z.number().int(), expected_feature_image_model_pairs: z.number().int(),
  linear_probes: z.number().int(), late_stopped: z.boolean(), no_fake_results: z.boolean(),
})

export type Manifest = z.infer<typeof manifestSchema>
export type QualityReport = z.infer<typeof qualitySchema>

export function isCompletedRun(manifest: Manifest, quality: QualityReport) {
  const models = manifest.models.map((model) => model.key)
  const pairs = manifest.demo_images * models.length
  return !quality.late_stopped && quality.no_fake_results &&
    quality.target_epochs === manifest.training.epochs_target &&
    models.every((id) => quality.models_trained[id] === quality.target_epochs &&
      quality.models_trained[id] === manifest.training.epochs_per_model[id] &&
      quality.landscape_grid_per_model[id] === manifest.landscape.grids_per_model[id]) &&
    quality.history_rows === quality.target_epochs * models.length &&
    quality.feature_image_model_pairs === pairs && quality.ablation_image_model_pairs === pairs &&
    quality.expected_feature_image_model_pairs === pairs
}
