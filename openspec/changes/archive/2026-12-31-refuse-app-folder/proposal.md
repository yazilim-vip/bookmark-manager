Issue: #11

# Proposal

## Why

An update replaces the folder of the app. A user who chose that folder for the bookmarks can lose them, and the app gave no warning.

## What Changes

- The app starts no bookmark file in its own folder, and says why.
- Bookmarks that are there already stay in reach, with a notice to move them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `bookmark-store`: the folder of the app is no place for bookmarks.

## Impact

`app/folder.js`, `app/app.js`, `app/texts.js`, and their tests. The browser does not show the folder above the chosen one, so the app cannot notice a folder inside `app`. The steps of an update look for that case.
