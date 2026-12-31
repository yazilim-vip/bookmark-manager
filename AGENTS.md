# Bookmark Manager

## Identity

A bookmark manager on a local file: a static web app, and a small local program that serves it and gives the user's own coding agent tools for the bookmarks. This repository holds the code, the specs, and the issues of the product.

## Local facts

- `docs/introduction.md`: the start page of the documentation site. The other pages for a user are beside it, one for each topic, with pictures. `site/pages.mjs` holds their order.
- `docs/overview.md`: what the product is for, what it does not do, and its capabilities.
- `docs/architecture.md`: the parts, the limits, and the rejected alternatives. Read it before you choose a technology.
- `openspec/`: the specs and the changes. This repository is the spec place of the product.
- The issues of this project are the only list of open work.
- `main` takes pull requests only. `.github/workflows/checks.yml` runs all tests and builds the documentation site for each pull request. Run the checks that your change touches locally first.
- `CONTRIBUTING.md`: what a pull request needs. It holds for an agent too.
- Write documents, specs, issues, and code comments in English.
- Never commit real bookmarks. Use invented ones in tests and examples.

## Code

The app is plain HTML, CSS, and JavaScript, with no build step, no dependency, and no `package.json`. It runs with its local program, from any static server, and with a double click on `app/index.html`. Use classic scripts in the page: a module and `fetch` do not work on a page that was opened as a file.

### The page

| File | What it owns |
|------|--------------|
| `app/language.js` | The language of the app: the choice by the languages of the browser, and the stored choice of the user. It loads first, and no other file touches this storage |
| `app/format.js` | The record format, and how a line of `bookmarks.jsonl` is found, added, changed, and removed. No page and no folder |
| `app/folder.js` | The access to the folder through the browser: choice, permission, reading, and the safe save. No other file touches the folder |
| `app/remote.js` | The access to the folder through the local program, with the functions of `folder.js`. It is in use when the page holds the mark of the program. No other file sends a request |
| `app/importer.js` | The HTML export of Chrome: its content, the choice of the new records, and the undo. No page and no folder |
| `app/browse.js` | The folder tree with its counts, the search, the order of the list, and the item that keeps the focus after a change of the file. No page and no folder |
| `app/edit.js` | Each change that the user makes, as a change of the text, and its undo. No page and no folder |
| `app/capture.js` | What a paste or the data after the `#` holds, and the code of the button for the bookmarks bar. No page of the app and no folder |
| `app/rules.js` | The `AGENTS.md` that the app puts into the folder of the user, in English |
| `app/texts.js` | Every text on the screen, in English and in Turkish. `Texts` is the object of the language in use |
| `app/page.js` | The parts of the page that the next three files share: elements, icons, fields, and the choice of a folder. They show the text of a bookmark only with `textContent` |
| `app/form.js` | The form for one bookmark: the save of each field, and the choice after a change by an agent |
| `app/dialogs.js` | The dialogs for a new bookmark, with the button for the bookmarks bar, and for a folder |
| `app/app.js` | The screens, the notices, the folders, the list, the deleted bookmarks, the keyboard, the import dialog, the pages that arrive from the browser, and the queue of the saves with the undos |
| `app/index.html`, `app/style.css` | The page with its content security policy, and the design rules as CSS |

For an action of the user, call `act(change, options)` in `app/app.js`. It saves, shows the message, and keeps the undo. `change` gets the current text of the file and returns the result of a function of `Edit`. `save(change)` does only the save, also with `Importer.add`. The result holds what the last run of `change` returned.

- `change` can run more than once, because the file can change during a save. So it must depend only on the text that it gets.
- The saves run one after the other. So read the record that the user saw inside `change`, as `Form.shown(subject)` does, and not before the save.
- Nothing on the page may move while a pointer is down on a button. `pressed` in `app/app.js` is the promise to wait for.

The text of the functions `tools`, `openApp`, and `copy` in `app/capture.js` runs in the page of another site. So they use nothing from outside of them and hold no line comment. A button that a user dragged before keeps its old code.

