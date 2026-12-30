# Design

## Context

See `proposal.md` for the reason. `docs/design/design-rules.md` and `docs/design/mockup.html` hold the approved look and behaviour. The app has a plain list in `app/app.js`, and it draws the list again after each change of the file.

## Goals / Non-Goals

**Goals:**

- The screen stays quick with 5000 bookmarks.

**Non-Goals:**

- To remember the open folder, the sort order, or the search after a reload. The browser stores only which bookmark folder the user chose.
- A search that tolerates typing errors, or that ranks its results.

## Decisions

### Keep the tree and the search apart from the page

A new file, `app/browse.js`, builds the folder tree with its counts and finds the matching bookmarks. It knows no page element, so its tests run in Node.js, like those of `app/format.js`.

### Compare text without case and accents

The search and the bookmarks go through the same steps: lower case by the Turkish rules, then the letters without their marks, and `ı` as `i`. So `is`, `iş`, `IS`, and `İŞ` find the same bookmarks. The cost is that a user cannot search for `ı` alone. This is a good trade, because many people type Turkish without its letters.

Each word of the search must be somewhere in the bookmark, in any field and in any order. The app prepares the text of each bookmark once for each version of the file, not at each key.

### Draw all rows, and let the browser skip the hidden ones

The page holds a row for each bookmark of the view, and the CSS property `content-visibility: auto` lets Chrome skip the layout of the rows outside the window. The alternative was a list that makes only the visible rows. It breaks the search of the browser on the page and the screen reader, and it needs much more code. Task 2.3 measures the result. When it misses the limit of the spec, the build stops, and the owner gets a proposal.

### Bookmarks without a folder have a place in the tree

An import from Chrome can bring many bookmarks without a folder. The mockup has no entry for them. The tree gets the entry "Klasörsüz" below the folders, only while such bookmarks and at least one folder exist.

### Order and colour

Folders stand in alphabetical order by the Turkish rules on every level. The colour of a top-level folder follows its first place in the file, so a new folder at the end changes no other colour.

### What a change by an agent keeps

The view holds the path of the open folder, the text of the search, and the id of the focused bookmark, not page elements. After a change, the app draws from these values. When the open folder is gone, the view goes to the nearest folder above it that exists.

## Risks / Trade-offs

- [The tests of the plain list depend on its page elements] → They move to the new elements. The scenarios of `bookmark-store` and `chrome-import` keep their tests.
- [A result matches only in its note or a tag, and the row does not show why] → The approved row has a title and an address. The form of `GitLab #7` shows the other fields.
