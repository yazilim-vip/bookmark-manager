# Installation

The app is one folder of static files. It needs Chrome or Edge, and it needs no build, no account, and no administrator rights.

## With your coding agent

Give this to your agent:

```text
Install or update Bookmark Manager for me. Read this file completely first, and follow its steps:
https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/main/app/INSTALL.md
```

When your agent cannot open the address, download the package as below, and tell the agent to follow the file `INSTALL.md` in it.

## By hand

1. Download [bookmark-manager.zip](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip), the package of the latest release.
2. Unpack it. Inside is the folder `app`. Put `app` where it can stay.
3. Open `app/index.html` with Chrome or Edge.
4. Choose a folder for your bookmarks. Take a folder of its own, not the `app` folder, because an update replaces that one.

## Update

With your agent, give it the same text again. By hand, put the new `app` folder in the place of the old one, and load the page again. Your bookmarks are in the folder that you chose, so they stay.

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

Your bookmarks never go into the container, because the browser reads and writes them. For an update, run `docker pull ghcr.io/yazilim-vip/bookmark-manager`, start the container again, and load the page again.

Chrome remembers your bookmark folder for the address of the app. When you change the way to run it, or the port, choose the folder again, and drag the button for the bookmarks bar again when you [use it](save-a-page.md).
