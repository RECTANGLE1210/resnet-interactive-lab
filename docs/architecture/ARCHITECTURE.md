# Application architecture

`src/app/AppProvider.tsx` stores the hash route and the network depth. Epochs, layers, images, scales, and interventions belong to the figure that shows them, so a choice in one figure cannot change another. Layers are resolved against the measured catalog.

`src/lib/data/capabilities.ts` decides which controls may exist. `coverageOf` classifies a measurement from its recorded values as a series, sparse snapshots, a final value, or missing. `EpochControl` renders nothing for the last two and stops only at measured epochs for the others. `interventionSupport` returns the recorded intervention for a selection or the reason there is none. An active intervention is stored with a key of model, image, layer, and channel, and any change of selection clears it.

`src/pages/` contains the seven lazy-loaded routes. Figures live in `src/features/`, shared charts and controls in `src/components/`, and color and type tokens in `src/styles/index.css`. The presentation imports the production figures and passes `compactView` to leave out the surrounding text. See the [visual specification](../redesign/VISUAL_DESIGN_SPEC.md).

`src/lib/data/loader.ts` validates the manifest and endpoint responses. The manifest defines the URLs and parameterized patterns. The repository resolves paths beneath `resnet-data/` using Vite’s base URL. It deduplicates pending requests and retains a bounded set of model-image feature and ablation files. Failed requests are retryable. Views associate results with their selection so an earlier request cannot display data for the current model and image.

The introduction uses explicitly labeled conceptual diagrams and requests no experiment data. The gradient route creates an index by model, checkpoint epoch, and catalog layer ID. The landscape route fetches the two selected grids and imports Plotly dynamically. Line charts and the gradient figure are SVG. Gradient maps and quantized feature maps use Canvas. Activation and ablation files load for the current model and image, and ablations load for the selected example. Grad-CAM and probe views mount when their disclosures open.

Production builds are static. Hash routes survive refresh on GitHub Pages. The default base is relative and `VITE_BASE_PATH` can provide an explicit subpath. Tests build under `/resnet-interactive-lab/` and access the real deployed asset paths.
