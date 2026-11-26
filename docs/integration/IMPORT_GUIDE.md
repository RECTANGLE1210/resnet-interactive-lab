# Import the original assets

The active app and public data are already integrated. Keep the source materials under `_incoming/` as received.

| Source | Destination |
| --- | --- |
| Eleven Figma files directly in `_incoming/figma/` | Initially copied into `src/`, then refactored into the active routes and components |
| Kaggle export contents in `_incoming/kaggle/` | `public/resnet-data/` |

The dataset manifest belongs at `public/resnet-data/manifest.json`. Preserve each relative path within the Kaggle export.

```powershell
npm.cmd run import:assets
npm.cmd run validate:data
```

The import command compares SHA-256 hashes, keeps equal files, and reports conflicts before copying. It recognizes the integrated frontend and preserves it on repeat imports. Inspect a conflicting file against the original export before deciding whether it belongs in a separate run or needs restoration.
