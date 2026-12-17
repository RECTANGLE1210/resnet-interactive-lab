# Final implementation report

The redesign is complete in the working tree and ready to deploy. Nothing has been committed, pushed or deployed. The live site still shows the previous version.

## Test accuracy

**Test accuracy was recorded only at epoch 182, once per network.** The export has no test value for any earlier epoch. The site shows it as a static comparison: Plain-20 89.95%, Plain-56 86.97%, ResNet-20 91.66%, ResNet-56 92.58%. It has no slider and no replay, and replaying the training curves does not touch it. The same holds for final training error and the confusion matrices.

## What changed

| Page | Before | Now |
| --- | --- | --- |
| Introduction | Two static block pictures and a toggle | One block where the shortcut and the size of F(x) change the output signal |
| Degradation | Equal-depth comparison, with test accuracy on an epoch slider | Final training error by depth, training curves with replay, and test accuracy as a separate static figure |
| Gradient Flow | Opened at epoch 0, with networks and profile apart | Both networks and the profile on one axis, opening at epoch 2, with a caution at epoch 0 |
| Loss Landscape | Small plots with two color bars | Large linked plots, one scale, a slice, and the share of points below chance loss |
| Feature Learning | Five panels, with the ablation far from the prediction | A network made of recorded feature maps, with the switch on the selected map and the prediction beside it |
| About | Cards | One article with a table of what was measured and when |
| Presentation | Seven scenes | The same seven scenes with the new figures. The arrow keys, Escape, Exit and Reset work. |

All routes are unchanged: `#overview`, `#lab1` to `#lab4`, `#method`, `#presentation`.

### Removed on purpose

- The Fullscreen button on each landscape plot. Presentation mode shows the plots in a full window.
- Free zoom and hiding single curves in the training charts. Five comparisons and the "From 92 on" range replace them.

## Code

- **New:** `capabilities.ts` derives coverage and intervention support from recorded values. `format.ts` and `scale.ts` hold number and axis formatting. New figures live in `src/features/`.
- **Data adapters:** existing adapters, schemas, loader and cache are unchanged. The new capability module reads their output.
- **State:** only the route and the network depth are shared. Each figure owns its epoch, layer, image and intervention.
- **Dependency:** `@fontsource-variable/source-serif-4` (SIL OFL 1.1), bundled with the site.
- **Unchanged:** raw data, GitHub Actions workflows, Vite base path, scripts and `_incoming/`.

`AGENTS.md` still asks to preserve the Figma layouts and styling. The redesign brief replaced that instruction for this work, so the line is now out of date. The file was not edited.

## References

Twelve pages were opened, as listed in [DESIGN_RESEARCH.md](DESIGN_RESEARCH.md). CNN Explainer loaded only its header and image gallery, so its interaction was not observed. The two papers cited on the About page are referenced as sources.

## Verification

The checks ran in a local copy of the project because npm is unreliable on the Google Drive volume. Node.js 24.15.0, npm 11.12.1, Windows 11.

| Command | Result |
| --- | --- |
| `npm ci` | Passed, 174 packages |
| `npm run validate:data` | Passed, 209 JSON files and 24 images |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | 34 of 34 passed (20 existing, 14 new) |
| `npm run build` | Passed. Vite warns about the 4.6 MB Plotly chunk, which loads only on the landscape page and its scene. |
| `npm run test:e2e` | 22 of 22 passed in Chromium, built under `/resnet-interactive-lab/` |
| Data comparison | 234 files identical in `_incoming/kaggle`, `public/resnet-data` and the build (SHA-256) |
| axe-core scan | No violations on seven pages at 1440 and 390 px |

`npm run check` runs the five checks from data validation to build.

The 13 earlier browser scenarios were rewritten for the new interface, and the behaviour they covered is still tested, apart from the removed features listed above. New tests cover final-only metrics during replay, sparse epochs, zero against missing, unsupported interventions, clearing an intervention on every selection change, the WebGL fallback and keyboard use.

Screenshots cover every page at 1920 × 1080, 1440 × 900, 1280 × 800, 768 × 1024 and 390 × 844, plus 14 states. Three refinement passes are described in [REFINEMENT_REPORT.md](REFINEMENT_REPORT.md).

## Known limits

- Tests and captures used Chromium only. Firefox, Safari and real phones were not tested.
- No students and no screen reader were involved in the evaluation.
- The gradient file is 12.6 MB and takes time on a slow connection. The page shows a loading state.
- The evidence is one run per network with seed 42 on CIFAR-10.

## Deploy

Follow [DEPLOYMENT.md](../DEPLOYMENT.md). `package.json` and `package-lock.json` changed and must be committed with the source, or the build on GitHub will fail.
