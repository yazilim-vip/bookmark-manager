# Scope and capabilities

Bookmark Manager keeps the bookmarks of one person in a local file. The person browses and searches them in a web app, and a coding agent of their choice can find, add, edit, sort, or remove them from any project.

## The problem and the users

On a computer that a company manages, a person often cannot install a browser extension. The bookmarks of the browser alone are slow to sort by hand. The person also wants all data to stay on that computer.

The product is for that person.

## What the product does not do

- It has no browser extension.
- It has no account, and no server on another computer that stores or sees a bookmark. Its local program answers only to the same computer.
- It does not sync bookmarks between computers. Each computer has its own file.
- The app calls no AI provider. The user brings an agent, and the user decides which one may read the bookmarks.

An agent sends what it reads to its own provider, also the results of the tools. For the bookmarks of a job, use an agent that the employer allows.

## Capabilities

- `bookmark-store`: keep bookmarks in one local file that the app and an agent both change safely.
- `chrome-import`: bring bookmarks and their folders in from the HTML export of Chrome.
- `browse-and-search`: find a bookmark by folder, or by a word in it.
- `edit-bookmarks`: add, edit, delete, and restore a bookmark on screen.
- `bookmarklet-capture`: bring the open page into the app with a button in the bookmarks bar, without an extension. The app opens with the filled dialog, or, when it was opened as a file, the user pastes the page into it. The user confirms each save.
- `interface-language`: show the app in English or in Turkish. It follows the language of the browser until the user chooses one.
- `local-program`: one program on the computer knows the bookmark folder, serves the app, and keeps other sites away.
- `agent-tools`: an agent finds and changes the bookmarks with tools, from any project and without a path.
- `packaging`: install the app with an agent, and run it with its program, in a container, from any static file server, or with a double click.

The list is a map. The spec of a capability, in `openspec/specs/`, is the contract. Each spec is written with the first change that touches the capability.

## Where to read on

- How to use it: [introduction.md](introduction.md)
- How the product is built, and why: [architecture.md](architecture.md)
- How the screens look and behave: [design/design-rules.md](https://github.com/yazilim-vip/bookmark-manager/blob/main/docs/design/design-rules.md), and the clickable [design/mockup.html](https://github.com/yazilim-vip/bookmark-manager/blob/main/docs/design/mockup.html)
- Open work: the [issues](https://github.com/yazilim-vip/bookmark-manager/issues) of this project
