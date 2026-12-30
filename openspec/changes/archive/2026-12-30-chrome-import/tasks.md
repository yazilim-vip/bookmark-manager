# Tasks

## 1. The export file

- [x] 1.1 Add the scanner for the export: titles, addresses, times, character references, nested and empty folders, and the bookmark bar. Verify that `node --test` passes one test for each scenario of "Import the export file of Chrome", "Folders keep their structure", and the refused files, with an invented export
- [x] 1.2 Add the choice of the new records, the count of the skipped ones, and the undo by line. Verify that `node --test` passes one test for each scenario of "A second import adds no duplicate" and "An import can be undone", and that an import of 5000 bookmarks takes less than one second

## 2. The dialog

- [x] 2.1 Add the dialog with the steps, the choice of the file, the summary, the undo, and the messages for a wrong file and a failed save. Add its buttons to the empty list and above the list, and the line about Chrome to the start screen. Verify in headless Chrome one test for each scenario of the page, over http and as an opened file, with the keyboard, in both themes, and at 360 pixels
- [x] 2.2 Update `AGENTS.md` and `docs/architecture.md`. Verify that each named command runs as written
- [x] 2.3 The owner imports the own export of Chrome in the app. Done when the numbers of the summary match the export, and the issue records the numbers without any bookmark

## Workflow follow-up

- After the merge, update the `Spec:` line of the issue, and close the issue.
