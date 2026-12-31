Issue: #13

# Proposal

## Why

The main purpose of the product is that the user's own agent works on the bookmarks. After a normal installation it cannot. Only the browser knows which folder the user chose, and it gives a page the name of a folder, never its path. So the agent has to ask or to guess, and after a change of the folder it can write to the old file.

## What Changes

- A small local program comes with the app. It owns the bookmark folder, serves the app on this computer, and gives an agent tools for the bookmarks over the Model Context Protocol (MCP). The agent never needs a path.
- The user can change the folder in the app. The tools follow at once, without a change of the settings of the agent.
- It works on Windows, macOS, and Linux, with Node.js or with a container. The tests of the program run on all three systems.
- The files get places by the XDG Base Directory Specification, and by the usual folders of Windows there. Because a default place exists, the installation asks for no folder.
- The container holds the same program. The bookmark folder of the computer is mounted into it. The old command without a folder keeps working as before.
- The installation connects the agent, and it ends only after the user saw a bookmark of the agent in the app.
- The text for the agent points to a released version, not to the main branch.
- `index.html` with a double click stays for a computer that allows no program. The app then says that an agent cannot find the folder by itself, and gives a text to copy.

Out of scope: AI inside the app, a sync, a change of the format of `bookmarks.jsonl`, a move of existing bookmarks to another folder, a list of the folders of the computer in the app, MCP over the network, and a program that needs no Node.js and no container.

## Capabilities

### New Capabilities

- `local-program`: the program that owns the folder, the places of its files, the change of the folder, and its protection against other sites.
- `agent-tools`: the tools that an agent uses to find and change bookmarks without a path.

### Modified Capabilities

- `bookmark-store`: the choice of the folder in both ways to run the app, what the browser remembers, and which requests the page sends.
- `packaging`: how the app runs, what the container gets, and an installation that connects the agent.
- `contributing`: the tests of the program run on three systems.
- `product-guide`: the README leads to one way to install, and the text for the agent stands alone.

## Impact

- New: the folder `app/server/` with the program, `app/remote.js` as the access to the folder through the program, and tests for both.
- Changed: `app/folder.js`, `app/app.js`, `app/texts.js`, `app/rules.js`, `app/INSTALL.md`, `Dockerfile`, the README, the pages for a user, `.github/workflows/checks.yml`, `docs/architecture.md`, `docs/privacy.md`, `SECURITY.md`, `AGENTS.md`, and the version 0.5.0.
- Removed: `container/default.conf`.
- The program needs Node.js 22 or later, or a container. It has no dependency and no build step.
