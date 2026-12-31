Issue: #2

# Proposal

## Why

The steps for an agent look for bookmarks only directly in the app folder. When the bookmark folder is deeper in it, an update deletes the bookmarks together with the old app folder. A test with a fresh agent found this after the release of v0.3.0.

## What Changes

- The steps search the app folder at any depth, before the update and before the deletion.
- The steps ask before a file goes that is not a part of the app.
- The steps say what happens without an answer of the user, and how a later run ends such an update.

Out of scope: a change of the app, and a new release. An agent reads the steps from `main`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `packaging`: an update by an agent never deletes a bookmark file.

## Impact

`app/INSTALL.md` only.