A new text goes into both languages in `app/texts.js`, with the same key and the same kind. Beside a number, use a function, because English has a plural there. No other file asks for the language to choose a text. A sort, a date, or a `lang` attribute uses `Language.code`. A change of the language loads the page again, so nothing has to change its text in an open page.

After each change of the file, the page draws the folders and the list again. So keep what the user looks at in `view` in `app/app.js`, as paths and records, never as a page element.

### The local program

`app/server/` holds the program for Node.js 22 or later, as modules without a package. Read "The local program" in `docs/architecture.md` before you change it.

| File in `app/server/` | What it owns |
|------|--------------|
| `main.mjs`, `commands.mjs` | The start, which refuses an old Node.js, and the commands `setup`, `serve`, `stop`, `mcp`, and `check` |
| `places.mjs`, `config.mjs`, `source.mjs` | The standard places of the files, the config, and where the folder comes from: the config or the start command of a container. Only `setup` computes a place |
| `setup.mjs`, `start.mjs`, `node.mjs` | The output of `setup`: the commands, the entry for the start with the session on each system, and the path of Node.js that stays valid |
| `running.mjs` | The note about the running web part, and its end by `stop` |
| `folder.mjs` | The check and the change of the bookmark folder |
| `bookmarks.mjs`, `disk.mjs`, `lock.mjs` | The reading and the safe save of the bookmark file, and the lock between processes |
| `rules.mjs` | Loads the scripts of the page that hold the rules of the file. Never write such a rule a second time |
| `web.mjs`, `port.mjs` | The web part with its protection, and the port |
| `mcp.mjs`, `tools.mjs` | The protocol, and the tools with their descriptions, which an agent reads |
| `check.mjs`, `problem.mjs` | The test of an installation, and each problem with its text |

- A process that gets `--config` reads no variable. A second place that computes the folder brings back the fault that the program repairs.
- Standard output of `mcp` belongs to the protocol. Write everything else to standard error.
- A change of a request between the page and the program needs both sides, and the stand-in in `test/program-stand-in.mjs`. A test compares them.
- The program writes only the bookmark file with its new file and its copy, `AGENTS.md`, its config, its lock, and its note. Name a new file in the design of a change first.

## Checks

Run all from the root of the repository. They need Node.js 22 or later and install nothing. `test/package.test.mjs` also needs Git, and the six page tests need Chrome. Two commands run all of them. The first one takes one file after the other, because some page tests hold a time limit, so never run two of them at the same time:

```bash
node --test --test-concurrency=1 test/*.test.mjs
node --test test/program/*.test.mjs
```

No test may touch the real home folder, the port 8080, or a container with the name `bookmark-manager`: they belong to the user of the computer. `test/program/program.mjs` gives each test a home folder and a port of its own.

| Command | What it checks |
|---------|----------------|
| `node --test test/store.test.mjs` | The format, the save, and the agent rules. Takes less than a second |
| `node --test test/import.test.mjs` | The import of the Chrome export and its undo, and the time for 5000 bookmarks. Takes less than a second |
| `node --test test/browse.test.mjs` | The folder tree, the search, and the order of the list. Takes less than a second |
| `node --test test/edit.test.mjs` | The changes of the user and their undo, and the time to rename a folder with 5000 bookmarks. Takes less than a second |
| `node --test test/capture.test.mjs` | The paste, the data after the `#`, and the code of the button. Takes less than a second |
| `node --test test/language.test.mjs` | Both languages have the same texts, and the choice by the languages of the browser. Takes less than a second |
| `node --test test/guide.test.mjs` | The README and the pages for a user: each control in bold is a text of the English app, each picture is in a document, each link to a file works, the text for an agent is the same everywhere and names the version, and `llms.txt` names each document. Takes less than a second |
| `node --test test/package.test.mjs` | The version, the files that the page and the program load, the addresses in the texts, and the package and the notes of a release. Takes less than a second |
| `node --test test/image.test.mjs` | The container image, with the commands of `docs/install.md` as they stand there: the page, the tools, another folder, the rights, and the old command without a folder. It needs Docker, and skips itself without it. Takes about 10 seconds |
| `node --test test/program/*.test.mjs` | The local program with real processes: `places` for the places and the entries, `save` for changes at the same time, `web` for the protection and the change of the folder, and `tools` for the tools. The workflow runs them on Windows, macOS, and Linux. Takes about 30 seconds |
| `node --test test/program-page.test.mjs` | The page over the real program, with the real tools, and a page of another site that tries to reach the bookmarks, in headless Chrome. It also compares the stand-in with the program. Takes about 15 seconds |
| `node --test test/remote-page.test.mjs` | The page over the stand-in: each screen and each notice of the program, and the change of the folder, in headless Chrome. Takes about 30 seconds |
| `node --test test/language-page.test.mjs` | The change of the language, and each text of the app in headless Chrome: no Turkish text in the English app, and room for all texts at 360 pixels. Takes about 10 seconds |
| `node --test test/capture-page.test.mjs` | The button on pages of other sites, the filled dialog, and the paste in headless Chrome. Takes about 20 seconds |
| `node --test test/edit-page.test.mjs` | The form, the dialogs, the deleted bookmarks, and the undo in headless Chrome. Takes about 20 seconds |
| `node --test test/browser.test.mjs` | All other parts of the app in headless Chrome, over http and as an opened file, and the time of the search with 5000 bookmarks. Takes about 50 seconds |

