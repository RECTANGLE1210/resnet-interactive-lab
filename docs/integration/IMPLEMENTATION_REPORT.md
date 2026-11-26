# Implementation report

## Import and integration

- Imported the eleven Figma source files from `_incoming/figma/`. The originals remain there. The active routes, shared controls, charts, and network diagrams are organized under `src/app/`, `src/pages/`, `src/components/`, and `src/features/`.
- Copied 234 Kaggle export files to `public/resnet-data/`. The repeat import verified all 234 SHA-256 hashes with zero copies. The production output contains the same 234 files byte for byte. The largest is 12,607,100 bytes.
- Preserved the dark palette, typography, sidebar, panels, and seven-scene presentation. Removed the duplicate active prototype files once the replacements were verified. The only remaining source match for “placeholder” describes an unknown token in a manifest path.
- Centralized runtime schemas, asset paths, request deduplication, bounded model-image caching, and data adapters under `src/lib/data/` and `src/types/`.

## Laboratories

| View | Measured functionality |
| --- | --- |
| Overview and Methodology | Manifest and quality metadata, final full-split results, research protocols, and real training preview |
| Lab 01 | Training and validation selections, epoch playback, architecture inspector, final metrics, and raw or row-normalized confusion matrices |
| Lab 02 | Real layer catalog and indexed gradients, linked network and heatmap selection, linear and log profiles, and four recorded metrics |
| Lab 03 | Four 65 × 65 grids, two synchronized Plotly 3D views, contours, both slice directions, and measured coordinate inspection |
| Lab 04 | Original CIFAR-10 PNGs, recorded activation channels, Grad-CAM, single recorded channel or residual branch interventions, and linear probes |
| Presentation | Seven scenes with keyboard navigation. The interactive scenes reuse the production views and recorded dog-to-cat intervention. |

## Verification

| Command or check | Result |
| --- | --- |
| `npm run import:assets` | 234 files matched by SHA-256 on repeat import |
| `npm run validate:data` | Passed 209 JSON files, including 728 history rows, 40,260 gradient rows, 96 feature pairs, 96 ablation pairs, 29,280 interventions, and the guided regression |
| `npm run typecheck` | Passed with strict TypeScript |
| `npm run lint` | Passed with zero lint errors |
| `npm run test` | 19 Vitest tests passed |
| `npm run build` | Passed with relative and explicit repository bases |
| `npm run test:e2e` | 12 Chromium tests passed, including 3D rendering and camera synchronization, contour and slice views, hash-route refresh, data retry, and viewport widths 1440, 1280, 768, and 390 |
| GitHub Actions preparation | Both workflow files parsed and their triggers, checks, deployment permissions, and artifact path were verified locally |

The original Figma homepage and the implemented overview, landscape, and mobile ablation views were captured and compared in Chromium. Node.js 24.15.0 and npm 11.12.1 were used. The Google Drive volume failed while npm wrote dependency files, so the checks ran in a temporary local copy. The source and configuration tested there matched the project files.

## Limitations and release

Plotly is loaded on demand and accounts for a roughly 4.6 MB uncompressed JavaScript chunk. The build reports its size. Browsers without WebGL can use the contour and slice views. The experiment covers one CIFAR-10 run, local loss slices, fixed-batch gradients, and the interventions in the export.

The GitHub Pages workflow is prepared. GitHub-hosted CI and publication await a remote repository and Pages configuration. See the [deployment guide](../DEPLOYMENT.md).
