# Installation

Your coding agent installs the app and connects itself to your bookmarks. This page also has the other ways, for a person who does it by hand. Each way needs no account and no administrator rights.

## With your coding agent

Give this to your agent, now and for each update:

```text
Install or update Bookmark Manager for me. Read this file completely first, and follow its steps:
https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/v0.5.0/app/INSTALL.md
```

The agent takes the first way that your computer allows: Node.js, a container, or the double click. When you want one of them, say so. It shows you the two entries that it adds, one for its tools and one for the start with your session, before it writes them. When it may not write them, it gives you the command or the entry.

When your agent cannot open the address, download [bookmark-manager.zip](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip) yourself, and tell the agent to follow the file `INSTALL.md` in it.

The installation by an agent was tested on macOS, with one agent. Nobody has tested it on Windows, on Linux, with another agent, or on a computer that a company manages. The tests of the program itself also run on Windows and Linux.

## The ways to run it

| Way | What it needs | Your agent has the tools | Browser |
|---|---|---|---|
| Node.js | Node.js 22 or later | Yes | Each one can open it, tested in Chrome |
| A container | Docker | Yes | Each one can open it, tested in Chrome |
| A static file server | Any web server | No | Chrome or Edge |
| A double click | Nothing | No | Chrome or Edge |

Without the tools, an agent can still change your bookmarks. It needs the path of your folder then, as [Work with your agent](agent.md#an-agent-without-the-tools) shows.

When other people use the computer at the same time as you, take the double click. [Privacy](privacy.md#other-programs-and-other-accounts) says why.

## By hand with Node.js

1. Download [bookmark-manager.zip](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip), and unpack it. Put the folder `app` in it where it can stay.
2. Open a terminal in the folder that holds `app`, and run the setup:

   ```bash
   node app/server/main.mjs setup
   ```

   It writes the settings, makes a folder for your bookmarks, and prints what the next steps need. It changes nothing else on your computer. When you want another folder, add `--folder` and its full path.
3. Start the program with the command in `serve`: its parts one after the other, each one in quotes. Then open the `address`.
4. Add the part `tools` to the personal settings of your agent, not to the settings of one project. Most agents take this form, with the values of your output:

   ```json
   {"mcpServers": {"bookmarks": {"command": "/path/of/node", "args": ["/path/of/app/server/main.mjs", "mcp", "--config", "/path/of/config.json"]}}}
   ```

5. The program ends with the terminal. To start it with each session, use the part `start`: write the `content` into a file at `path`, and run the command in `activate`. The command in `remove` turns it off again.
6. Test both in another terminal, with the command of step 3 and the word `check` in place of `serve`.

The program always answers only to your own computer. When another program has the port 8080, the setup takes the next free one. The `address` names it.

## By hand with a container

You download no app before it, because the image holds it. Name the folder for your bookmarks, and make it first:

```bash
FOLDER="$HOME/.local/share/bookmark-manager/bookmarks"
mkdir -p "$FOLDER"
```

Then start the container in the same terminal, and open <http://localhost:8080>:

```bash
docker run -d --name bookmark-manager --restart unless-stopped --user "$(id -u):$(id -g)" --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p 127.0.0.1:8080:8080 -e BOOKMARKS_PLACE="$FOLDER" --mount "type=bind,source=$FOLDER,target=/data" ghcr.io/yazilim-vip/bookmark-manager:0.5.0
```

On Windows, in PowerShell. Nobody has tested these two lines yet:

```powershell
$FOLDER = "$env:LOCALAPPDATA\bookmark-manager\bookmarks"; New-Item -ItemType Directory -Force $FOLDER
docker run -d --name bookmark-manager --restart unless-stopped --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -p 127.0.0.1:8080:8080 -e "BOOKMARKS_PLACE=$FOLDER" --mount "type=bind,source=$FOLDER,target=/data" ghcr.io/yazilim-vip/bookmark-manager:0.5.0
```

Add the tools to the personal settings of your agent. This entry stays the same, also with another folder:

```json
{"mcpServers": {"bookmarks": {"command": "docker", "args": ["exec", "-i", "bookmark-manager", "node", "/srv/app/server/main.mjs", "mcp"]}}}
```

This command tests both:

```bash
docker exec -i bookmark-manager node /srv/app/server/main.mjs check
```

- The app starts again with Docker, also after you closed the terminal. `docker stop bookmark-manager` stops it.
- For another port, write it in place of the first `8080`, and tell it to the program too: for the port 9090, that is `-p 127.0.0.1:9090:8080 -e BOOKMARKS_PORT=9090`.
- For another folder, remove the container with `docker rm -f bookmark-manager`, and start it again with the other `FOLDER`. Your bookmarks are in the folder and not in the container, so none goes away.
- A comma in the path of the folder does not work, because Docker splits the text there.

The command of older versions, `docker run` without a mounted folder, still works as before. The browser then opens your folder, and an agent gets no tools.

## With a double click

This way runs no program. The browser reads and writes your folder, so it needs Chrome or Edge.

1. Download [bookmark-manager.zip](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip), and unpack it. Put the folder `app` in it where it can stay.
2. Open the file `index.html` in it with Chrome or Edge. When another browser opens, start Chrome or Edge first, and drag the file into its window.
3. Click **Choose folder**. Make a new folder for your bookmarks, and select it. Do not take the folder `app`, because an update replaces it.
4. Your browser asks if the page may change files in this folder. Agree to it.
5. Keep a bookmark to the page in your browser, so that you find it again.

![The start screen with the button "Choose folder"](images/start-screen.png)

The app now says **Your agent can't find this folder by itself.** Click **Show the text for the agent**, and give the text with the path of your folder to your agent.

## With a static file server

Any server for static files works, for example the one of Python. Run the command in the folder that holds `app`. On Windows, write `py` in place of `python3`:

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory app
```

Open <http://localhost:8080>, and choose your folder as with the double click. The server gets no bookmark.

## Update

With your agent, give it the same text again. An update from a version before 0.5.0 also adds the tools. The app then starts with an empty folder: click **Choose another folder**, and paste the full path of your old folder. The agent moves no bookmark.

By hand:

1. Search the folder `app` and its subfolders for a file `bookmarks.jsonl`. When there is one, stop: your bookmarks are in the folder that an update replaces, and you would lose them. First copy the bookmark folder to a place outside of `app`, choose it in the app, and check that your bookmarks are there.
2. Download the [new package](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip), and unpack it.
3. Give the old folder `app` the name `app-old`, and put the new `app` in its place.
4. With Node.js, run the setup again. It keeps your settings. Run the command in `stop`, and then the one in `serve`. When the program starts with your session, use `restart` in the part `start` in place of both. On Windows it holds two commands.
5. Load the page again. When you see your bookmarks, delete `app-old`.

A container needs only a new image: remove it with `docker rm -f bookmark-manager`, and run the start command with the new version.

An update does not change the `AGENTS.md` in your bookmark folder. To get the rules of the new version, delete that file first. The setup, or a new start of the container, writes it again. Without the program, load the page again, and agree when the browser asks for the folder. When you added rules of your own to the file, keep a copy.

## Another address

Your browser remembers some things for one address: the language, the folder when you use no program, and the button for the bookmarks bar. When you change the way to run the app, or its port, choose them again, and [drag the button](save-a-page.md) again.

## Remove it

[Your data](your-data.md#remove-the-app) says how to remove the app, and [Work with your agent](agent.md#remove-the-tools) how to remove its entries.
