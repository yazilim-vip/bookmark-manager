Issue: GitLab #9

# Proposal

## Why

The app is ready for daily use, but there is no release and no text that says how to get it. The first users work with a coding agent already. When the agent can install and update the app from one short text, a user needs no knowledge of Git, servers, or containers.

## What Changes

- A release is a tag, and its download holds only the `app` folder with its version. No build and no pipeline is needed.
- The documentation says how to run the app in three ways: a double click, any static file server, and one container command.
- A short text, "Give this to your agent", lets a coding agent install the app. The steps for the agent are in one file, which is also in the download.
- The same steps update the app, and they never touch the bookmark folder.

Out of scope:

- A container image of our own. A public web server image serves the folder.
- An update that starts by itself, a notice about a new version in the app, and an installer for the desktop.
- The guide with screenshots and the documentation site: `GitLab #10`.
- The public access to the repository: `GitLab #11`.

## Capabilities

### New Capabilities

- `packaging`: get, run, and update the app, by hand or with an agent.

### Modified Capabilities

None.

## Impact

- This repository: `app/version.txt`, `app/INSTALL.md` for an agent, `docs/install.md` for a person, `README.md`, `AGENTS.md`, and a test.
- The owner approves each release. The first one comes after this change and `GitLab #7` are merged.
