# Automatic publication (active)

`.github/workflows/deploy.yml` builds and tests every pull request without deployment credentials. A merge to `main` tests, builds and deploys `main` to GitHub Pages (Settings > Pages > Source: GitHub Actions). It never merges PRs or approves its own changes; never enable auto-merge.

Every code change goes through a PR and the owner's explicit OK before merge. The old manual path (`scripts/deploy.ps1` pushing to `gh-pages`) is no longer used.

The workflow uses the repository path `/dahabology`. A custom domain needs a reviewed SITE_URL/BASE_PATH change. A test or build failure blocks publication.
