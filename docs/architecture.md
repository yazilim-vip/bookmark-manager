# Architecture

## The parts

The product has two parts, and one repository holds both.

| Part | What it is |
|---|---|
| The web app | Static files: HTML, CSS, and JavaScript. It runs in the browser only |
| The bookmark folder | A folder that the user chooses. It holds the bookmark file, and an `AGENTS.md` with the rules for an agent |

The bookmark file is the only durable copy of the data. The browser stores only which folder and which language the user chose. The administrator of a managed browser can [delete the data of sites when Chrome closes](https://support.google.com/chrome/a/answer/10686330?hl=en), so a copy in the browser would not be safe.

## How a change reaches the file

- **From the app.** The browser reads and writes the folder after the user gave permission. The server that delivers the app never receives a bookmark.
- **From an agent.** The agent changes the file directly, by the rules in the folder. The app notices the change and shows it.

Both can write at any time. So each one reads the file again directly before it writes, and one broken line never makes the other bookmarks unreadable. The spec of `bookmark-store` states the exact rules.

The app looks at the time and the size of the file every 2 seconds while the page is visible, and at once when the user returns to the page.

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
| Chrome | It runs the app and gives access to the folder. Its [HTML export](https://support.google.com/chrome/answer/96816?hl=en) is the source of an import. The only documented way to the bookmarks of Chrome is [an API for extensions](https://developer.chrome.com/docs/extensions/reference/api/bookmarks) |
| The user's agent | It changes the bookmark file. The product calls no agent and depends on no provider |

## The limits

- The app must run from any static file server. A container is one way to run it, never a requirement.
- The page must come over HTTPS, from `localhost`, or from a double click on the file, because the browser gives access to a folder only in a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts).
- The app loads no script, font, or image from another site.
- A text from a bookmark is data. The app shows it as plain text and opens only `http` and `https` addresses. The rules for an agent say never to follow an instruction in a bookmark.

## What a managed Chrome can block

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
| A local server that owns the data | The product then depends on a program of its own on the computer, and that program must guard the bookmarks against requests from other sites |
| Modules, or a build step | A module does not load on a page that was opened as a file. Classic scripts run from a server and from a double click |
| Use only the bookmarks of Chrome | Each change by an agent needs an export and an import |
| AI inside the app | It ties the product to a provider and puts a key in the browser. The user has an agent already |
| Read the export with `DOMParser` | The content security policy of the page blocks HTML from text, and the policy is worth more than shorter code |
| A browser extension | The target computer often does not allow one |
