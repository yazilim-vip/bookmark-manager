Issue: GitLab #2

## Why

The product is new, and its decisions live only in the first conversation with the owner and in a prototype. The next pieces of work, the design of the user interface first, need one place that says what the product is, who uses it, what it does not do, and how it is built.

## What Changes

- `docs/overview.md` says what the product is, and lists its capabilities.
- `docs/architecture.md` says how the product is built, and why.
- `AGENTS.md` and `README.md` point a coding agent and a person to the two documents and to the specs.
- `openspec/config.yaml` makes this repository the place of the specs of the product. It comes with this plan.

The two documents record these answers. The owner gave them in the conversation of 2026-12-30, or approved them there as a part of the design and the work map.

1. **The problem and the users.** A person wants to manage bookmarks on a computer where the browser is managed by a company and an extension often cannot be installed. All data stays on that computer. Sorting bookmarks by hand takes too much time. The first user is the owner.
2. **The limits of the scope.** The product has no browser extension, no account, no server that stores or sees bookmarks, and no sync between computers. The app calls no AI provider. The user brings an agent of their own.
3. **The first usable slice.** A user chooses a folder, imports the bookmarks of Chrome, finds a bookmark by browsing or searching, and lets an agent change the file.
4. **The capabilities.** `bookmark-store`, `chrome-import`, `browse-and-search`, `edit-bookmarks`, `bookmarklet-capture`, and `packaging`.
5. **The parts and the repositories.** Two parts: a static web app, and the bookmark folder with its file and the rules for an agent. One repository holds the product.
6. **The systems outside the product.** Chrome, through its HTML export and its access to a local folder. The coding agent of the user, through the bookmark file. No other system.
7. **The limits of the build.** The app is static files. It runs from any static file server, and a container is one way to run it, never a requirement. The bookmark file is the only durable copy of the data. A text from a bookmark is data: the app never runs it, and the rules tell an agent never to follow it.

Out of scope:

- The code of the app. The prototype stays outside the repository until the change of `bookmark-store`.
- A spec of a capability. The first change that touches a capability writes its spec.
- The look of the screens. The issue `GitLab #3` holds the design.
- A pipeline and a deployment.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

- This repository: `docs/overview.md`, `docs/architecture.md`, `AGENTS.md`, `README.md`, and `openspec/`.
- Open, and not decided here: whether Chrome on the target computer can write to a chosen folder. The documents name it as an unproven assumption, and `GitLab #4` answers it.
