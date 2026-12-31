# Tasks

No task starts before the owner merged this plan.

## 1. Build

- [x] 1.1 Write the `Dockerfile`, the `.dockerignore`, and the settings of the web server. Check: the image builds for amd64 and arm64.
- [x] 1.2 Write `test/image.test.mjs`. Check: it passes with a read-only container without root rights, each file of `app/` is served unchanged, and the test skips itself without Docker.
- [x] 1.3 Add the image job to `.github/workflows/release.yml`. Check: actionlint finds nothing, and only this job can write packages.
- [x] 1.4 Show the command in `docs/install.md`, name the image in `AGENTS.md`, and set the version 0.4.0 with its notes. Check: the site builds, and all tests pass.

## Workflow follow-up

- The owner starts the release v0.4.0.
- The owner makes the package public in its settings.
- Without an account, pull the image for both processor types, run the documented command, and open the app in Chrome.
