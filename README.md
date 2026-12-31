# Bookmark Manager

Your bookmarks in one file on your own computer. You use them in a web app, and your coding agent sorts, tags, and cleans them up in the same file.

Tell your agent:

```text
Move all bookmarks about Kubernetes into the folder Work / Platform.
```

The open app shows the change after a few seconds, without a reload:

![The folder Work / Platform after an agent moved three bookmarks into it, with a note in the form that the folder changed](docs/images/change-by-agent.png)

It is for a person who cannot or does not want to install a browser extension. It needs Chrome or Edge on a computer, no account, and no administrator rights. You can also use it without an agent.

> [!NOTE]
> The app sends your bookmarks to nobody. It has no telemetry, and it works without the internet. A coding agent is different: it sends what it reads to the company that runs its AI, so choose one that may see your bookmarks. [Check it yourself, or run it inside your company](docs/privacy.md).

## Install it

With your coding agent, an AI assistant that can work with the files on your computer. Give it this text, now and for each update:

```text
Install or update Bookmark Manager for me. Read this file completely first, and follow its steps:
https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/main/app/INSTALL.md
```

By hand:

1. Download [bookmark-manager.zip](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip), the package of the latest release.
2. Unpack it. Inside is the folder `app`. Put `app` where it can stay.
3. Open `app/index.html` with Chrome or Edge.
4. Click **Choose folder**, and select a new folder for your bookmarks. Do not take the folder `app`, because an update replaces it.
5. When the browser asks if the page may change files in this folder, agree to it.

With a container, open <http://localhost:8080> after this command:

```bash
docker run --rm -p 127.0.0.1:8080:8080 ghcr.io/yazilim-vip/bookmark-manager
```

You need no volume, because the browser reads and writes your folder, and not the container.

Then [import your bookmarks](docs/quick-start.md#4-import-your-bookmarks) from Chrome or Edge.

## How it works with your agent

Each bookmark is one line of text in the file `bookmarks.jsonl`:

```json
{"id":"3f0c8a52-6d1e-4b7a-9c35-2e8f1a7b4d60","url":"https://example.com/guide","title":"A guide","folder":["Work","CI/CD"],"tags":["reference"],"note":"Read chapter 2","created":"2026-01-31T09:30:00.000Z"}
```

- You install nothing into the agent: no plugin, no skill, and no API key. The app puts an `AGENTS.md` with the rules into your bookmark folder. You can [read the rules](app/rules.js).
- Each agent that can edit files works. The app depends on no provider.
- The rules tell the agent to show a plan before it changes many bookmarks, and to copy the file before it changes more than 10.
- The rules also tell it to mark a deleted bookmark and not to remove it, so you can restore it in the app.
- You and the agent can work at the same time. When you both change the same field, the app asks you.
- It works from another project too. Two lines in the personal instructions of your agent [tell it where your bookmarks are](docs/agent.md#use-it-from-any-folder).

## On a work computer

- The app is a folder of files that you open with a double click. It needs no extension and no administrator rights.
- A company can put it on its own web server, or run the container image from its own registry. [Privacy and on-premises use](docs/privacy.md#run-it-inside-a-company) shows how.
- A company can forbid a page to write into a folder. Then the app can only show your bookmarks, or not open the folder. [What to do then](docs/troubleshooting.md#the-company-blocks-the-folder).

## What it does

- It imports the bookmarks of Chrome and Edge with their folders.
- It finds a bookmark by folder, or by a word in it.
- You add, edit, move, and delete bookmarks and folders, and undo your last changes while the page is open.
- A button in the bookmarks bar brings the open page into the app.
- It speaks English and Turkish, and it has a light and a dark look.

It does not sync between computers, it has no export for a browser, and it does not run in Firefox, in Safari, or on a phone.

## Documentation

All pages, with a search: <https://bookmarks.yazilim.vip/>. Good places to start:

- [Quick start](docs/quick-start.md): from nothing to your own bookmarks in the app
- [Work with your agent](docs/agent.md): more requests, and how to take back a change
- [Troubleshooting](docs/troubleshooting.md) and [FAQ](docs/faq.md)
- [What changed](CHANGELOG.md) in each version

An agent that needs the documentation reads <https://bookmarks.yazilim.vip/llms.txt>.

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) says how to report a problem and how to propose a change. For a security problem, follow [SECURITY.md](SECURITY.md).

[bookmarks-mcp](https://github.com/yazilim-vip/bookmarks-mcp) is another project: an MCP server that lets an agent change the bookmarks of Chrome or a JSON store.

## License

[MIT](LICENSE)
