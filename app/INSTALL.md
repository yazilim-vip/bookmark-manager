# Install or update Bookmark Manager: steps for a coding agent

A user gave you this file and wants you to install Bookmark Manager, or to update it. When you are done, the app runs in the browser, and you have tools to find, add, and change the bookmarks of the user from any project. It works on macOS, Windows, and Linux, and needs no administrator rights.

## Rules

- **Do not ask what these steps decide.** They choose the way to run the app and the places. Ask only where a step says so. Do the steps, and then write one short message, see step 7.
- Write only the files that these steps name, and one new temporary folder. Remove the temporary folder at the end.
- `bookmarks.jsonl` holds the bookmarks of the user. Never move, change, or delete it by hand. Never move, rename, or delete a folder that holds one, at any depth.
- Do not search the disk for bookmarks. Look only at the places that these steps name.
- Never give yourself a permission for the tools, and change no rule about permissions. The user decides that at the first use.
- When you may not do a step, for example a change of your own settings, print the one command or the one entry for the user, and continue with the next step. This is a normal way, not a failure.
- When a step fails, or you find a state that is not described here, stop and tell the user what you found.

`<data>` is the folder for the data of programs: `$XDG_DATA_HOME` when it holds a full path, otherwise `~/.local/share`. On Windows it is `%LOCALAPPDATA%`.

## 1. Get the package

Use the package that the user gave you. Without one, download `https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip` into the temporary folder, follow the redirects, and unpack it there. This address always gives the latest release. When you cannot reach it, ask the user to download the package in the browser and to give you its place.

The package holds the folder `app` and nothing else. `app/version.txt` holds the version. When `app/index.html` or `app/version.txt` is missing, stop.

**From here on, follow the file `INSTALL.md` of the package**, because it belongs to the version that you install.

## 2. Look for an installed app, and choose the way

Look for these, in this order:

1. A container with the name `bookmark-manager`, or one that runs the image `ghcr.io/yazilim-vip/bookmark-manager`, also a stopped one: `docker ps -a`.
2. The folder `<data>/bookmark-manager/app`, and then `~/bookmark-manager/app`.

Take the first line that fits:

| What you know | The way |
|---|---|
| The user named a way, for example "with Docker" | This one |
| The user says that other people use this computer at the same time | The opened file: step 5 |
| You found a container | The container: step 4 |
| `node --version` gives 22 or later. This is also right for an installed `app` folder | Node.js: step 3 |
| `docker version` shows a running server | The container: step 4 |
| None of these | The opened file: step 5 |

When the user asked for an update and you found no app, ask where the folder `app` is.

## 3. With Node.js

**Put the app in its place.** An installed app stays where it is. A new one goes to `<data>/bookmark-manager/app`. First search that `app` folder at any depth for `bookmarks.jsonl`. When you find one, change nothing, and tell the user to move the bookmarks to a folder outside of `app` first.

- Nothing is there: copy the folder `app` of the package.
- An older version is there: follow "Replace an older version" below, and then continue here.
- The same or a newer version is there: keep it, and continue here, because the tools can still be missing. Compare number by number: 0.10.0 is newer than 0.9.0.
- Something else is there: change nothing, and ask the user for another place.

**Prepare it:**

```text
node <app>/server/main.mjs setup
```

It creates the config and the bookmark folder when they are missing, changes no bookmark, and prints one JSON object. Take every path and command below from this object, and never build one yourself. When it prints a warning, tell it to the user.

Each command in this object is a list: the program first, and then its arguments, one by one. Quote each part for your shell.

**Start it with the session of the user.** Look at the file `start.path`, and take the line that fits:

| The file `start.path` | What to do |
|---|---|
| Does not exist | Show the user `start.content`. Write it into the file, and run `start.activate`. This also starts the app now |
| Holds exactly `start.content` | Run `start.restart`. On Windows it holds two commands: run one after the other |
| Holds something else | Run `start.remove`, and then do the first line |

When you may not add this entry, run the command `stop`, and then the command `serve` as a process of its own that continues after your session. Tell the user that the command `serve` starts the app again after a restart of the computer.

**Connect yourself** with the entry in the field `tools`: step 6.

**Check it:**

```text
node <app>/server/main.mjs check --config <config>
```

Continue only when it prints `"ok": true` at the top level. Otherwise it says what is wrong. Repair that, and check again. Then go to step 7.

### Replace an older version

