# Design

## Context

See `proposal.md` for the reason. The organization `yazilim-vip` on GitHub exists, and Terraform manages its repositories. Its members cannot create one by hand. The organization is on the Free plan, so a private repository there has no site and no protected branch.

## Goals / Non-Goals

**Goals:**

- Nothing becomes public before the owner saw exactly what it is.

**Non-Goals:**

- The history of the development on GitHub.

## Decisions

### Start with one commit

The commits on GitLab hold the email address of the author, and the issues and merge requests name private repositories. A rewrite of that history needs a forced push, and old merge requests can still show the old commits. So the new repository gets the files of the main branch as one first commit, with the private address that GitHub gives to its users. The specs, the design documents, and the archived changes are files, so the reasons for the decisions move too.

The archived changes name issues by the name of the project and a number. These numbers belong to the archive on GitLab, and GitHub will use the same numbers for other issues. So the fourth one becomes `GitLab #4`, and one sentence in `CONTRIBUTING.md` explains it.

### Create the repository private, and open it as a separate step

A publication cannot be taken back, because others can copy the content at once. So the first apply makes a private repository. The files go there, a secret scan and the checks run on exactly that content, and the owner looks at it. A second apply makes it public, and adds the site and the protection of the main branch.

### Run the checks of the app for each pull request

A stranger can now send a change, so the checks cannot depend on the computer of the owner. A workflow runs all tests with the Chrome of the hosted runner, and builds the site. It has only the right to read, uses no secret, and never runs with the rights of the main branch on the code of a pull request. Each action of another party is pinned to a commit.

### Make a release with one command

GitHub cannot offer one folder of a tag as a download. So a workflow, which only a person with write access can start, reads `app/version.txt`, runs the checks, packs the folder `app`, and makes the tag and the release. It stops when the version has a release already. The file has the same name in each release, so the address of the latest one never changes, and an agent needs no API to find it. The notes come from `CHANGELOG.md`.

### Keep the site below the path of the project

The site gets the address `https://yazilim-vip.github.io/bookmark-manager/`. So its configuration names the path, and the links in the head of each page and in `llms.txt` work below it. `robots.txt` counts only at the root of a host, so it goes away.

### Keep GitLab as a private archive

An archived project is read-only. Its description names the new home. Its site is turned off, because an old copy of the documents would mislead. The releases `v0.1.0` and `v0.2.0` stay there. An installed app is not affected, because it never asks for an update by itself.

## Risks / Trade-offs

- [A private name or a real bookmark is in a file] → A secret scan, a search for private names, and a look of the owner at the private repository come before the opening.
- [A test that needs Chrome fails on the runner of GitHub] → The workflow runs in the private repository first. A test is repaired there and never switched off.
- [The older bookmarks project `bookmarks-mcp` of the organization has a similar name] → The README says in one sentence what differs.
- [The instructions that the agents of the owner use are private] → `AGENTS.md` holds what a contributor needs, and names no private repository.
