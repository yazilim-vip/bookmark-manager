# Installation

The app is one folder of static files. It needs Chrome or Edge, and it needs no build, no account, and no administrator rights.

## With your coding agent

Give this to your agent:

```text
Install or update Bookmark Manager for me. Read this file completely first, and follow its steps:
https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/main/app/INSTALL.md
```

When your agent cannot open the address, download [bookmark-manager.zip](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip) yourself, and tell the agent to follow the file `INSTALL.md` in it.

## By hand

Follow the first three steps of the [Quick start](quick-start.md): get the app, open it, and choose a folder.

## Update

With your agent, give it the same text again. By hand:

1. Search the folder `app` and its subfolders for a file `bookmarks.jsonl`. When there is one, stop: your bookmarks are in the folder that an update replaces, and you would lose them. First copy the bookmark folder to a place outside of `app`, choose it in the app, and check that your bookmarks are there.
2. Download the [new package](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip), and unpack it.
3. Give the old folder `app` the name `app-old`, and put the new `app` in its place.
4. Load the page again. When you see your bookmarks, delete `app-old`.

An update does not change the `AGENTS.md` in your bookmark folder. To get the rules of the new version, delete that file and load the page again. When the browser asks for the folder, agree to it. The app then writes the file again. When you added rules of your own to it, keep a copy.

## Other ways to run it

A double click is enough for one person on one computer. With both ways below, open <http://localhost:8080> after the command. The server answers only to your own computer.

With any static file server, for example the one of Python. Run the command in the folder that holds `app`. On Windows, write `py` in place of `python3`:

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory app
```

With a container. The image holds the app, so you download nothing before it:

```bash
docker run --rm -p 127.0.0.1:8080:8080 ghcr.io/yazilim-vip/bookmark-manager
```

Your bookmarks never go into the container, because the browser reads and writes them. The server stops when you close the terminal or press `Ctrl+C`. For an update, run `docker pull ghcr.io/yazilim-vip/bookmark-manager`, start the container again, and load the page again.

Chrome remembers your bookmark folder for the address of the app. When you change the way to run it, or the port, choose the folder again, and drag the button for the bookmarks bar again when you [use it](save-a-page.md).
