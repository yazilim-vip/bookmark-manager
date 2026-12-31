# Tasks

No task starts before the owner merged this plan.

## 1. The systems

- [ ] 1.1 Run the tests of the program on Windows, macOS, and Linux in `.github/workflows/checks.yml`, first with a small program that listens, writes a file, and starts a process with an empty environment. Check: all three systems pass, and a fault on one of them fails "Tests of the app".

## 2. The program

- [x] 2.1 Write the config and the places of the files. Check: a test covers each scenario of "The files have standard places", with the page and the tools started with different variables.
- [ ] 2.2 Write the access to the file with the rules of `app/format.js` and `app/edit.js`, the lock, and the safe save. Check: a test covers each scenario of "Changes at the same time lose nothing", with real processes on all three systems.
- [x] 2.3 Write the web part. Check: a test covers each scenario of "Other sites cannot reach the bookmarks", and the ones about a page of another site run in Chrome.
- [x] 2.4 Write the tools and the command `check`. Check: a test covers each scenario of `agent-tools` except the ones with a real agent.

## 3. The app

- [x] 3.1 Write `app/remote.js`, and let the app choose the access. Check: the page tests pass over the program, over a static server, and as an opened file. The packaged `index.html` still has `connect-src 'none'`. A line that is not UTF-8 keeps its bytes over the program.
- [ ] 3.2 Show the full path with a button to copy it, the change of the folder, the notice for a stopped program, the name of the folder that the browser remembers, and the notice without the program, in both languages. Check: a test covers each of these scenarios, all texts have room at 360 pixels, and the owner saw the screens.

## 4. The container

- [x] 4.1 Put the program into the image, with the mount, the user, and the fixed name. Check: `test/image.test.mjs` runs the documented command and covers each container scenario. The old command of v0.4.1 writes nothing into the container.

## 5. Installation and documents

- [ ] 5.1 Write `app/INSTALL.md` again, for an installation and an update, on each system, with Node.js, with a container, and without both. Check: section 6.
- [x] 5.2 Correct the README, the pages for a user, `SECURITY.md`, and `docs/architecture.md`, where the local server leaves the rejected alternatives. `docs/privacy.md` says what another account can do, and does not offer the image as a server for other computers any more. Check: `test/guide.test.mjs` passes, and it compares the version in the text for the agent with `app/version.txt`. The site builds.
- [x] 5.3 Add the chain of task 6.1 to `AGENTS.md` as a condition for each release that changes the program, the tools, or the installation. Set the version 0.5.0 with its notes, and make the pictures again. Check: all tests pass.

## 6. The whole chain, before the merge

The tests use the package of the branch and invented bookmarks. A script compares the files, because the report of an agent is no proof.

- [ ] 6.1 With a fresh agent that knows only the text for the user: install, see the app, add a bookmark in a new session of an unrelated project whose rules forbid work outside of it, change the folder in the app to one below `Documents`, and add another bookmark in one more new session. Check: each bookmark is in the right file and on the screen, the old file has the same checksum, and the agent asked for no folder. Run it with Node.js and with the container.
- [ ] 6.2 Run the installation of 6.1 once more with an agent that got no permission before and whose project forbids writes outside of it. Check: the app and the tools work after the user allowed the steps or ran the printed commands, and the notes hold the number of the questions.
- [ ] 6.3 Update from v0.4.1 with a fresh agent, once from the opened file and once from the container. Check: the bookmark file has the same checksum until the agent adds the test bookmark, and the bookmark is in the old folder.
- [ ] 6.4 Name in `docs/agent.md` and in the release notes what nobody tested, for example an installation by an agent on Windows, a managed computer, or an agent of a second provider. Remove an item only after its test. Check: each named item is true at the merge.

## Workflow follow-up

- The merge releases v0.5.0. Compare the package and the image with `main`, and run 6.1 once more with the published text.
- The owner installs v0.5.0 on the managed work computer, when it is at hand, and says what it forbids and if the files are still there after a new sign-in.
