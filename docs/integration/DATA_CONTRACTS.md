# Kaggle data contracts

The manifest identifies schema 3.0.0, run `oneshot_cifar10_seed42_v3`, and the ordered CIFAR-10 classes. The application uses canonical IDs `Plain20`, `Plain56`, `ResNet20`, and `ResNet56`. It resolves the following paths from manifest keys.

| Key | Path under `resnet-data/` | Contract |
| --- | --- | --- |
| `history` | `data/training_history.json` | Model and epoch 1–182, augmented training, fixed 2,048-image training curve, fixed 2,000-image validation, and occasional full validation |
| `summary` | `data/model_summary.json` | Per-model parameters, epoch count, and full final training, validation, and test measurements |
| `catalog` | `data/layer_catalog.json` | Stable model-specific `layer_id`, order, stage, kind, CHW shape, channel count, and intervention capabilities |
| `gradients` | `data/gradient_profiles.json` | Epoch 0–182, layer ID, weight and activation L2/RMS, fixed-batch loss and batch size |
| `confusion` | `data/confusion_matrices.json` | Model-keyed 10 × 10 raw test counts, with true classes as rows and predicted classes as columns |
| `samples` | `data/demo_images.json` | Demo ID, true class, test index, size, and original PNG path |
| `landscape_pattern` | `data/landscapes/{model}.json` | Alpha and beta coordinates, loss grid, center, and checkpoint protocol |
| `feature_pattern` | `data/features/{model}/{image_id}.json` | Prediction, true-class Grad-CAM, and maps for recorded channel IDs |
| `ablation_pattern` | `data/ablations/{model}/{image_id}.json` | Baseline and one recorded channel or residual branch intervention with prediction and downstream change |
| `probes` | `data/linear_probes.json` | Model and representation ID, dimension, validation accuracy, and sample counts |
| `quality` | `data/quality_report.json` | Counts, completion state, and producer flags |

History and summary accuracy and error use percentage units. Prediction and intervention probabilities use fractions, and the UI converts them once at display. Null history and gradient values indicate unavailable measurements. Test accuracy is a final evaluation and has no history. The [capability matrix](../redesign/DATA_CAPABILITY_MATRIX.md) lists the recorded epochs of every measurement. Row-normalized confusion counts use each actual row sum.

The landscape grid is indexed as `loss_grid[betaIndex][alphaIndex]`. Locate the center by finding zero on both coordinate arrays. Plotted contours and surfaces interpolate visually between measured vertices. Point inspection and slices use the measured vertices. Each model uses separate perturbation directions.

Quantized maps store row-major integers from 0 through 255. Approximate decoded value is `min + pixels[y * width + x] * (max - min) / 255`. A constant map decodes to its minimum. The maps describe internal representations or attribution over input locations.

A recorded intervention uses the file’s original intervention ID and preserves the input PNG. Channel and branch interventions are single changes. Branch availability comes from the catalog and recorded ablation file. The `stem` probe describes the stem representation, which is distinct from the raw convolution `conv1`.
