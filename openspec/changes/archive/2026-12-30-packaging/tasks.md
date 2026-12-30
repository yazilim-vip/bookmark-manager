# Tasks

## 1. The release

- [x] 1.1 Add `app/version.txt`, and the steps of a release to `AGENTS.md`. Verify with `node --test` that the file holds one version of the form `1.2.3`, and that the `app` folder holds every file that the page loads
- [x] 1.2 Check the download on GitLab with the current main branch. Verify that the archive of one folder holds the `app` folder and nothing else

## 2. The texts

- [x] 2.1 Write `docs/install.md` with the three ways to run the app, the update, and the short text for an agent, and link it from `README.md`. Verify that each command runs as written, and that the app opens over the static server and the container
- [x] 2.2 Write `app/INSTALL.md` for an agent. Verify that it names no provider, needs no administrator rights, and gives the steps for macOS, Windows, and Linux
- [x] 2.3 Give the short text and a package to a fresh agent that knows nothing else, and let it install the app and later update it. Verify with a script that the app folder equals the package, that a folder with invented bookmarks is unchanged, and that nothing else was written

## Workflow follow-up

- After the merge, update the `Spec:` line of the issue, and close the issue.
- After the merge of `GitLab #7`, ask the owner for the first release.
