# Application architecture

`src/app/AppProvider.tsx` stores the hash route, model, depth, epoch, layer ID, and image ID. Model and depth update together. Lab 02 and Lab 04 resolve layer availability against the measured catalog. Page-specific settings, including plot scales and intervention toggles, live in their respective views.

`src/pages/` contains the seven lazy-loaded routes. The learning interface uses a light semantic palette, horizontal desktop navigation, a mobile menu, and shared disclosures for advanced analysis. The presentation imports the production gradient, landscape, and feature workspaces.

`src/lib/data/loader.ts` validates the manifest and endpoint responses. The manifest defines the URLs and parameterized patterns. The repository resolves paths beneath `resnet-data/` using Vite’s base URL. It deduplicates pending requests and retains a bounded set of model-image feature and ablation files. Failed requests are retryable. Views associate results with their selection so an earlier request cannot display data for the current model and image.

The introduction uses explicitly labeled conceptual diagrams and requests no experiment data. The gradient route creates an index by model, checkpoint epoch, and catalog layer ID. The landscape route fetches the two selected grids and imports Plotly dynamically. Scatter profiles are SVG. Gradient heatmaps and quantized feature maps use Canvas. Activation and ablation files load for the current model and image, and ablations load for the selected example. Grad-CAM and probe views mount when their disclosures open.

Production builds are static. Hash routes survive refresh on GitHub Pages. The default base is relative and `VITE_BASE_PATH` can provide an explicit subpath. Tests build under `/resnet-interactive-lab/` and access the real deployed asset paths.
