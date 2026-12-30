# Retrospective

## As planned

- The app opens over the static server and over the container, with the documented commands on another free port.
- Fresh agents that knew only the short text and a package installed the app, updated it, and stopped in the three other states: other files at the place, the same version, and bookmarks in the app folder. A script compared the files each time.
- The archive of GitLab for one folder holds the `app` folder and nothing else.

## Deviations

- Task 2.3: the agents got the package as a file. No agent downloaded it from GitLab yet, because that needs a release, and an address that opens without a sign-in.
- Tasks 2.1 and 2.2: the checks ran on macOS only. The notes for Windows and Linux are not tested on these systems.

## To keep

- An agent that knows only the text for the user is the right test for a text that agents follow. Compare its result with a script, because its report is no proof.
