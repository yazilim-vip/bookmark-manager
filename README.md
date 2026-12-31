# Bookmark Manager

Your bookmarks in one file on your own computer. You use them in a web app, and your coding agent finds, adds, and sorts them from any project.

Tell your agent:

```text
Move all bookmarks about Kubernetes into the folder Work / Platform.
```

The open app shows the change after a few seconds, without a reload:

![The folder Work / Platform after an agent moved three bookmarks into it, with a note in the form that the folder changed](docs/images/change-by-agent.png)

It is for a person who cannot or does not want to install a browser extension. It runs on macOS, Windows, and Linux, and needs no account and no administrator rights. You can also use it without an agent.

> [!NOTE]
> The app sends your bookmarks to nobody. It has no telemetry, and it works without the internet. A coding agent is different: it sends what it reads to the company that runs its AI, so choose one that may see your bookmarks. [Privacy](docs/privacy.md) says more, and how to check it.

## Install it

Give this text to your coding agent, an AI assistant that can work with the files on your computer. The same text updates the app later:

```text
Install or update Bookmark Manager for me. Read this file completely first, and follow its steps:
https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/v0.5.0/app/INSTALL.md
```

[Other ways to install it](docs/install.md), by hand: Node.js, a container, or a double click.

The agent installs the app and connects itself to your bookmarks. It asks you to start a new session and to add a first bookmark, so that you see that it works. Then [import your bookmarks](docs/quick-start.md#3-import-your-bookmarks) from Chrome or Edge.

## How it works with your agent

A small program comes with the app. It runs on your computer, answers only to your computer, and knows where your bookmarks are.

- The program gives your agent tools to find, add, change, delete, and restore bookmarks. They speak the open Model Context Protocol (MCP), so the app depends on no provider.
- The tools work in each project, also when the app is not open. You name no path. When you choose another folder in the app, the tools follow.
- A tool never removes a bookmark for good, so you can restore it in the app. Before a change of more than 10 bookmarks, it copies the file.
- You and the agent can work at the same time. When you both change the same field, the app asks you.
- Your bookmarks stay plain text: each one is one line in the file `bookmarks.jsonl`.

```json
{"id":"3f0c8a52-6d1e-4b7a-9c35-2e8f1a7b4d60","url":"https://example.com/guide","title":"A guide","folder":["Work","CI/CD"],"tags":["reference"],"note":"Read chapter 2","created":"2026-01-31T09:30:00.000Z"}
```

An agent without MCP follows the `AGENTS.md` that the app puts into your bookmark folder. [Work with your agent](docs/agent.md) has more requests, and says how to remove the tools again.

## On a work computer

- The app needs no extension and no administrator rights. When the computer allows no program and no container, it is a folder of files that you open with a double click. An agent then has no tools, and you give it the path of your folder.
- The installation by an agent was tested on macOS, with one agent. Nobody has tested it on Windows, on Linux, with another agent, or on a computer that a company manages.
- A company can put the app on its own web server. [Privacy and on-premises use](docs/privacy.md#run-it-inside-a-company) shows how.

## What it does

- It imports the bookmarks of Chrome and Edge with their folders.
- It finds a bookmark by folder, or by a word in it.
- You add, edit, move, and delete bookmarks and folders, and undo your last changes while the page is open.
- A button in the bookmarks bar brings the open page into the app.
- It speaks English and Turkish, and it has a light and a dark look.

It does not sync between computers, it has no export for a browser, and it does not run on a phone. The tests of the app run in Chrome only.

## Documentation

All pages, with a search: <https://bookmarks.yazilim.vip/>. Good places to start:

- [Quick start](docs/quick-start.md): from nothing to your own bookmarks in the app
- [Work with your agent](docs/agent.md): what the tools do, and how to take back a change
- [Troubleshooting](docs/troubleshooting.md) and [FAQ](docs/faq.md)
- [What changed](CHANGELOG.md) in each version

An agent that needs the documentation reads <https://bookmarks.yazilim.vip/llms.txt>.

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) says how to report a problem and how to propose a change. For a security problem, follow [SECURITY.md](SECURITY.md).

[bookmarks-mcp](https://github.com/yazilim-vip/bookmarks-mcp) is another project: an MCP server that lets an agent change the bookmarks of Chrome or a JSON store.

## License

[MIT](LICENSE)
