Issue: GitLab #3

## Why

The prototype has a plain look and covers only a part of the screens. The screens of `browse-and-search` and `edit-bookmarks` need one approved design before they are built, so that they look and behave as one product.

## What Changes

- The owner chooses one of two or three visual directions. All of them show the same screen with the same invented bookmarks, so that only the look differs.
- `docs/design/` gets a clickable mockup in the chosen direction. It opens in a browser with no build step.
- `docs/design/design-rules.md` states the rules that the screens share: colour, type, spacing, and components, for the light and the dark theme.

The mockup covers:

- **Screens:** the first start with the choice of a folder, the list with folders and search, add and edit, and the result of an import.
- **Folders inside folders:** the folder list opens and closes each level, a folder also shows the bookmarks of the folders in it, and add and edit accept a path of folders.
- **States:** no bookmarks yet, no search result, a line of the file that cannot be read, and permission refused.
- **Every screen:** light and dark theme, a narrow screen, and use by keyboard.

Out of scope:

- The code of the app. The mockup shows invented data and reads no file.
- A logo and a brand.
- A spec. The behaviour of a screen goes into the spec of its capability, with the change that builds it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

- This repository: `docs/design/`, and one link to it in `docs/overview.md`.
- The app loads nothing from another site (`docs/architecture.md`), so the design uses only fonts that are on the computer or files that the app can ship.
