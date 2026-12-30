# Design

## Context

See `proposal.md` for the reason. The app is a folder of static files that runs from a double click. The owner proved this on the target computer. The project has no pipeline.

## Goals / Non-Goals

**Goals:**

- One folder of files for every way to run the app.
- An install needs no administrator rights, and no account once the project is public.

**Non-Goals:**

- To sign the release, or to publish a checksum. GitLab makes the archive on request and does not promise the same bytes each time.

## Decisions

### GitLab makes the download from the tag

GitLab gives an archive of one folder of a tag: `/-/archive/<tag>/<name>.zip?path=app`. So a release is only a tag with a release note, and the files are exactly those of the repository. A package that a pipeline builds was rejected: it needs a pipeline and adds nothing to files that need no build.

### The version is a file

`app/version.txt` holds the version without the `v` of the tag. An agent compares it with the latest release. The app itself does not show it, because a page that was opened as a file cannot read another file.

### Two texts, for two readers

`app/INSTALL.md` holds the steps for an agent. It is in the app folder, so it is in each download: a user who has only the package gives that to the agent. `docs/install.md` is for a person.

The short text names the address of `INSTALL.md` in the main branch, so a text that somebody copied stays correct after a release.

### An update moves the old folder away first

The agent puts the new files beside the old folder, checks them, gives the old folder another name, and puts the new one in its place. The path stays the same, so a bookmark in the browser to the app still works. The old folder goes away only after the user says that the app works.

The steps stop when the app folder holds a `bookmarks.jsonl`. Then the user chose the app folder for the bookmarks, and a replaced folder would lose them.

### A public web server image, only on this computer

The container command mounts the folder read-only into an official web server image and opens a port on `127.0.0.1` only. An image of our own was rejected: it needs a registry, a pipeline, and updates for security, and it holds the same files.

## Risks / Trade-offs

- [A user gives an agent a text that points to a file on the internet] → The file is short, and a person can read it. It asks for no secret, no administrator rights, and no change outside the folder that the user chooses.
- [Chrome remembers the bookmark folder for one address of the app] → After a change from the double click to a server, or of the port, the user chooses the folder again. The texts say so.
- [A company blocks downloads from GitLab] → The user brings the package another way, and the agent installs from it.
