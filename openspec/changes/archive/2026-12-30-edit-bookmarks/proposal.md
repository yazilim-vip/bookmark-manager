Issue: GitLab #7

# Proposal

## Why

Today only an agent, or an import, can change the bookmarks. For one new address or one wrong title, a request to an agent is slower than a form. The user also needs a way back after a mistake.

## What Changes

- The user adds a bookmark with a button, and edits one in a form beside the list. A field saves when the user leaves it.
- The user deletes a bookmark, and restores it from the list of deleted bookmarks.
- The user adds, renames, and moves a folder, and deletes an empty one.
- Each change can be undone, step by step, until the page closes.
- When an agent changed the same field, the user chooses the value that stays.
- The button "Başka klasör seç" names the open folder on the disk in its tooltip.

Out of scope:

- A change of many bookmarks at once, and drag and drop. An agent does the first one.
- The final removal of a deleted bookmark from the file.
- The button for the dark theme. The app follows the theme of the computer.
- The bookmarklet: `GitLab #8`.

## Capabilities

### New Capabilities

- `edit-bookmarks`: add, edit, delete, and restore a bookmark on screen, change the folders, and undo a change.

### Modified Capabilities

None. Each change is saved by the rules of `bookmark-store`.

## Impact

- This repository: a new file in `app/` for the changes of the text, the form, two dialogs, the list of deleted bookmarks, new texts, and tests.
- No change of the file format, no dependency at run time, and no deployment.
