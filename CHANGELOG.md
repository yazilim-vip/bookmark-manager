# Changelog

The newest version is first. The versions 0.1.0 and 0.2.0 came before the project was public, so they have no download.

## v0.5.0

Your coding agent now finds your bookmarks by itself, from any project. Before, you had to tell it where they are.

- A small program comes with the app. It runs on your computer, opens your bookmark folder for the app, and gives your agent tools to find, add, change, delete, and restore bookmarks. It needs Node.js 22 or later, or Docker.
- The app shows the full path of your bookmark folder, and you can choose another one there. The tools of your agent follow at once.
- With the program, the browser asks for no permission for the folder, and the app opens in other browsers too. The tests run in Chrome only.
- The installation asks for no folder. It uses the standard places of your system, connects your agent, and starts the app with your session.
- The container holds the program too, with your bookmark folder mounted. The [new command](https://bookmarks.yazilim.vip/install/#by-hand-with-a-container) starts again with Docker. The old command works as before, without the tools.
- The image answers only to your own computer. A company that served the app from it for other computers puts the folder `app` on its web server in place of it.
- The double click on `index.html` still works, without the tools.

To update, give the [text for the agent](https://bookmarks.yazilim.vip/install/#with-your-coding-agent) to your agent again. The app starts with a new, empty folder. When you are asked for your old folder, click "Choose another folder" and paste its full path. No bookmark is moved or copied.

Know this before you update:

- An agent with the tools can search your bookmarks in each project, and the results go to the company that runs its AI.
- Other programs and other people who are signed in to your computer at the same time can open the app. [Privacy](https://bookmarks.yazilim.vip/privacy/#other-programs-and-other-accounts) says what to do then.
- The installation by an agent was tested on macOS, with one agent. Nobody has tested it on Windows, on Linux, with another agent, or on a computer that a company manages. An agent that knows only the newest form of MCP, without the handshake `initialize`, does not work yet.

## v0.4.1

- The app no longer starts a bookmark file in its own folder `app`, because an update replaces that folder. When your bookmarks are there already, the app still opens them, and tells you to move them.

## v0.4.0

- The app is also a container image, `ghcr.io/yazilim-vip/bookmark-manager`. One command runs it, without a download of the app.
- An update by a coding agent never deletes bookmarks inside the `app` folder. The agent stops and tells you where they are.
- The documentation site has the address <https://bookmarks.yazilim.vip/>.

## v0.3.0

- The app is in English or Turkish. It follows the language of your browser, and you can choose the other language at the bottom left.
- The order by name and the dates follow the language.
- The project has a [documentation site](https://bookmarks.yazilim.vip/), with a quick start and pictures.

## v0.2.0

- A button in the bookmarks bar brings the open page into the app, without an extension.
- A web address that you paste into the app opens the filled dialog for a new bookmark.

## v0.1.0

- The app keeps your bookmarks in one file, in a folder that you choose. Your own coding agent can change the same file.
- It imports the bookmarks of Chrome with their folders.
- You find a bookmark by folder, or by a word in it.
- You add, edit, move, delete, and restore bookmarks, change the folders, and undo your changes.
- Your agent can install and update the app.
