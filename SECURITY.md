# Security

Do not report a security problem in a public issue. Use the [private report form](https://github.com/yazilim-vip/bookmark-manager/security/advisories/new). Only the people who maintain the project can read the report.

Say what a person can do with the problem, and give the steps to see it. Name the version in `app/version.txt` and your browser. Use invented bookmarks, never real ones.

Only the latest release gets a repair.

## What is known already

The local program has no password. Each program and each account on the same computer can open the app, read and change the bookmarks, and write a text that an agent reads. This is a limit of the design, and [Privacy](docs/privacy.md#other-programs-and-other-accounts) tells the user. Do not report it.

Report it when a web page of another site or another computer can read or change a bookmark, when the program opens or changes a file outside of the bookmark folder and its own settings, or when a tool for the agent does more than [its description](docs/agent.md#what-the-tools-can-do).
