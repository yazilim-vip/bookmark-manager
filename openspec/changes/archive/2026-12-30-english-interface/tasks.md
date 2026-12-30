# Tasks

## 1. The texts

- [x] 1.1 Add the English texts and the choice by the languages of the browser. Verify with `node --test` that both languages have the same keys of the same kind, that a missing one is named, and that the choice is right for Turkish, English, German, and an empty list
- [x] 1.2 Let the order by name, the dates, the capital letter, and the `lang` of the page follow the language. Verify with `node --test` the order by name in both languages, and that the search finds the same bookmarks in both

## 2. The page

- [x] 2.1 Add the choice of the language to the start screen and beside the list. Verify in headless Chrome one test for each scenario of `interface-language`, and that all earlier tests pass
- [x] 2.2 Verify in headless Chrome that no Turkish text stays on any screen, dialog, and notice of the English app, and that nothing scrolls sideways at 360 pixels in both languages
- [x] 2.3 Update `AGENTS.md`, `README.md`, and `docs/overview.md`, and set `app/version.txt` to 0.3.0. Verify that each named command runs as written
- [x] 2.4 The owner reads the English app and changes the language. Done when the owner accepts it, and the issue records it

## Workflow follow-up

- After the merge, update the `Spec:` line of the issue, and close the issue.
- After the merge, ask the owner for the release 0.3.0.
- Start the build of `GitLab #10`.