A test has the name of its scenario in the spec. `test/page.mjs` starts Chrome for the six page tests, each with a clipboard of its own and in Turkish. The variable `CHROME` names the browser. Without it, the tests take Google Chrome in its usual place on macOS. On Linux, the page tests use the font Liberation Sans, which comes with Google Chrome, so that a text has the same room on each computer. `test/export.mjs` builds an invented export in the shape that Chrome writes, and `test/load.mjs` loads the scripts of the app without a browser, in a language of your choice. The tour in `test/language-page.test.mjs` must bring each text to the page, so add a step for a new text.

## Documentation

The documents are plain Markdown and readable on GitHub. In `README.md` and the pages for a user, bold is only for the name of a control, with the exact words of the English app. When a document and the app disagree, the app is right. Name no AI product and no provider: write "your coding agent". A new page needs a line in `site/pages.mjs`, and a first paragraph that says what it is about, because `llms.txt` and the search engines show it.

### The pictures

`node docs/pictures.mjs` makes every picture in `docs/images/` again, in about 15 seconds. It starts the app as the page tests do, over the stand-in for the program, with the invented bookmarks in the script, and never with real ones. Never edit a picture by hand. A new picture needs a call of `picture()` in the script and a place in a document. Look at the new pictures before you commit them.

### The site

`site/` shows `docs/` as a Docusaurus site at <https://bookmarks.yazilim.vip/>. `.github/workflows/checks.yml` builds it for each pull request, and `.github/workflows/site.yml` publishes it on GitHub Pages after each push to `main`. `docs/design/` is not on the site, because its mockup is an HTML file. So a document links to it with its address on GitHub.

The settings of GitHub Pages hold the domain, so the repository needs no `CNAME` file. An absolute address in `site/agents.mjs` starts with `baseUrl`.

The build also makes files for agents and search engines from the same documents: `llms.txt` with the list of the pages, `llms-full.txt`, and each page as `<page>.md`. `site/agents.mjs` makes them. Never write them by hand.

| Command, in `site/` | What it does |
|---------|--------------|
| `npm ci --ignore-scripts` | Installs the packages from the lockfile. They are only for the site, never for the app |
| `npm run build` | Builds the site. A broken link stops it and is named |
| `npm run serve` | Shows the build on this computer |

| Owner | Files in `site/` |
|-------|------------------|
| Shared with other projects | `shared/`, `package.json`, `package-lock.json`, `.gitignore`, `.docs-site.json`. They are kept the same in several projects, so never edit them here. Propose a change of them in an issue first |
| This project | `docusaurus.config.js` with the address, `pages.mjs` with the order of the pages and the summary for agents, `agents.mjs`, and `src/css/theme.css` with the values of `docs/design/design-rules.md` |

