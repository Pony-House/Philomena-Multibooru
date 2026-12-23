# GitHub Actions

- [format.yml](format.yml) runs formatting and type checks independently on every push. Keep the matrix entries aligned with [package scripts](../../package.json). Preserve independent failure reporting.
- [release.yml](release.yml) calls [static.yml](static.yml) for published stable releases tagged `X.Y.Z` or `vX.Y.Z`. Keep deployment concurrency in the called workflow so all triggers share the same Pages queue.
- [static.yml](static.yml) controls Pages triggers, permissions, concurrency and artifact upload. Keep both checks before the build so manual deployments also validate the project. Limit Pages write permissions to deployment.
- When modifying workflows, verify triggers and job order. Reproduce the relevant commands locally with the committed Yarn lockfile. For deployment changes, inspect `dist/`, including the generated 404 fallback, and verify the preview before publishing.
