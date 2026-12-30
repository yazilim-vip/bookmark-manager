# Tasks

## 1. The tree and the search

- [x] 1.1 Add the folder tree with its order, counts, colours, and the entry for bookmarks without a folder. Verify that `node --test` passes one test for each scenario of "Browse by folder" that needs no page
- [x] 1.2 Add the search and the sort order. Verify that `node --test` passes one test for each scenario of "Search in every folder", "Turkish letters", and "Sort the list" that needs no page

## 2. The page

- [x] 2.1 Build the approved layout with the folders, the search, the list, the notices, the import, and the choice of another folder. Verify in headless Chrome one test for each scenario of the page, over http and as an opened file for the first view, and that all earlier tests pass
- [x] 2.2 Add the keyboard and the narrow layout. Verify in headless Chrome one test for each scenario of "Use the keyboard" and "Narrow screens", and the contrast in both themes
- [x] 2.3 Measure the first view and the search with 5000 bookmarks in headless Chrome. Verify the limits of "Many bookmarks"
- [x] 2.4 Update `AGENTS.md` and `docs/architecture.md`. Verify that each named command runs as written
- [x] 2.5 The owner browses a folder and uses the search with the own bookmarks. Done when the owner accepts the screen, and the issue records it without any bookmark

## Workflow follow-up

- After the merge, update the `Spec:` line of the issue, and close the issue.
- Tell the owner that the first usable version is ready, with a new package for the target computer.
