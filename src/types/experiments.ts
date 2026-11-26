import { z } from 'zod'
import { depth, modelId } from '../lib/data/manifest.ts'

const count = z.number().int().nonnegative()
const positive = count.min(1)
const shape = z.tuple([positive, positive, positive])
const pct = z.number().min(0).max(100)
const fraction = z.number().min(0).max(1)
const probabilities = z.array(fraction).length(10).refine((sum) => Math.abs(sum.reduce((a, b) => a + b, 0) - 1) < 0.001, 'Expected probabilities to sum to one')
const labelId = count.max(9)
const layerKind = z.enum(['conv', 'block'])
const stage = z.enum(['stem', 'stage1', 'stage2', 'stage3'])
const loss = z.number().nonnegative()
const evalMetrics = z.object({ loss, accuracy: pct, error: pct, n: positive })
const id = z.string().min(1)

export const historySchema = z.array(z.object({
  model: modelId, epoch: positive, learning_rate: loss, train_aug_loss: loss, train_aug_accuracy: pct,
  train_curve_loss: loss, train_curve_accuracy: pct, train_curve_error: pct,
  val_loss: loss, val_accuracy: pct, val_error: pct, val_n: positive,
  val_full_loss: loss.nullable(), val_full_accuracy: pct.nullable(), val_full_error: pct.nullable(), val_full_n: positive.nullable(),
  wall_epoch_sec: loss, train_size: positive, val_size: positive,
}))
export const summarySchema = z.array(z.object({
  model: modelId, depth, skip: z.boolean(), epochs: positive, parameters: positive,
  final_train: evalMetrics, final_val: evalMetrics, final_test: evalMetrics,
  checkpoint: id, run_id: id, seed: count,
})).length(4).refine((rows) => new Set(rows.map((row) => row.model)).size === 4, 'Duplicate summary model')

export const catalogSchema = z.array(z.object({
  model: modelId, depth, skip: z.boolean(), order: count, layer_id: id, kind: layerKind,
  stage, shape, channels: positive, can_ablate_channel: z.boolean(), can_ablate_branch: z.boolean(),
}))
export const gradientSchema = z.array(z.object({
  model: modelId, epoch: count, layer_id: id, order: count, stage, kind: layerKind,
  act_grad_l2: loss.nullable(), act_grad_rms: loss.nullable(), weight_grad_l2: loss.nullable(), weight_grad_rms: loss.nullable(),
  loss_on_fixed_train_batch: loss, gradient_batch_size: positive,
}))
export const confusionSchema = z.object({
  classes: z.array(id).length(10),
  matrices: z.record(modelId, z.array(z.array(count).length(10)).length(10)),
})

export const landscapeSchema = z.object({
  run_id: id, model: modelId, grid_size: positive, complete: z.literal(true),
  alpha_values: z.array(z.number()), beta_values: z.array(z.number()), loss_grid: z.array(z.array(loss)),
  center_loss: loss, checkpoint: id, checkpoint_epoch: positive, direction_seed: count,
  normalization: id, evaluated_samples: positive, dataset: id,
  alpha_beta: id, interpretation: id, clipped_nonfinite_to: loss,
}).refine(({ alpha_values, beta_values, grid_size, loss_grid, center_loss }) => {
  const ordered = (axis: number[]) => axis.length === grid_size && axis.includes(0)
    && axis.every((value, index) => index === 0 || value > axis[index - 1])
  return ordered(alpha_values) && ordered(beta_values) && loss_grid.length === grid_size &&
    loss_grid.every((row) => row.length === grid_size) &&
    loss_grid[beta_values.indexOf(0)][alpha_values.indexOf(0)] === center_loss
}, 'Expected ordered coordinates, a complete beta-by-alpha grid, and the recorded center loss')

export const imageSchema = z.array(z.object({
  image_id: id, test_index: count, label_id: labelId, label: id,
  image_path: id, width: positive, height: positive, source: id,
}))
const encodedMap = z.object({
  min: z.number(), max: z.number(), pixels: z.array(count.max(255)), height: positive, width: positive,
}).refine((map) => map.pixels.length === map.height * map.width && map.min <= map.max, 'Invalid quantized map')
const prediction = z.object({ pred_id: labelId, pred_label: id, probabilities })
export const featureSchema = z.object({
  run_id: id, model: modelId, image_id: id, label: id, test_index: count, prediction,
  gradcam: z.object({ target_class: labelId, target_label: id, method: id, map: encodedMap }),
  activation_layers: z.array(z.object({
    layer_id: id, order: count, stage, kind: layerKind, shape, selection: id,
    channels: z.array(z.object({ channel: count, spatial_std: loss, map: encodedMap })),
  })),
  checkpoint: id, representation_warning: id,
})
export const ablationSchema = z.object({
  run_id: id, image_id: id, model: modelId, target_true_class: id, baseline: prediction, interpretation: id,
  ablations: z.array(z.object({
    ablation_id: id, type: z.enum(['conv_output_channel_zero', 'residual_branch_zero']), layer_id: id, channel: count.nullable(),
    pred_after: id, pred_after_id: labelId, prob_after: probabilities, true_class_prob_before: fraction, true_class_prob_after: fraction,
    delta_true_prob_after_minus_before: z.number(), prediction_changed: z.boolean(),
    downstream_feature_delta_rms: loss, downstream_mean_abs_change_map: encodedMap, downstream_change_mean_abs: loss,
  })),
})
export const probeSchema = z.array(z.object({
  model: modelId, layer_id: id, stage, features: positive,
  train_samples: positive, validation_samples: positive, validation_accuracy: pct,
}))

export type TrainingRecord = z.infer<typeof historySchema>[number]
export type ModelSummary = z.infer<typeof summarySchema>[number]
export type GradientRecord = z.infer<typeof gradientSchema>[number]
export type Layer = z.infer<typeof catalogSchema>[number]
export type LossLandscape = z.infer<typeof landscapeSchema>
export type FeatureFile = z.infer<typeof featureSchema>
export type AblationFile = z.infer<typeof ablationSchema>
export type AblationRecord = AblationFile['ablations'][number]
export type EncodedMap = z.infer<typeof encodedMap>
export type DemoImage = z.infer<typeof imageSchema>[number]
export type LinearProbe = z.infer<typeof probeSchema>[number]
