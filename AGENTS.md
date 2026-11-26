# ResNet Interactive Lab

- Inspect only relevant files before editing. Prefer small changes and preserve existing user work. Summarize changes and provide test commands.
- Preserve the Figma layouts, styling, navigation, visualizations, interactions, responsiveness, and presentation mode.
- Use the original Kaggle export as the sole source of experimental results. Surface missing data explicitly. Never fabricate or silently interpolate measurements.
- Resolve dataset paths through the manifest and verify model IDs and layer IDs against the export. Use the layer catalog as the authority for layer names and order.
- Distinguish training and test error, degradation and overfitting, and fixed-batch gradient measurements and optimization outcomes.
- Describe feature maps as internal activations and Grad-CAM as class-specific localization. Keep the original RGB input separate from changes in activations and predictions caused by ablation.
- Keep the site frontend-only. Support the precomputed interventions in the export. Keep training and inference offline.
- Verify data validation, type checking, production build, and repository-subpath asset loading before deployment.
- Keep the original source materials under _incoming/ intact. Keep secrets out of the repository and published files.
