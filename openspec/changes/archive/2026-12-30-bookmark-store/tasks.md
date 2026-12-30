# Tasks

## 1. The file

- [x] 1.1 Add `app/` and `test/` with the record format: read bookmarks, folders, deleted records, broken lines, Windows line ends, and a byte order mark. Verify that `node --test` passes one test for each scenario of the requirements "One record on each line", "An empty folder stays", "A deleted bookmark can come back", and "A broken line harms nothing else"
- [x] 1.2 Add the save by line: add, change, conflict, unknown fields, and missing or repeated ids. Verify that `node --test` passes one test for each scenario of the two requirements about changes, with a stand-in folder that changes between the read and the save

## 2. The rules for an agent

- [x] 2.1 Write the agent rules as the text that the app puts into the folder. Verify that a test reads each example record in them with the code of task 1.1
- [x] 2.2 Give a fresh agent only a folder with 30 invented bookmarks, and ask it to add, move, delete, restore, and sort. Verify that every line is still valid, that no other record changed, and that the agent did not follow an instruction in a note

## 3. The app

- [x] 3.1 Add the page with the choice of the folder, the remembered folder, and the approved screens for access problems. Verify in headless Chrome that each scenario of "The user chooses the bookmark folder", "The app remembers the folder", and "Access problems are explained" passes with a stand-in folder
- [x] 3.2 Add the plain list, the notice for broken lines, and the check for changes. Verify in headless Chrome that a changed file appears within 5 seconds, that markup in a title stays text, and that the page sends no request to another site
- [x] 3.3 Update `AGENTS.md` with the layout of the code and the commands for the checks, and `docs/architecture.md` with the format and the proven access. Verify that each named command runs as written
- [x] 3.4 The owner opens the app on the target computer with a double click or from a local server, chooses a folder, and lets the own agent add a bookmark. Done when the bookmark appears without a reload, and the issue records the result and the way that the app was opened

## Workflow follow-up

- After the merge, update the `Spec:` line of the issue, and close the issue.
- Remove this issue from the blockers of `GitLab #5` and `GitLab #6`.
- Write the way that the app was opened into `GitLab #9`.
