# Data capability matrix

What the Kaggle export `oneshot_cifar10_seed42_v3` contains, and therefore which controls each figure may have. Counts and ranges were read from the JSON files in `public/resnet-data/`, not from earlier documentation.

## Coverage kinds

The app classifies a measurement with `coverageOf` in `src/lib/data/capabilities.ts`. It looks at recorded values, so an epoch column full of nulls does not count as a history.

| Kind | Meaning | Controls allowed |
| --- | --- | --- |
| `series` | A value at every recorded epoch | Slider and replay |
| `snapshots` | Values at some epochs | Slider and replay that stop only at those epochs |
| `final` | One value from the finished network | Static comparison, no time control |
| `none` | No value | "Unavailable", no control |

## Matrix

| Measurement | File | Recorded at | Kind | Scope | Interaction |
| --- | --- | --- | --- | --- | --- |
| Training error, loss and accuracy curves (`train_curve_*`) | `training_history.json` | Epochs 1–182 | `series` | Fixed subset of 2,048 training images | Slider, replay, comparison |
| Augmented training loss and accuracy (`train_aug_*`) | same | Epochs 1–182 | `series` | Training batches | Same, under "Every recorded training measurement" |
| Validation error, loss and accuracy (`val_*`) | same | Epochs 1–182 | `series` | Fixed subset of 2,000 images | Slider, replay, comparison |
| Full validation (`val_full_*`) | same | 19 epochs: 10, 20, … 180, 182 | `snapshots` | 5,000 images | Slider with 19 stops |
| Learning rate | same | Epochs 1–182 | `series` | 0.1, then 0.01 from epoch 92 and 0.001 from 137 | Slider, and markers on other curves |
| Final training error and loss | `model_summary.json` | Epoch 182 | `final` | 45,000 images | Static bars |
| **Test accuracy and test loss** | same | **Epoch 182 only** | **`final`** | 10,000 images | Static arrows |
| Confusion matrices | `confusion_matrices.json` | Epoch 182 | `final` | 10,000 test images | Network, counts or row percentages, cell |
| Gradients: activation and weight, L2 and RMS | `gradient_profiles.json` | Epochs 0–182 | `series` | One batch of 32 training images, 40,260 rows, no nulls or zeros | Slider, replay, layer, measure, scale |
| Loss landscapes | `landscapes/*.json` | Epoch 182 | `final` | 65 × 65 points, 1,024 training images | Rotate, zoom, pick a point, slice |
| Feature maps | `features/**` | Epoch 182 | `final` | 24 images × 4 networks, 8 channels per layer | Image, network, stage, layer, channel |
| Grad-CAM | same | Epoch 182 | `final` | True class, last block | Overlay opacity |
| Channel and branch interventions | `ablations/**` | Epoch 182 | `final` | 29,280 single interventions | On and off |
| Linear probes | `linear_probes.json` | Epoch 182 | `final` | 76 probes, 10 or 28 positions | Position and depth |

No file contains a test metric for any epoch before 182. The history rows have no test field at all.

## Interventions

| Selection | Recorded? | Behaviour |
| --- | --- | --- |
| A displayed channel of a convolution | Yes, for all 28,416 displayed channels | The switch shows the recorded prediction |
| The layers of a residual block | Yes, for ResNet-20 (9 blocks) and ResNet-56 (27 blocks) | The switch shows the recorded prediction |
| One channel of a block output | No | The switch controls the block's layers and says so |
| A branch in a plain network | No, a plain block has no separate branch | The switch is disabled and gives the reason |
| A channel outside the eight recorded ones | No | The first recorded channel opens, with a notice |
| Two interventions at once | No | Not offered |
| A new image | No | Not offered |

Internal maps after an intervention were not recorded, only the new probabilities and one summary map of the downstream change. The page therefore says that the other maps show the network before the switch.

## Facts that shaped the design

- Plain-56 has a higher training subset error than Plain-20 at all 182 epochs. ResNet-20 and ResNet-56 trade places until epoch 88.
- Plain and residual networks of equal depth have equal parameter counts: 269,722 and 853,018.
- ResNet-56 has a training subset error of exactly 0 at many epochs from 135 on. Zero is a measurement and is drawn as one.
- At epoch 0 the gradient batch loss of ResNet-56 is about 1,361, while uniform guessing gives about 2.3. Gradients at that epoch are up to four orders of magnitude larger than in Plain-56.
- At epoch 2 the two 56-layer losses are close (1.96 and 1.86), and the gradient at the first block is 4.5 times larger in ResNet-56. From epoch 92 on, Plain-56 has the larger gradient there at 85 of 91 epochs.
- The two landscapes of a pair use the same direction seed but different directions, because each is rescaled to its own network.
- `conv1` channel 3 of ResNet-56 is recorded for all 24 images and changes 16 of the 24 answers. Across all single-channel interventions in ResNet-56, 1% change the answer. The channel is not a dog detector.

## Not recorded

- Repeated runs or other seeds, so there are no error bars.
- The path of the optimizer, so the landscapes show no trajectory.
- Whether batch normalization was in training or evaluation mode for the gradient measurements. The earlier site stated evaluation mode. The new page does not.
