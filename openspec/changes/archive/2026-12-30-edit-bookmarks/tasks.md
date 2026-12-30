# Tasks

## 1. The changes of the text

- [x] 1.1 Add the changes of one bookmark: add, edit, move, delete, and restore, each with its undo, the refusal of an address that exists, and the record of a folder that becomes empty. Verify that `node --test` passes one test for each scenario that needs no page
- [x] 1.2 Add the changes of a folder: add, rename, move, and delete, each with its undo. Verify that `node --test` passes one test for each scenario of "Change the folders" that needs no page, and that the rename of a folder with 5000 bookmarks takes less than one second

## 2. The page

- [x] 2.1 Add the form with the save by field, the messages, the choice after a change by an agent, and the queue of the saves. Verify in headless Chrome one test for each scenario of "Edit a bookmark" and "An agent changes the same bookmark"
- [x] 2.2 Add the dialogs for a new bookmark and for a folder, the delete, the list of deleted bookmarks, and the undo. Verify in headless Chrome one test for each scenario of these requirements, and that all earlier tests pass
- [x] 2.3 Add the keyboard, the three layouts of the form, and the tooltip with the name of the folder on the disk. Verify the contrast in both themes, the focus, and no sideways scroll at 360 pixels in headless Chrome, and the first edit also as an opened file
- [x] 2.4 Update `AGENTS.md`, `README.md`, and `docs/architecture.md`. Verify that each named command runs as written
- [x] 2.5 The owner adds, edits, deletes, and brings back a bookmark in the app. Done when the owner accepts it, and the issue records it without any bookmark

## Workflow follow-up

- After the merge, update the `Spec:` line of the issue, and close the issue.
- Remove this issue from the blockers of `GitLab #8`.
