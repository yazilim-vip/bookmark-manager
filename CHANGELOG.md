# Changelog

The newest version is first. The versions 0.1.0 and 0.2.0 came before the project was public, so they have no download.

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
