# ResNet Interactive Lab

Explore why deeper plain CNNs can be harder to optimize and how residual connections change learning. The static website uses the original Figma design and measured PyTorch results from the Kaggle run `oneshot_cifar10_seed42_v3`.

| Lab | Interactive experiment |
| --- | --- |
| 01 · Depth & degradation | CIFAR architectures, 182 epochs of training and validation history, final evaluations, and test confusion matrices |
| 02 · Gradient flow | 40,260 fixed-batch gradient records with catalog-based layer inspection and a linked epoch heatmap |
| 03 · Loss landscape | Four measured 65 × 65 grids shown in 3D, 2D contours, and 1D slices |
| 04 · Feature explorer | Original CIFAR-10 images, activations, Grad-CAM, recorded interventions, and linear probes |

The seven-scene presentation reuses the lab views. Its guided demo explores the recorded `ResNet56/test_24/conv1/channel:3` intervention.

## Experiment

CIFAR-10 was split into 45,000 training, 5,000 validation, and 10,000 test images. All four models trained for 182 epochs with seed 42 and SGD. The following values are from final full-split evaluation in `model_summary.json`.

| Model | Training error | Validation accuracy | Test accuracy |
| --- | ---: | ---: | ---: |
| Plain-20 | 0.3756% | 90.32% | 89.95% |
| Plain-56 | 4.0244% | 87.24% | 86.97% |
| ResNet-20 | 0.2378% | 91.20% | 91.66% |
| ResNet-56 | 0.0089% | 92.52% | 92.58% |

Training degradation concerns fitting the training set. Gradient snapshots come from a fixed batch, and loss slices cover local directions around one checkpoint per model. Activation maps describe internal tensors. Each intervention uses a recorded image and one precomputed change.

## Local development

Use Node.js 24 LTS and npm. The site uses React, TypeScript, Vite, Tailwind CSS v4, SVG, Canvas, and a lazy-loaded Plotly.js bundle. It uses hash navigation and static JSON and PNGs. On Windows PowerShell, `npm.cmd` invokes npm without requiring PowerShell script execution.

```powershell
npm.cmd ci
npm.cmd run dev
```

The Kaggle export is already in `public/resnet-data/`. To import or compare the source assets from `_incoming/`, use `npm.cmd run import:assets`. The importer preserves existing files and checks SHA-256 hashes. See the [import guide](docs/integration/IMPORT_GUIDE.md).

```powershell
npm.cmd run check
npx.cmd playwright install chromium
npm.cmd run test:e2e
npm.cmd run build
npm.cmd run preview
```

`check` runs data validation, type checking, linting, Vitest, and the production build. Playwright builds and serves the site under a repository subpath. If the Google Drive volume reports write or file-lock errors for `node_modules`, copy the project to a short local directory and run the npm commands there.

| Path | Contents |
| --- | --- |
| `src/app/`, `src/pages/` | Application shell, shared selection, hash navigation, and routes |
| `src/components/`, `src/features/` | Figma components and scientific views |
| `src/lib/data/`, `src/types/` | Manifest repository, caching, adapters, runtime schemas |
| `public/resnet-data/` | Byte-identical scientific export |
| `scripts/`, `tests/`, `.github/workflows/` | Import, validation, automated tests, and CI |

See [architecture](docs/architecture/ARCHITECTURE.md), [data contracts](docs/integration/DATA_CONTRACTS.md), [implementation and verification report](docs/integration/IMPLEMENTATION_REPORT.md), and [GitHub Pages setup](docs/DEPLOYMENT.md).

## Research references

- Kaiming He et al., *Deep Residual Learning for Image Recognition*, CVPR 2016. [Paper](https://arxiv.org/abs/1512.03385)
- Hao Li et al., *Visualizing the Loss Landscape of Neural Nets*, NeurIPS 2018. [Paper and reference implementation](https://github.com/tomgoldstein/loss-landscape)
