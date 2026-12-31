# Retrospective

## As planned

- The local program owns the folder. The page, the tools, and the container use the same code for it.
- Fresh agents did the whole chain on macOS before the merge: a new installation with Node.js and with a container, and an update from v0.4.1 of the opened file and of the container.

## Deviations

- 2.1: `setup` also prints a command `stop`, and `start` holds a command `restart`. An update needs them, because the old version continues to run otherwise. The program writes the note `config.json.running` for it.
- 2.4: `search_bookmarks` has a field `offset`, because a long result had no way to its next part.
- 4.1: The rule that `docs/install.md` holds two command blocks is gone. A test checks in its place that each documented server answers only to the same computer.
- 6.1: With the container, the agent changed the folder and not the user in the app, because a container gets its folder with the start command.
- 6.2: The agent had the permission for downloads and for its own folder. It had none for its settings and for the start entry, and the first copy was refused once. It asked for one permission, and it printed the two commands that it could not run.
- 6.3: The update of the container asked one question, for the path of the folder. Only the browser knew it before v0.5.0.
- 3.2: The task stays open in the list, because the owner got the pictures of the screens and gave no answer about them. Its tests pass.

## To keep

- Test the chain that a user has, from the installation to the result, before a release. The parts of v0.4.1 worked alone, and the chain did not.
- Run a trial with an agent in a sandbox: its own home folder, no write outside of it, its own Docker engine, and a stand-in for the start of the session. Then the trial cannot change the computer of the owner.
