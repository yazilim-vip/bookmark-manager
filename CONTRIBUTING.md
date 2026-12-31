# Contributing

Thank you for your help. This page says how to report a problem and how to propose a change.

Never put real bookmarks into an issue, a pull request, or a test. An address or a title can hold a secret. Use invented ones, for example with the domain `example.com`.

## Report a problem

Open an [issue](https://github.com/yazilim-vip/bookmark-manager/issues). Say what you did, what you saw, and what you expected. Name your browser, your operating system, and the version in `app/version.txt`.

For a security problem, follow [SECURITY.md](SECURITY.md) and open no issue.

## Run the app

Clone the repository, and open `app/index.html` with Chrome or Edge. There is no build and nothing to install. Choose a new, empty folder for your test bookmarks.

To run it with its local program, give it settings and a folder of its own, so that it never touches the ones of your installed app. Write a new folder in place of `/tmp/bookmark-test`:

```bash
node app/server/main.mjs setup --config /tmp/bookmark-test/config.json --folder /tmp/bookmark-test/bookmarks --port 8090
node app/server/main.mjs serve --config /tmp/bookmark-test/config.json
```

## Run the checks

You need Node.js 22 or later, Git, and Google Chrome. Run both from the root of the repository. They take about three minutes:

```bash
node --test --test-concurrency=1 test/*.test.mjs
node --test test/program/*.test.mjs
```

With Docker, the first one also tests the container image. Without Docker, it skips that part.

The tests find Chrome in its usual place on macOS. On another system, the variable `CHROME` names the program:

```bash
CHROME=/usr/bin/google-chrome node --test --test-concurrency=1 test/*.test.mjs
```

After a change in `docs/` or `site/`, build the site too:

```bash
cd site
npm ci --ignore-scripts
npm run build
```

[AGENTS.md](AGENTS.md) says what each test file checks, and how the code is divided. It is for a person too.

## Open a pull request

- For a larger change, open an issue first, so that nobody works in vain.
- Keep one topic in one pull request. Say what changes and why.
- Add or change a test for a change of what the app does.
- Correct the documents that your change makes wrong. When a picture in them changes, make the pictures again with `node docs/pictures.mjs`, and never edit one by hand.
- A text of the app is in English and in Turkish, both in `app/texts.js`. Most page tests find a button by its Turkish text, so correct them too.
- A merge is a release. For a change in `app/` or the `Dockerfile`, raise the version in `app/version.txt` and add its notes to `CHANGELOG.md`. A check asks for the new version.
- Write the code comments, the documents, and the messages in English. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) for the commit messages.
- All checks must pass. They run for each pull request.

New behaviour starts with an [OpenSpec](https://openspec.dev) change: a folder in `openspec/changes/` with a proposal, a spec, and tasks. Look at `openspec/changes/archive/` for examples. A repair and a better text need none.

`GitLab #N` in `openspec/changes/archive/` is an issue of the former private project.

Your contribution gets the [MIT license](LICENSE) of the project.
