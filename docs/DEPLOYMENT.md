# Deploy to GitHub Pages

Use Node.js 24 LTS. From the project root, verify the release locally.

```powershell
npm.cmd ci
npm.cmd run check
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

Create or select a GitHub repository with `main` as its default branch. Select **Settings → Pages → Build and deployment → GitHub Actions**. Add a remote using the URL for that repository, then stage, review, commit, and push.

```powershell
git status --short
git add -- .github .gitignore AGENTS.md README.md docs index.html package.json package-lock.json tsconfig.json vite.config.ts eslint.config.mjs vitest.config.ts playwright.config.ts public scripts src tests
git diff --cached --stat
git commit -m "Implement ResNet Interactive Lab"
git remote add origin https://github.com/USERNAME/REPOSITORY.git
git push -u origin main
```

If `origin` already points at the intended repository, use the existing remote. The Pages workflow runs on pushes to `main` or through **Actions → Deploy to GitHub Pages → Run workflow**. It verifies the data and app, reads the Pages base path, then publishes `dist/`. The production dataset stays under `public/resnet-data/` so Vite includes it in the artifact.

A repository at `https://USERNAME.github.io/REPOSITORY/` supports direct links such as `https://USERNAME.github.io/REPOSITORY/#lab4`. Vite defaults to a relative base. To reproduce a configured subpath locally, use:

```powershell
npm.cmd run build -- --base=/REPOSITORY/
npm.cmd run preview -- --base=/REPOSITORY/
```

Open the printed preview URL with `/REPOSITORY/#lab4` and refresh. [GitHub Pages deployment guide](https://vite.dev/guide/static-deploy.html#github-pages)
