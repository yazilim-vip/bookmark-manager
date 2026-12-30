Issue: GitLab #6

# Proposal

## Why

The user keeps bookmarks to find them again. Today the app shows one long plain list without a search. The list, the folders, and the search are the screen that is used most, and with them the first version is ready for daily use.

## What Changes

- The app gets the approved layout: the folders on the left, and the search and the list beside them.
- The folders nest. Each one has a colour and a count, and it also shows the bookmarks of the folders in it.
- The search looks in every folder, at the title, the address, the tags, the folder, and the note. It finds Turkish words also when they are typed without Turkish letters.
- The list can be sorted by name or by the newest.
- The keyboard reaches everything, and on a narrow screen the folders open from a button.
- A change by an agent keeps the open folder, the search, and the focus.

Out of scope:

- Every action that writes: add, edit, delete, restore, the list of deleted bookmarks, and the change of a folder. They come with `GitLab #7`, together with their buttons.
- The button for the dark theme. The app follows the theme of the computer.
- The bookmarklet: `GitLab #8`.

## Capabilities

### New Capabilities

- `browse-and-search`: find a bookmark by folder, or by a word in it.

### Modified Capabilities

None. The folder access, the notices, and the import keep their behaviour, and they move into the new layout.

## Impact

- This repository: a new file in `app/` for the tree and the search, a new layout of the page, new texts, and tests. The plain list goes away.
- No dependency at run time, and no deployment.
