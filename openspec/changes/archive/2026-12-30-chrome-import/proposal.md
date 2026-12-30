Issue: GitLab #5

# Proposal

## Why

The user has bookmarks in Chrome already. A web page cannot read them without an extension, but Chrome can export them to an HTML file. The import of that file fills the app on the first day.

## What Changes

- The user selects the HTML export of Chrome, and its bookmarks arrive with their folders. Folders inside folders and empty folders stay.
- A second import adds only what is new. It neither duplicates a bookmark that moved to another folder, nor brings back a deleted one.
- A summary shows how many bookmarks came in, were there already, or were skipped, and it names each skipped address.
- The user can undo an import from the summary.
- A file that is not such an export is refused, and nothing changes.

Out of scope:

- The export of another browser. It may work, but nothing tests it.
- A sync with Chrome, in either direction.
- The approved list, tree, and search: `GitLab #6`.

## Capabilities

### New Capabilities

- `chrome-import`: bring bookmarks and their folders in from the HTML export of Chrome.

### Modified Capabilities

None. The import saves by the rules of `bookmark-store`.

## Impact

- This repository: a new file in `app/` for the export format, a dialog in the page, new texts, and tests.
- No dependency at run time, and no deployment.
