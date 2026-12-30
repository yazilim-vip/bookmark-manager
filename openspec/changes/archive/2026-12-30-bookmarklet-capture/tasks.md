# Tasks

## 1. The parts without a page

- [x] 1.1 Add the reader for a paste and for the data after the `#`, and the code of the button for both ways to run the app. Verify that `node --test` passes one test for each scenario that needs no page

## 2. The page

- [x] 2.1 Fill the dialog from the data after the `#` and from a paste, also when the folder opens later. Verify in headless Chrome one test for each scenario of "Open the app with the page" and "Paste a page"
- [x] 2.2 Add the button with its text to the dialog. Verify in headless Chrome one test for each scenario of "Offer the button" and "Copy the page", with the code of the button on a page with a strict policy and on one without `https`, and that all earlier tests pass
- [x] 2.3 Verify the contrast in both themes, the keyboard, and no sideways scroll at 360 pixels in headless Chrome
- [x] 2.4 Update `AGENTS.md`, `README.md`, `docs/overview.md`, and `docs/architecture.md`, and set `app/version.txt` to 0.2.0. Verify that each named command runs as written
- [x] 2.5 The owner drags the button to the bookmarks bar, and saves a page with the app opened as a file, and over `localhost`. Done when the owner accepts it, and the issue records it without any bookmark

## Workflow follow-up

- After the merge, update the `Spec:` line of the issue, and close the issue.
- After the merge, ask the owner for the release 0.2.0.
