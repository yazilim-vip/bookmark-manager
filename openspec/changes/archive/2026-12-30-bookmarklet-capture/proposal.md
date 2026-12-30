Issue: GitLab #8

# Proposal

## Why

To save the page that is open in the browser, the user copies the address, opens the dialog, and types the title. A browser extension would do it, but the user often cannot install one.

## What Changes

- The app offers a button that the user drags to the bookmarks bar of the browser (a bookmarklet).
- When the app runs over `http` or `https`, for example on `localhost`, the button opens the app with the filled dialog for a new bookmark.
- When the app was opened as a file, the button copies the title and the address. The user pastes them in the app, and the filled dialog opens.
- A pasted web address opens the dialog too, also without the button.
- The user always confirms the save.

Out of scope:

- A browser extension.
- The content, a picture, or the selected text of a page.
- A save without the dialog.
- More than one address in one paste. The import and an agent do that.

## Capabilities

### New Capabilities

- `bookmarklet-capture`: bring the address and the title of an open page into the dialog for a new bookmark.

### Modified Capabilities

None. The dialog and its save keep the rules of `edit-bookmarks`.

## Impact

- This repository: one new file in `app/`, a part in the dialog for a new bookmark, new texts, tests, and the version 0.2.0.
- No change of the file format, no dependency at run time, and no deployment.
