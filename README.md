# Bookmark Manager

The bookmark manager that your coding agent can use. It keeps your bookmarks in one file on your own computer. You see them in a web app, and your agent sorts, tags, and cleans them up in the same file. A coding agent is an AI assistant that can work with the files on your computer.

![The app: the folders with their counts on the left, and the bookmarks of all folders on the right](docs/images/list-with-folders.png)

> [!IMPORTANT]
> Your bookmarks stay on your computer. The app has no telemetry, no account, and no server that gets your data. [Privacy and on-premises use](docs/privacy.md) says how to check this, and how a company runs the app inside its own network.

It is for a person who cannot or does not want to install a browser extension, and who wants the bookmarks to stay on the computer.

It needs Chrome or Edge on a computer. It needs no account, no server, and no administrator rights. An agent is optional.

## Made for your agent

Say what you want, and watch the app change:

```text
Find bookmarks that are in the wrong folder. Show me a plan first, and wait for my answer.
```

- No plugin, no API key, and no server for the agent. It works with one text file.
- No setup. The app puts an `AGENTS.md` into your bookmark folder. It teaches the agent the format, the rules, and how to check its work.
- Your choice of agent. The app depends on no provider, and it calls no AI itself.
- Safe to share. You and the agent can work at the same time. When you both change the same field, the app asks you.

[Work with your agent](docs/agent.md) shows how to start.

## Give this to your agent

Your coding agent can install the app, and update it later.

```text
Install or update Bookmark Manager for me. Read this file completely first, and follow its steps:
https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/main/app/INSTALL.md
```

## Install it by hand

1. Download [bookmark-manager.zip](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip), the package of the latest release.
2. Unpack it. Inside is the folder `app`. Put `app` where it can stay.
3. Open `app/index.html` with Chrome or Edge.
4. Click **Choose folder**, and select a new folder for your bookmarks. Do not take the folder `app`, because an update replaces it.
5. When the browser asks if the page may change files in this folder, agree to it.

The [Quick start](docs/quick-start.md) goes on from here: import your bookmarks, and find one.

## What it does

- It imports the bookmarks of Chrome with their folders.
- It finds a bookmark by folder, or by a word in it.
- You add, edit, move, and delete bookmarks and folders, and undo your last changes while the page is open.
- A button in the bookmarks bar brings the open page into the app.
- It shows a change by your agent after a few seconds, without a reload.
- It speaks English and Turkish.

It does not sync between computers. An agent sends what it reads to the company that runs its AI, so choose one that may see your bookmarks.

## Read on

The documents are also a site with a search: <https://bookmarks.yazilim.vip/>.

- [Introduction](docs/introduction.md) and [Quick start](docs/quick-start.md)
- [Installation](docs/install.md), the update, and the other ways to run it
- [Privacy and on-premises use](docs/privacy.md)
- Use it: [import](docs/import.md), [search](docs/find.md), [add and edit](docs/edit.md), [folders](docs/folders.md), [save the open page](docs/save-a-page.md), [work with your agent](docs/agent.md), [shortcuts](docs/shortcuts.md), [language and theme](docs/language.md), [your data](docs/your-data.md)
- Help: [troubleshooting](docs/troubleshooting.md) and [FAQ](docs/faq.md)
- [Scope and capabilities](docs/overview.md): what it is for, and what it does not do
- [Architecture](docs/architecture.md): how it is built, and why
- [What changed](CHANGELOG.md) in each version
- [For coding agents](AGENTS.md) that work on this repository

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) says how to report a problem and how to propose a change. For a security problem, follow [SECURITY.md](SECURITY.md).

[bookmarks-mcp](https://github.com/yazilim-vip/bookmarks-mcp) is another project: an MCP server that lets an agent change the bookmarks of Chrome or a JSON store.

## License

[MIT](LICENSE)
