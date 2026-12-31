# Design

## Context

The app is a folder of static files. The browser reads and writes the bookmark folder, and it hides the path of that folder from the page. The app and the agent were tested apart, so nobody saw that the agent had no way to the folder. `docs/architecture.md` rejected a local server for two reasons: the product depends on one more program, and that program must guard the bookmarks against other sites. The first reason stays as a risk with a fallback. The second one becomes a set of requirements.

An experiment on 2026-12-31 used a small MCP server that read the folder from a config file. Four fresh agents worked in a project whose rules forbid work outside of it. Each one added its bookmark to the right file, with no question: before and after a change of the folder, directly and through `docker exec`. The permission for the tools was given before. The experiment did not cover an installation, the pages of the app, Windows, or a second kind of agent.

## Goals

- An agent in any project finds and changes the bookmarks, also after a change of the folder.
- The installation asks for no folder and connects the agent.
- It works on Windows, macOS, and Linux, with Docker and without it. A computer that allows no program keeps today's way.

## Decisions

### Tools over MCP, not a file with the path

Two other ways were compared. A marker file in the bookmark folder needs a search of the disk after each change of the folder. A pointer file at a fixed place works, but each agent needs a line in its personal instructions, and it must read files outside of its project. A tool needs neither: the agent finds it in its list, and the program knows the file. The `AGENTS.md` in the bookmark folder stays for an agent without MCP. Its text for new folders also names the tools. The app never replaces a file that exists.

### The tools run over standard input and output

The agent starts `<node> <app>/server/main.mjs mcp --config <path>`. So the tools have no port and no password, and they work when the web page is not open. MCP over HTTP would add an endpoint that has to be protected, for no benefit on one computer.

The program speaks the form of the protocol with the `initialize` handshake (2025-11-25). The newer form (2026-07-28) is a second implementation. Its specification tells an agent that knows both forms to go back to the handshake when the program does not know the newer request, and the experiment showed this. An agent that knows only the newer form does not work in this version.

### Node.js without a dependency

The program must apply the same rules to the file as the app, and these rules are in `app/format.js` and `app/edit.js`. Node.js can load the same files, so no rule exists twice. The developers of the product need Node.js already. A program compiled for each system needs a signature on Windows and on macOS, and a managed computer often blocks one without it. A container serves the user without Node.js.

### The page and the tools can never compute different folders

They are two processes. When one starts from a terminal and the other from a desktop program, they see different variables. Each process that computes a place for itself can bring back the fault that this change repairs. So:

- The installation computes the places once. It writes the bookmark folder as an absolute path into the config, and the path of the config as an absolute path into both commands.
- A process that gets `--config` reads no XDG variable. A config that is missing, not readable, or without a folder is an error that names the path. It never leads to the default folder.
- The program writes the config with a new file and a rename, so no process reads half of it. The tools read it again for each call.
- Both commands also hold an absolute path of Node.js. A desktop program often does not have the search path of the terminal, and a version manager can give another version for each project. The path must stay valid after an update of Node.js, so it is a stable link such as `/opt/homebrew/bin/node` when one exists, and not the folder of one version.

