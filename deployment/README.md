# Hypothesis website

Run `npm run build` from the repo root. The static app is exported to `dist/`. Both versions of the homepage mesh are built from the same `public/surface.svg`.

The Cloudflare Worker entry point is `deployment/hypothesis.mjs`. Bind `dist/` as static assets named `ASSETS`, set `run_worker_first` to true and use directory indexes with trailing slashes. The two custom domains share this Worker.

- `hypothesis.fevdanlabs.com` serves the product overview.
- `app.hypothesis.fevdanlabs.com` serves the research workspace.

The company catalog is a separate site. The product entry in `catalog.html` belongs in its software list once both domains are live. Do not replace the company homepage with this fragment.

Run `node tests/workflows.cjs`, `node tests/analysis.cjs`, `node tests/homepage.cjs` and `node tests/website.mjs` after building. Smoke-test the workspace by toggling the theme and reloading. Verify the blue mesh is visible in both themes and the sample study opens from the product page.

Browser storage is origin-specific. To move existing research from the private preview, download a backup in Profile and restore it on the app domain before creating new records. Restore replaces the destination workspace.
