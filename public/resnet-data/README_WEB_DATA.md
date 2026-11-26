# ResNet One-Shot Kaggle CIFAR-10 Web Data

Copy all contents of this ZIP into `public/resnet-data/` of your frontend.
Read `manifest.json` for available URLs; check `data/quality_report.json` before showing full/completed labels.

- `data/training_history.json`: per-model epoch loss/accuracy curves (train/val)
- `data/gradient_profiles.json`: epoch x conv/block x model weight/activation gradient L2/RMS
- `data/landscapes/{model}.json`: alpha/beta/loss_grid for Plotly Surface/Contour
- `data/features/{model}/{image_id}.json`: channel heatmaps and Grad-CAM
- `data/ablations/{model}/{image_id}.json`: causal ablation, probabilities/deltas
- `data/linear_probes.json`: layer-wise probe accuracy
- `data/layer_catalog.json`: stable layer IDs and shapes
- `images/*.png`: original CIFAR-10 images

Important: no pixel-level dog image reconstruction from a classification network.
