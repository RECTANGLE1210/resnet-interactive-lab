# Deploy to GitHub Pages

Use Node.js 24 LTS. From the project root, verify the release locally.

```powershell
npm.cmd ci
npm.cmd run check
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

The existing remote is [RECTANGLE1210/resnet-interactive-lab](https://github.com/RECTANGLE1210/resnet-interactive-lab). Confirm **Settings → Pages → Build and deployment → GitHub Actions**, then review and commit the redesign.

```powershell
git status --short
git add -- src tests docs README.md package.json package-lock.json
git diff --cached --stat
git commit -m "Redesign ResNet Lab as an interactive exhibition"
git push -u origin main
```

`package.json` and `package-lock.json` belong in the commit because the redesign adds a bundled font package.

The Pages workflow runs on pushes to `main` or through **Actions → Deploy to GitHub Pages → Run workflow**. It verifies the data and app, reads the Pages base path, then publishes `dist/`. The production dataset stays under `public/resnet-data/` so Vite includes it in the artifact.

A repository at `https://rectangle1210.github.io/resnet-interactive-lab/` supports direct links such as `https://rectangle1210.github.io/resnet-interactive-lab/#lab4`. Vite defaults to a relative base. To reproduce a configured subpath locally, use:

```powershell
npm.cmd run build -- --base=/resnet-interactive-lab/
npm.cmd run preview -- --base=/resnet-interactive-lab/
```

Append `#lab4` to the printed preview URL, load it directly, and refresh. [GitHub Pages deployment guide](https://vite.dev/guide/static-deploy.html#github-pages)
