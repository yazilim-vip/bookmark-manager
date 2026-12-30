# Retrospective

## As planned

- The tree, the search, the sort order, the keyboard, and the narrow layout work as the spec says. The owner opened the app and accepted the screen.
- With 5000 bookmarks in 100 folders, the first view takes about 0.15 seconds, and the slowest letter of a search about 0.06 seconds. The page holds all rows, as the design says.

## Deviations

- Task 2.1: an empty folder is only in the tree, as in the mockup. The plain list showed it as a section, so the tests of `chrome-import` and `bookmark-store` now open it from the tree.
- Task 2.1: after an import that added something, the app shows all bookmarks and ends the search. No document said what happens to an open search.
- Task 2.1: the name of the chosen folder on the disk is no longer on the screen, because the mockup has no place for it.
- Task 2.2: the search does not get the focus at the start, and Enter in an empty search opens nothing. The mockup does both. With the focus in the search, the key `/` would be typed as text.

## To keep

None.
