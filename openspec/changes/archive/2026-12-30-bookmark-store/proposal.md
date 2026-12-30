Issue: GitLab #4

# Proposal

## Why

The user wants to tell a coding agent of any provider to add, edit, or remove bookmarks. For that, the app and the agent must share one local file, and neither may lose the changes of the other.

## What Changes

- The user chooses a folder. The app remembers it, and asks for permission again when the browser needs it.
- The folder holds `bookmarks.jsonl`, with one record on each line. A record is a bookmark or a folder, so an empty folder also stays.
- The app shows a change by an agent without a reload.
- The app changes only the lines that a change is about. It keeps and names a line that it cannot read.
- The app puts an `AGENTS.md` with the rules for an agent into the folder.
- The app shows the approved screens for the first start, permission, an unsupported browser, a broken line, and a folder without write access.

Out of scope:

- The import from Chrome: `GitLab #5`.
- The folder tree, the search, and the approved list: `GitLab #6`. This change shows a plain list, to prove that the file is read.
- Add, edit, delete, and restore on screen: `GitLab #7`. This change builds the safe write that they use.
- The container and the ways to deliver the app: `GitLab #9`.

## Capabilities

### New Capabilities

- `bookmark-store`: keep bookmarks in one local file that the app and an agent both change safely.

### Modified Capabilities

None.

## Impact

- This repository gets its first code: the app in `app/`, and its tests in `test/`.
- `AGENTS.md` and `docs/architecture.md` change with it.
- No dependency at run time, and no deployment.
