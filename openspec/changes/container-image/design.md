# Design

## Context

The app is one folder of static files. The browser reads and writes the bookmarks, so a server never sees them. The workflow "Release" makes the tag and the package after all checks passed.

## Decisions

### The base is `nginxinc/nginx-unprivileged:alpine-slim`, pinned by its digest

It runs without root rights, listens on port 8080, and exists for amd64 and arm64. A digest gives the same base in the test and in the release. A new release takes a newer digest.

### The `Dockerfile` only copies files

It has no `RUN` line. So a build for the other processor type needs no emulation, and it is fast.

### The server says `Cache-Control: no-cache`

The browser then asks for each file again after an update. Without it, a page can mix files of two versions.

### The image is a job of its own after the release

Only this job gets the right `packages: write`, and it uses the token of the run. When it fails, the owner runs the failed job again, and the release stays as it is. It builds from the commit of the release.

### The test of the image is a test file

`test/image.test.mjs` builds the image, starts it, and compares each served file with `app/`. It runs in the job "Tests of the app", so the protection of `main` needs no change. On a computer without Docker it skips itself, because a contributor needs only Node.js and Chrome. In the workflow, a missing Docker fails it.

### The owner makes the image public once

GitHub creates the first image as private, and its API has no setting for this. The owner changes it in the settings of the package after the first release.

## Risks

- The organization can forbid public packages. The first release shows it, and the owner then allows them.
- The address stays `localhost:8080`, but a user who changes the way to run the app chooses the bookmark folder again when the port differs. The documentation says this already.