## Changes and pull requests

- New behaviour starts with an [OpenSpec](https://openspec.dev) change in `openspec/changes/<name>/`: `proposal.md`, `design.md` when a decision needs a reason, `tasks.md`, and the specs that change. `openspec/config.yaml` holds the rules for these files. A repair or a better text needs none.
- `openspec/specs/` holds what the product does today. Never edit it by hand: the archive step of OpenSpec brings the specs of a finished change into it, and moves the change to `openspec/changes/archive/`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). Name the issue in the last line, for example `Related to #12`.
- A pull request holds one topic. Say in it what changes, why, and which checks you ran.

The workflows are in `.github/workflows/`:

| File | When it runs | What it does |
|------|--------------|--------------|
| `checks.yml` | Each pull request, each release, and by hand | Runs all tests, the ones of the program on three systems, and builds the site. It can only read |
| `site.yml` | Each push to `main`, and by hand | Builds the site and publishes it |
| `release.yml` | Each push to `main` | When the version has no release: runs the checks, makes the release, and publishes the image |

The protection of `main` asks for the check "Tests of the app". It runs no test itself: it always runs, reads the results of the other jobs, and fails when one of them did not succeed. A new job with tests belongs into its `needs` and its step.

Pin each action to a full commit, with its version in a comment. Never use `pull_request_target`, because it gives the code of a stranger the rights of `main`. Never put an expression `${{ }}` with data from outside into a `run` line: pass it with `env`.

## Releases

A release also publishes the container image `ghcr.io/yazilim-vip/bookmark-manager` for amd64 and arm64, with the version as its tag and as `latest`. `Dockerfile` makes it. Before a release, put the newest digest of the base into the `Dockerfile`, as its comment says.

A release is a tag with one file, `bookmark-manager.zip`. It holds the folder `app` and nothing else. The file has the same name in each release, so the address `https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip` always gives the latest one.

| File | What it holds |
|------|---------------|
| `app/version.txt` | The version, without the `v` of the tag |
| `CHANGELOG.md` | The notes of each version, below the heading `## v<version>`. The release shows them |
| `app/INSTALL.md` | The steps for an agent that installs or updates the app. It is in each package |
| `docs/install.md` | The same for a person, and the other ways to run the app. `test/image.test.mjs` runs its commands for a container |
| `scripts/release.mjs` | Makes the package and the notes, and with `--publish` the release |

1. Raise the version in `app/version.txt` and add its notes to `CHANGELOG.md` in the pull request that changes the app. The check "Tests of the app" fails without a new version. The text for an agent and the start command of the container name the version too, and `test/guide.test.mjs` and `test/image.test.mjs` name each place that is old. Take a new minor version for a new function, and a new patch version for a repair.
2. Check that the pictures and the pages for a user show the app as it is now. Correct them in the same pull request.
3. To see the package and the notes before the release, run `node scripts/release.mjs <folder>` with a folder outside of the repository. It takes the files of the last commit, and needs no network.
4. The merge makes the release. So name the version in the pull request. The workflow "Release" does nothing when the version has a release already, and it fails when the version has no notes. When a job fails, run the failed job again.
5. Download the package from the address above. Check that it holds only the `app` folder, with the right version.

### The whole chain, before the merge

A release that changes the program, the tools, or the installation needs the whole chain with a fresh agent. No test in this repository replaces it. Use the package of the branch and invented bookmarks, and compare the files with a script, because the report of an agent is no proof.

1. Give a fresh agent only the text for the user, and let it install the app.
2. Open the app. In a new session of an unrelated project, whose rules forbid work outside of it, tell an agent to add a bookmark.
3. Change the folder in the app to one below `Documents`, and add another bookmark in one more new session.
4. Check that each bookmark is in the right file and on the screen, that the old file has the same checksum, and that no agent asked for a folder.
5. Run it with Node.js and with the container. When the installation changed, also run an update from the release before it, and an `app` folder that holds a `bookmarks.jsonl`.

Say in `docs/agent.md` and in the notes of the release what nobody tested, and remove an item only after its test.
