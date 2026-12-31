Issue: #5

# Proposal

## Why

To run the app in a container, a user downloads the app first and mounts it into a web server image. An image of our own needs one command and no download.

## What Changes

- Each release also publishes the image `ghcr.io/yazilim-vip/bookmark-manager`, with the version as its tag and `latest`, for amd64 and arm64.
- The image holds the app folder and a small web server, and runs without root rights.
- The checks of a pull request build the image and test it.
- The documentation shows one container command that needs no download.

Out of scope: bookmarks inside the container, another registry, and an example for Compose or Kubernetes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `packaging`: a container needs no download of the app.
- `contributing`: the checks test the image, and a release publishes it.

## Impact

- New: `Dockerfile`, `.dockerignore`, the settings of the web server, and `test/image.test.mjs`.
- Changed: `.github/workflows/release.yml`, `docs/install.md`, `AGENTS.md`, and the version 0.4.0.
