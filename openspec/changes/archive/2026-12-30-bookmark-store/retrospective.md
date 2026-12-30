# Retrospective

## As planned

- The format, the save by line, the agent rules, and the page work as the spec says. The app runs from a double click on the target computer, so that computer needs no server.

## Deviations

- Task 3.1: the app has notices that the mockup does not have: the folder is gone, the folder has another `AGENTS.md`, the file is unreadable for a moment, and a change is not saved. The spec asks for them, or a test showed the need.
- Task 3.1: the start screen does not name the import, and the empty list has no button to import or add. These functions do not exist yet. `GitLab #5` and `GitLab #7` add them.
- Task 2.2: the test also changed the file while the agent waited for an answer. The agent kept that change.

## To keep

- A test of rules for an agent needs a fresh agent that sees only the folder, and a comparison of the file by a script. The report of the agent alone is no proof.
