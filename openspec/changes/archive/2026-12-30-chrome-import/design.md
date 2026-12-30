# Design

## Context

See `proposal.md` for the reason. The save by line of `app/folder.js` and the record format of `app/format.js` exist. The dialog and its texts are in `docs/design/mockup.html`, screens "İçe aktarma" and "Yanlış dosya".

The export of Chrome is the old Netscape bookmark format: nested `DL` lists, a folder name in `H3`, and a bookmark in `A` with `HREF` and `ADD_DATE`. Its `DT` and `P` elements have no end tag.

## Goals / Non-Goals

**Goals:**

- One import is one save. The bookmark file never holds half of an import.

**Non-Goals:**

- The pictures of the sites, which the export holds as text. They would make the file large for an agent.

## Decisions

### Read the export with a small scanner

The scanner looks only for the tags `DL`, `H3`, and `A`, and it decodes the character references. It makes no page elements, so nothing in the file can run or load. It works in Node.js, so its tests need no browser.

`DOMParser` was rejected: the policy of the page blocks HTML from text, and that policy is worth more than shorter code.

A file counts as an export when it starts with the document type `NETSCAPE-Bookmark-file-1`.

### Find the bookmark bar by its mark

Chrome marks the folder of the bar with `PERSONAL_TOOLBAR_FOLDER="true"`. The name of the folder depends on the language of Chrome, so the app never compares it.

### Compare addresses, not folders

A bookmark is a duplicate when its address was in the file before the import. The alternative was to compare address and folder together. It would add a second copy of each bookmark that an agent moved, and to let an agent sort bookmarks is the reason of the product.

Two addresses are the same when the browser writes them the same way, so `https://example.com` equals `https://example.com/`. The record keeps the address as the export has it.

### Undo by the exact lines

The app keeps the lines that the import added in memory. The undo reads the file again and removes each line that still has the same text. A line that an agent changed stays. The summary offers the undo, and it is gone when the summary closes.

To mark the records as deleted was rejected: a later import would then skip all of them.

## Risks / Trade-offs

- [A later Chrome changes the format of the export] → The import refuses the file or names what it skipped. The scanner ignores every tag that it does not know.
- [The user closes the summary and wants to undo later] → An agent can remove the bookmarks.
- [An export with thousands of bookmarks] → Task 1.2 measures the import with 5000. The speed of the list belongs to `GitLab #6`.
