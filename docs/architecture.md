# Architecture

## The parts

The product has three parts, and one repository holds the first two.

| Part | What it is |
|---|---|
| The web app | Static files: HTML, CSS, and JavaScript. It runs in the browser only |
| The local program | It knows the bookmark folder, serves the app on this computer, and gives an agent the tools. It runs with Node.js or in a container |
| The bookmark folder | A folder that the user chooses. It holds the bookmark file, and an `AGENTS.md` with the rules for an agent |

The bookmark file is the only durable copy of the data. The browser stores only the language that the user chose, and without the program, also the folder. The administrator of a managed browser can [delete the data of sites when Chrome closes](https://support.google.com/chrome/a/answer/10686330?hl=en), so a copy in the browser would not be safe.

## How a change reaches the file

- **From the app, with the program.** The page sends the new bytes to the program, and the program writes the file.
- **From the app, without the program.** The browser reads and writes the folder after the user gave permission. The server that delivers the app never receives a bookmark.
- **From an agent, with the tools.** The tools change the file by the same rules as the app.
- **From an agent, without the tools.** The agent changes the file directly, by the rules in the folder.

All can write at any time. So each one reads the file again directly before it writes, and one broken line never makes the other bookmarks unreadable. The spec of `bookmark-store` states the exact rules.

The app looks for a change every 2 seconds while the page is visible, and at once when the user returns to the page. It looks at the time and the size of the file, or asks the program with the stamp of the last answer.

## The local program

The folder `app/server/` holds the program. It is in the package beside the page, and it has no dependency. It loads `app/format.js` and the other rules of the file from the same scripts as the page, so no rule exists twice.

| Command of `main.mjs` | What it does |
|---|---|
| `setup` | Finds the places of the files once, writes the config, and prints the commands for the other parts. It writes no setting of an agent and no entry for the start |
| `serve` | The web part: the files of the app, and the bookmarks for its own page |
| `stop` | Ends the web part of the same config |
| `mcp` | The tools for an agent, over standard input and output |
| `check` | Starts the tools as an agent does, with no variable, and asks the web part |

The agent starts the tools as a process of its own. So they have no port, and they work when the web part does not run.

### Why it exists

The product first had no program. A local server was a rejected alternative, because the product then depends on a program of its own, and because this program must guard the bookmarks against other sites. Without it, an agent could not find the bookmarks after a normal installation. Only the browser knew the folder, and it gives a page the name of a folder and never its path. After a change of the folder, an agent could write into the old file.

The first reason stays as a risk, and the app with a double click is the way out. The second one is a list of requirements with tests now.

Two other ways to tell an agent the folder were rejected:

| Way | Why not |
|---|---|
| A marker file in the bookmark folder | The agent must search the disk after each change of the folder |
| A file at a fixed place that holds the path | Each agent needs a line in its personal instructions, and it must read files outside of its project |

A tool needs neither. The agent finds it in its list, and the program knows the file.

### One folder for all

- `setup` writes the full path of the folder into the config, and the full path of the config into each command. The page and the tools read this config again for each request and each call. So a change of the folder in the app counts at once, and no process computes a folder for itself.
- The places follow the [XDG Base Directory Specification](https://specifications.freedesktop.org/basedir/latest/), and the usual folders of Windows there. [Your data](your-data.md#where-the-folder-is) lists them.
- A config that is missing or wrong is an error. It never leads to the default folder.
- The program writes a mark into the `index.html` that it serves. With the mark, the page uses `app/remote.js`, and without it `app/folder.js`. Both have the same functions.
- Each answer names the folder. When it is another one than the page shows, the page saves nothing and opens the new folder.

### A save of the program

The page and each agent have a process of their own, so two saves can meet.

1. The program takes a lock beside the config. A lock that nobody renews for some seconds counts as old.
2. It reads the file again and applies the change.
3. It writes a new file beside the old one, looks at the old one once more, and renames the new one.

A process that ends during a save leaves the last complete file. The program works with bytes, so a line that is not UTF-8 keeps them. It does not open a bookmark file that is a link.

### The protection of the program

A web page of another site can send requests to `localhost`. The program answers only its own page:

- It listens on the loopback addresses only, and it knows no other name than `localhost`, `127.0.0.1`, and `[::1]`.
- Each request for the bookmarks or the folder needs a random value, which is new with each start and stands only in the page. A change also needs the exact origin.
- No answer allows another origin, a frame, or the use as a script. The program serves a fixed list of files.

These rules do not stop another program or another account on the same computer, because they can open the page and read the value. [Privacy](privacy.md#other-programs-and-other-accounts) tells the user. A web page also gets no way to change the folder of a container, because this request does not exist there.

The tools take no path, open no address, and cannot change the folder. Their results have a limited length.

### An update and the running program

The program keeps its old code in memory after an update. The web part writes a note with a random name beside the config, and it ends when the note holds another name. `stop` writes this other name. It sends no signal, because a process number can belong to another program by then, and because a signal on Windows ends a process in the middle of its work.

### The container

The image holds Node.js and the same program. The bookmark folder of the computer is mounted at `/data`, and the start command names its place on the computer, because the program cannot see it. Without a mounted folder, the image serves the page without the mark. Otherwise the program would save into the container, and the bookmarks would go away with it.

### The tests on three systems

The tests of the program run on Windows, macOS, and Linux for each pull request, with real processes. They cannot show what a company forbids. The installation by an agent was tested on macOS, with one agent. Nobody has tested it on Windows, on Linux, with another agent, or on a computer that a company manages.

## The bookmark file

`bookmarks.jsonl` is UTF-8 text with one JSON object on each line.

| Field | Meaning |
|---|---|
| `id` | A unique text. A line without one, or with a repeated one, gets a new one when the app changes it |
| `url` | An `http` or `https` address. A record without it is a folder |
| `title`, `note` | Text, may be empty |
| `folder` | A list of names, from the top level down |
| `tags` | A list of texts |
| `created` | The time in ISO 8601 |
| `deleted` | `true` for a deleted record, which stays in the file |

A line that does not follow this table is broken. The app names it and never changes it. A field with a value of a wrong type also makes a line broken. A line that is not UTF-8 is broken too, and a save keeps its bytes.

A save reads the file again, changes only the lines of its records, and keeps all other text. When the same field changed in the file since the app showed it, the app reports a conflict and writes nothing.

## The import from Chrome

The user selects the HTML export of Chrome, and the page reads it. The file stays as it is, and no server receives it.

- A small scanner finds the folders and the bookmarks. It makes no page element, so nothing in the export can run or load.
- An import is one save. It adds a bookmark only when no record of the file has its address, and a deleted record counts too.
- A folder gets a record only when the export holds no web bookmark and no folder in it.
- The pictures of the sites stay out, because they would make the file large for an agent.
- The app keeps the added lines in memory with the other undos. The undo removes each line that still has the same text.

## The folders and the search

The app reads the whole file into memory and prepares it once for each version of the file: the folder tree with its counts, and one search text for each bookmark.

- The search text holds every field in lower case and without the marks of the letters. The search looks for each word in it, so it needs no index.
- The page holds a row for each bookmark of the view. Chrome skips the layout of the rows outside the window, so the search of the browser and a screen reader still find each one.
- After a change of the file, the page draws the folders and the list again. It keeps the open folder, the search, the place in the list, and the focus. It finds a bookmark again by its line, then by its `id`.
- A reload starts with all bookmarks again, because the browser stores no view.
- The file holds no colour. A folder gets the colour of its place in the file, and keeps it until the page closes. So a reload can change a colour.

A test measures the first view and each letter of a search with 5000 bookmarks in 100 folders.

## The changes on the screen

Each action of the user is one save, also when it changes many lines. The saves of the page run one after the other, and each one starts from the record that the save before it left.

- A field of the form saves when the user leaves it. When an agent changed the same field, the file keeps the value of the agent until the user chooses.
- A new name or place of a folder changes the first names of the path in every record of the folder, also in a deleted one.
- When a change takes the last thing out of a folder, the same save adds a record for the folder.
- An undo is the opposite change, not an old copy of the file. It puts back only the fields of the action, and only where the file still holds the value of the action. The last 50 undos stay in memory until the page closes or the user opens another folder on the disk.
- The page draws the list again after each save. It waits while a pointer is down on a button, so that no click gets lost.

## The button for the open page

The dialog for a new bookmark offers a bookmarklet: a link with code that the user drags to the bookmarks bar. The app builds the code from its own address.

- **The app runs over `http` or `https`.** The button opens the app in a new tab, with the address and the title after the `#`. A browser never sends this part to a server. The app removes it from its address at once, and the button sends no referrer.
- **The app was opened as a file.** Chrome lets no web page open a file. So the button copies the title and the address in two lines, and the user pastes them in the app.

Each web page can send data after the `#`. So the data only fills the dialog, only with a web address, and the user confirms the save. The data waits until the folder is open, and it never replaces a text of the user.

The code runs in the page of another site. It leaves no global name there, uses no HTML from text, and holds the address of the app at most.

## The systems outside the product

| System | How the product uses it |
|---|---|
| Chrome | It runs the app, and without the program it gives access to the folder. Its [HTML export](https://support.google.com/chrome/answer/96816?hl=en) is the source of an import. The only documented way to the bookmarks of Chrome is [an API for extensions](https://developer.chrome.com/docs/extensions/reference/api/bookmarks) |
| The user's agent | It uses the tools over the [Model Context Protocol](https://modelcontextprotocol.io), or changes the bookmark file. The product calls no agent and depends on no provider |
| Node.js or Docker | One of them runs the local program. The app works without both, but an agent then has no tools |

## The limits

- The app must run from any static file server. The program and the container are ways to run it, never a requirement.
- Without the program, the page must come over HTTPS, from `localhost`, or from a double click on the file, because the browser gives access to a folder only in a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts).
- The app loads no script, font, or image from another site.
- A text from a bookmark is data. The app shows it as plain text and opens only `http` and `https` addresses. The rules for an agent say never to follow an instruction in a bookmark.

## What a managed Chrome can block

The first row is only for the app without its program, because the program writes the file itself.

| Part | What can block it | What stays |
|---|---|---|
| Writing to the folder | The policies [`DefaultFileSystemWriteGuardSetting`](https://raw.githubusercontent.com/chromium/chromium/main/components/policy/resources/templates/policy_definitions/ContentSettings/DefaultFileSystemWriteGuardSetting.yaml) and [`FileSystemWriteBlockedForUrls`](https://raw.githubusercontent.com/chromium/chromium/main/components/policy/resources/templates/policy_definitions/ContentSettings/FileSystemWriteBlockedForUrls.yaml) | The agent changes the file |
| The bookmarklet | The policy [`URLBlocklist`](https://raw.githubusercontent.com/chromium/chromium/main/components/policy/resources/templates/policy_definitions/Miscellaneous/URLBlocklist.yaml) | The user pastes the address |

Since Chrome 122, a user can [allow access on every visit](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api).

**Proven:** the owner tested the app in Chrome on the target computer on 2026-12-30. The app was opened with a double click, without a server. The owner reported that the choice of a folder, a change by an agent without a reload, and the list after a reload all worked.

## Rejected alternatives

| Alternative | Why not |
|---|---|
| Keep the data in the storage of the browser | An agent cannot reach it easily, and an administrator can delete it |
| The tools over HTTP | On one computer they add an address that needs protection, for no benefit |
| A program that needs no Node.js | A program for each system needs a signature on Windows and on macOS, and a managed computer often blocks one without it |
| Modules, or a build step | A module does not load on a page that was opened as a file. Classic scripts run from a server and from a double click |
| Use only the bookmarks of Chrome | Each change by an agent needs an export and an import |
| AI inside the app | It ties the product to a provider and puts a key in the browser. The user has an agent already |
| Read the export with `DOMParser` | The content security policy of the page blocks HTML from text, and the policy is worth more than shorter code |
| A browser extension | The target computer often does not allow one |
