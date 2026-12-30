# Install or update Bookmark Manager: steps for a coding agent

A user gave you this file and wants you to install Bookmark Manager, or to update it. The app is one folder of static files. It needs no build, no package manager, and no administrator rights. It runs in Chrome or Edge on macOS, Windows, and Linux.

## Rules

- Write only in the folder that the user chooses for the app, in its parent folder, and in one new temporary folder. Remove the temporary folder at the end.
- Never open, move, or change a file with the name `bookmarks.jsonl`, or the folder that holds it. It holds the bookmarks of the user.
- Never delete a folder before the user says that the new app works.
- When a step fails, or the state is not one of those below, stop and tell the user what you found.

## 1. Get the package

When the user gave you a package, or this file came from an unpacked package, use that one. Otherwise download `https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip` into the temporary folder, follow the redirects, and unpack it there. This address always gives the latest release.

When you cannot reach the address, ask the user to download the package in the browser and to give you its place.

The package holds the folder `app` and nothing else. `app` must hold `index.html` and `version.txt`, and `version.txt` holds the version of the package. When one is missing, the download is not a release, so stop.

## 2. Find the place

Ask the user where the app is, or where it must go. Suggest a folder `bookmark-manager` in the home folder of the user. The app is then the folder `app` in it.

Look at that `app` folder before you write:

| What you find | What to do |
|---|---|
| Nothing, or an empty folder | Install: step 3 |
| `index.html` and `version.txt`, or `index.html` with `format.js` and `folder.js` | The app is installed: step 4 |
| `bookmarks.jsonl`, with or without the app | Change nothing. Tell the user that the bookmarks are in the app folder. The user must first move them to a folder of their own and choose that folder in the app |
| Anything else | Change nothing. Ask the user for another place |

## 3. Install

1. Copy the folder `app` of the package to the place.
2. Compare the names and the sizes of all files with the package.
3. Continue with step 5.

## 4. Update

1. Compare `version.txt` of the installed app with the one of the package. When the file is missing, the installed app is older than every release. When the versions are equal, or the installed one is newer, tell the user and change nothing.
2. Copy the folder `app` of the package beside the installed one, with the name `app-new`. Compare the names and the sizes of all files with the package.
3. Rename the installed folder `app` to `app-old`. When `app-old` exists already, ask the user before you do anything with it.
4. Rename `app-new` to `app`. When this fails, give `app-old` its old name back.
5. Ask the user to load the page of the app again and to say if it works. Then delete `app-old`. When it does not work, delete the new `app` and give `app-old` its old name back.

## 5. Tell the user

- Which version is installed, and where.
- How to open it: open `index.html` in the `app` folder with Chrome or Edge, for example with a double click, and keep a bookmark to it. Say this with the full path. When another browser is the default one, the user must choose Chrome or Edge.
- What to do first, after a new install: choose a folder for the bookmarks. It must be a folder of its own, outside of the `app` folder. The app puts an `AGENTS.md` into it, with the rules for an agent that changes bookmarks.

Do not start a server or a container unless the user asks for one. The file `docs/install.md` of the project holds these ways.