| What | Linux and macOS | Windows |
|---|---|---|
| The config: the folder and the port | `$XDG_CONFIG_HOME/bookmark-manager/config.json`, default `~/.config` | `%APPDATA%\bookmark-manager\config.json` |
| The bookmarks, when the user chose no other folder | `$XDG_DATA_HOME/bookmark-manager/bookmarks/`, default `~/.local/share` | `%LOCALAPPDATA%\bookmark-manager\bookmarks\` |
| The app | `$XDG_DATA_HOME/bookmark-manager/app/` | `%LOCALAPPDATA%\bookmark-manager\app\` |

An XDG variable that is set to an absolute path wins on each system. The specification says to ignore a relative one. It does not cover Windows, so the usual folders apply there.

The bookmarks have a folder of their own beside the app. An agent that works in the bookmark folder then does not see the program, which runs with the rights of the user.

### The page keeps its logic, and only its access changes

`app/folder.js` is the only file that touches the folder today. A second file, `app/remote.js`, offers the same functions over requests to the program. The program writes a mark into the `index.html` that it serves. With the mark, the app uses `remote.js`. Without it, on a static server or as an opened file, it uses the browser as today.

| Request | What it does |
|---|---|
| `GET /api/bookmarks` | The bytes of the file, a stamp, and the folder. With the last stamp, the answer is "not changed" |
| `PUT /api/bookmarks` | The new bytes with the stamp that the page read. When the stamp differs, the answer is a conflict, and the page applies its change again |
| `GET /api/folder`, `PUT /api/folder` | The folder in use, and the change of it |

- The requests carry bytes, not text. A line that is not UTF-8 would lose its bytes in a text. The page decodes and encodes with `app/format.js`, as `app/folder.js` does.
- The stamp is a hash of the bytes and of the path of the folder. When an answer names another folder than the page shows, the page saves nothing, drops its undos, and opens the new folder. So a second tab never writes into a folder that it does not show.
- The user pastes the path of a new folder. A list of the folders of the computer would be easier, but it shows the names of the folders over HTTP. It can come later.

`index.html` in the package keeps `connect-src 'none'`. A header cannot widen this rule, so the program changes the line in the page that it serves to `connect-src 'self'`.

### Writes of the program are safe against each other

The page and each agent have a process of their own. A save takes a lock, reads the file again, writes a new file beside it, and renames it.

- The lock is beside the config, not in the bookmark folder, so a sync service does not copy it. It is old when its process did not renew it for some seconds. A process number says nothing between a container and the computer.
- An agent or an editor that writes the file directly knows no lock. So the program compares the hash once more directly before the rename, and starts again when it changed.
- On Windows, a virus scanner or a sync service can hold the file open, and the rename fails. The program tries it again for a short time, and then reports the failure. The old file stays complete.
- `bookmarks.jsonl` and `AGENTS.md` must be regular files. For a link, the program says why it does not open it. A rename would replace the link, and a link in a shared folder could show another file of the user.

### The protection of the web part

A page of another site can send requests to `localhost`, and it can show the app in a frame. Each rule is a requirement in the spec `local-program`, with a test:

1. The program binds the loopback addresses by number, never a name and never all addresses. When the port is taken on one of them, it does not start. In the container it listens on all addresses of the container, and the documented command publishes the port on the loopback address.
2. The `Host` is `localhost`, `127.0.0.1`, or `[::1]` with the right port, and no setting adds another one. The start page sends each other form to `localhost`, so the app has one address.
3. Each request below `/api/` needs a random value. A request that is not a `GET` also needs the exact `Origin` of the page. `Sec-Fetch-Site` with a value other than `same-origin` is refused. No answer has a header that allows another origin, also not for a preflight.
4. The value has 32 random bytes and is new with each start. It is only in an attribute of the served `index.html`: in no script, no address, no answer, no file, and no log. After a new start, the open page reads `index.html` again.
5. Each answer forbids a frame with a header, because the rule does not work in the page itself. It also forbids the use by another origin, the guess of a type, and a copy in the cache for the page and the data.
6. The program serves a fixed list of files. It writes only `bookmarks.jsonl` with its new file and its copy, `AGENTS.md`, its config, and beside the config its lock and the note `config.json.running`, with which the command `stop` ends the web part. New folders and files belong to the user only.
7. The size of a request has a limit.

**What these rules do not stop.** Each program and each other account on the same computer can open the page and read the random value. Another account can then read, change, and delete the bookmarks, change the folder, and write a text that the agent of the user reads. This is acceptable on a computer with one person. On a computer that several people use at the same time, the installation takes the opened file. `docs/privacy.md` and `SECURITY.md` say all of this.

### The tools take lists, and delete nothing for good

Sorting many bookmarks with one call for each is slow. So each tool that changes takes a list, and a call is one save: all records of the list, or none. An address that a bookmark already has is skipped and named, and is no error. A call that changes more than 10 records makes a copy of the file first, as the rules for an agent already say. A deleted record stays in the file.

With the tools, the text of a bookmark reaches an agent in each project, beside the secrets of that project. So no tool takes a path, opens an address, or changes the folder. A result is data in fields with a limited length and a limited number of records. The tools that only read are marked as such. `docs/privacy.md` says that a search sends its results to the provider of the agent.

A record without an `id`, or with one that exists twice, gets a reference from the text of its line. The search returns it, and it stays valid until the line changes.

### The container

The image has Node.js in place of nginx, and the same program. The folder of the computer is mounted at `/data`. The name of the container is fixed, so the agent starts the tools with `docker exec -i bookmark-manager …`, and this command stays the same after a change of the folder.

- **The old command keeps its old behaviour.** Without a mounted folder, the program would save into the container, and the bookmarks would go with it. So it then serves the app without the mark: the browser reads and writes the folder, as in v0.4.1. The tools say that no folder is mounted.
- The change of the folder needs a new container with another mount, and the page cannot do that. The request that changes the folder does not exist there. The app shows the place on the computer and a sentence for the agent to copy. One value of the documented command fills the mount and this place, so they cannot differ.
- On Linux, the container runs with the user and the group of the user, so that the files belong to the user. The folder must exist before the start, or Docker creates it for root.
- The container starts again with Docker (`--restart unless-stopped`), has a read-only file system, and has no right of the system. The steps for a change remove the old container first, because the name is fixed.

### The installation decides, and does not ask

The agent takes the first way that works: Node.js 22 or later, a running Docker, the opened file. A user who names a way gets it.

- It adds the tools to its own personal settings, in the way that its own documentation says. A setting of one project would hide them in all others. The steps show the entry in the common JSON form and name no agent.
- It shows the two entries, the tools and the start with the session, before it writes them. It never gives itself a permission for the tools. The documents say how to remove both.
- Many agents may not change their own settings or add a program to the start. Then the agent prints one command or one entry for the user and goes on. This is a normal way, not a failure.
- The port is 8080, as before, so the address and the button for the bookmarks bar stay valid. When another program has the port, the installation takes a free one and writes it into the config.
- The start with the session is a LaunchAgent, a systemd user unit, or the startup folder. When it is not possible, the user starts the program with one command. The tools work without it.

Many agents load new tools only in a new session, so the installation cannot prove the end itself. The command `check` runs exactly the stored command with an empty environment and names the folder. The last step belongs to the user: start a new session, say one sentence, and see the bookmark in the app.

The text for the user names the `INSTALL.md` of a released version, not of the main branch. Until now a wrong step gave a folder of static files. Now it can give a program that runs in each session. The steps then use the `INSTALL.md` of the latest package, so an old copy of the text installs the current version.

### The update from an older version

The browser holds the old folder without its path, and a page at another address cannot even see its name. A test bookmark in the empty default folder would split the bookmarks into two places. So an update has another order: the app opens, the user pastes the path of the old folder, and only then the agent adds the test bookmark.

The agent looks for the old app only at the documented places and asks when it is at none of them. The app stays where it is. No bookmark is moved or copied. At the same address as before, the app shows the name of the folder that the browser remembers. After an update, the installation starts the program again, because the old code stays in memory.

### The tests run on three systems

GitHub has machines with Windows, macOS, and Linux. The tests of the program run on all three for each pull request, and `check` runs there with the commands that the installation writes. They cannot show what a company forbids, and no agent installs the app there.

The protection of `main` asks for the check "Tests of the app". It must fail when one of the three systems fails. A skipped check counts as passed, so this job always runs and reads their results.

## Risks

- **A managed computer allows no program, no container, or no MCP.** The opened file stays for it, and the user then gives the path to the agent. The owner tests one such computer when it is at hand.
- **A managed Windows computer deletes `%LOCALAPPDATA%` when the user signs out.** The bookmarks would be gone. The check on such a computer looks for it, and the documents say how to choose another folder.
- **An agent asks for a permission at the first use of a tool.** This is right, and the documentation says so.
- **macOS can refuse the program that starts with the session a folder such as `Documents`.** The app then says that it cannot use the folder. The chain is tested with such a folder.
- **An agent without MCP.** It uses the `AGENTS.md`, and the app shows the full path of the folder with a button to copy it.
- **A cloud folder makes a conflict copy when two computers write.** This exists today. The documentation keeps its warning.

## Migration

An installation without the program keeps working after an update. To use the tools, the user gives the install text to the agent again. To go back, the user opens `index.html` and chooses the same folder: the file has the same format.
