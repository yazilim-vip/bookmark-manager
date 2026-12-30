# Design

## Context

See `proposal.md` for the reason, and `docs/architecture.md` for the parts and limits of the product. A throwaway prototype proved reading and writing with a private folder of the browser. The repository holds no code yet. The screens are in `docs/design/`.

The owner tested a real folder on the target computer with a small page: choose, write, read, delete, and permission after a reload. The owner reported that every step passed. Task 3.4 repeats the test with the app itself.

## Goals / Non-Goals

**Goals:**

- One small module owns the file. The later changes for import and edit use it, and never touch the file themselves.
- The app has no build step and no dependency at run time.

**Non-Goals:**

- A lock between the app and an agent. No agent would respect it.
- A merge of two values of one field. The user chooses, in `edit-bookmarks`.

## Decisions

### JSON Lines, one record on each line

An agent can find and change one line without the rest of the file, and a broken line stays alone. One JSON document was rejected: one wrong comma makes everything unreadable. SQLite was rejected: an agent cannot edit it as text.

| Field | Meaning |
|-------|---------|
| `id` | A unique text. The app and the agent make a UUID |
| `url` | The address. A record without it is a folder |
| `title`, `note` | Text, may be empty |
| `folder` | A list of names, from the top level down |
| `tags` | A list of texts |
| `created` | The time in ISO 8601 |
| `deleted` | `true` for a deleted record |

A folder exists when a folder record names it, or when a bookmark is in it or below it. So an agent can move a bookmark into a new folder without a second record.

A line without an `id`, or with an `id` that an earlier line has, is still shown. The app gives it a new `id` when it changes that line, and finds it by its exact text until then.

### Save by line

A change is a function on the text of the file. The app does these steps:

1. Read the file, with its time and size.
2. Find the line by `id`. Compare each field that changes with the value that the app last showed. When they differ, stop with a conflict.
3. Put the changed fields into the record of that line. All other lines keep their exact text.
4. Read the time and size again. When they changed, start again at step 1, at most 5 times.
5. Write. The browser writes to a temporary file and replaces the real one at the end, so a failed save leaves the old content.

Saves in one page wait for each other. Two open pages of the app behave as two writers, and the same steps protect them.

A save of the whole list from memory was rejected: it would remove every change that the app did not read yet.

### Look for changes with a timer

The app compares the time and the size of the file every 2 seconds while the page is visible, and at once when the user returns. It reads the content only when they differ. `FileSystemObserver` was rejected for now: the timer meets the 5 seconds, and it works in every browser that can open a folder.

### Plain scripts, also from a double click

The page loads classic scripts and holds the agent rules as text. Modules and `fetch` do not work on a page that was opened as a file. With classic scripts, the same files run from a server and from a double click, so the target computer may need no server. The tests load the same scripts in Node.js.

### No request to another site

A content security policy in the page allows only the files of the app, and blocks every connection. A bookmark reaches the page only as text, never as HTML.

### Languages

The rules for agents are in English, because every agent reads it. The texts of the app are Turkish, as in the mockup, and stand together in one file, so that a second language can follow.

## Risks / Trade-offs

- [An agent saves in the short time between step 4 and the end of step 5] → That change is lost. The time is a few milliseconds. The rules tell an agent to check its result, and to make a copy before a large change.
- [The app reads the file while an agent writes it] → A half line shows as broken for one check, and the next check corrects it. The app saves only by a user action, and step 4 sees that the file still changes.
- [An agent keeps an old copy in memory and writes the whole file back] → The changes of the app since then are lost. The rules say to read the file directly before each change and to change only single lines. The app cannot prevent it.
- [A policy closes the access later] → The app stays readable or explains the refusal, and the agent still changes the file.