1. When `app-old` exists beside `app`, an earlier update did not end. Ask the user if the installed app works, and delete `app-old` only after a yes and when it holds no `bookmarks.jsonl` at any depth.
2. List the files of the installed app that the package does not hold and that no release of the app had. When there are any, show them to the user, and continue only when the user says that they can go.
3. Copy the new folder beside the installed one as `app-new`. Compare the names and the sizes of all files with the package.
4. Rename `app` to `app-old`, and `app-new` to `app`. When this fails, give `app-old` its old name back.
5. Keep `app-old` until the user says in step 7 that the new version works. Then delete it, when it holds no `bookmarks.jsonl` at any depth.

## 4. With a container

**Choose the folder on the computer** that the container gets:

- The container that you found mounts a folder to `/data`: take the same one. `docker inspect` shows it.
- The container that you found has no such mount: it is older than 0.5.0, and only the browser knows the folder. Ask the user this one question, and wait: "Which folder holds your bookmarks? Open the app and move the mouse over **Choose another folder**: it shows the name of the folder. Give me its full path."
- There is no container: `<data>/bookmark-manager/bookmarks`. Create it when it is missing, with rights for the user only.

The folder must exist before the start. It must not be a folder of the app.

**Start it.** Remove the old container with this name first (`docker rm -f bookmark-manager`). It holds no bookmarks. On macOS and Linux:

```bash
FOLDER="<full path of the folder>"
docker run -d --name bookmark-manager --restart unless-stopped --user "$(id -u):$(id -g)" --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p 127.0.0.1:8080:8080 -e BOOKMARKS_PLACE="$FOLDER" --mount "type=bind,source=$FOLDER,target=/data" ghcr.io/yazilim-vip/bookmark-manager:<version>
```

`<version>` is the text of `app/version.txt` in the package. On Windows, leave out `--user …`, and write the variable as your shell needs it. When another program has the port 8080, use another number in both places: `-p 127.0.0.1:<port>:8080` and `-e BOOKMARKS_PORT=<port>`.

**Connect yourself** with this entry, step 6. Write the full path of the program `docker`:

```json
{ "mcpServers": { "bookmarks": { "command": "<full path of docker>", "args": ["exec", "-i", "bookmark-manager", "node", "/srv/app/server/main.mjs", "mcp"] } } }
```

**Check it:** `docker exec bookmark-manager node /srv/app/server/main.mjs check` must print `"ok": true` at the top level. Then go to step 7. The address is `http://localhost:8080`, or the one with your port.

**Another bookmark folder later:** do this step again with the other folder. The entry of the tools stays the same.

## 5. With the opened file

This way has no tools, because the computer allows no program for them. Put the app in its place as step 3 says, without `setup`. Then tell the user:

- Open `<app>/index.html` in Chrome or Edge, click **Choose folder**, and select a folder for the bookmarks outside of `app`.
- You cannot find this folder by yourself. The user must give you its full path once, and again after each change of the folder.

When the user gives you the path, store this in your personal instructions, and end here: "My bookmarks are in the folder `<path>`. Before you read or change them, read the file AGENTS.md in that folder, and follow it."

## 6. Connect yourself to the tools

Add the entry as a local MCP server with the name `bookmarks` (standard input and output) to your **personal** settings, the ones that hold for all projects. Settings of one project would hide the tools everywhere else. Do it in the way that your own documentation says, with your own command for it when you have one. In the common JSON form, the entry is:

```json
{ "mcpServers": { "bookmarks": { "command": "<command>", "args": ["<argument>", "..."] } } }
```

Show the user the entry before you write it. When an entry with this name exists, replace only this one. Then read your settings again, and make sure that the entry is in the personal ones.

## 7. Tell the user

Open the address in the browser of the user when you can. Then write one short message with only these points:

1. The version, the address, and the folder of the bookmarks. The user can change the folder in the app with **Choose another folder**. In a container, you change it.
2. Only after an update from a version before 0.5.0 with Node.js: "Your old bookmarks are still in the folder that you chose before. Click **Choose another folder** in the app, and paste the full path of that folder. Do this before you add a bookmark." You do not know this path, so do not guess it.
3. The last check, which only the user can do, because most agents load new tools in a new session: "Start a new session in any project, and say: Add https://example.com to my bookmarks. The installation is complete when you see it in the app." The agent can ask for a permission at the first use.
4. After an update: ask if the new version works. After a yes, delete `app-old` as step 3 says.
5. What you could not do yourself, with the one command or the one entry for each.

Do not call the installation complete before the user saw the bookmark in the app.

## Remove it

Only when the user asks for it: remove the entry `bookmarks` from your settings. With Node.js, run `setup` again to get the commands. Run `stop` and `start.remove`, delete the file `start.path`, and delete the folder `app`. With a container, run `docker rm -f bookmark-manager`. Keep the folder of the bookmarks, and tell the user where it is.
