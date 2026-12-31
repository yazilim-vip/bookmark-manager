Issue: #5

# Proposal

## Why

A person had to start each release after the merge. The merge is already the decision, so the start by hand is only one more step.

## What Changes

- A merge with a new version makes the release and publishes the image.
- A change of the app without a new version fails the check of its pull request.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contributing`: the merge makes the release.

## Impact

`release.yml`, `checks.yml`, `CONTRIBUTING.md`, and `AGENTS.md`.
