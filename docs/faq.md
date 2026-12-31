# FAQ

Short answers to common questions. When something does not work, look into [Troubleshooting](troubleshooting.md).

## Do I need an AI or an agent?

No. You can do everything in the app by hand. The app itself calls no AI.

## What does the installation add to my agent?

One entry in its personal settings, with the name `bookmarks`. It starts the tools for your bookmarks over the open Model Context Protocol (MCP). It is no skill and no plugin, and it needs no key. [Remove the tools](agent.md#remove-the-tools) says how to take it away.

## Why does a program run on my computer?

A browser hides the path of your folder, so an agent could not find your bookmarks. The program knows the folder, for the app and for the agent. It needs no internet, and it answers only to your computer. [Privacy](privacy.md#other-programs-and-other-accounts) says what this means when other people use the computer too.

## Do I need Node.js or a container?

For the tools of your agent, one of them: Node.js 22 or later, or Docker. Without both, open `index.html` with a double click in Chrome or Edge. Your agent then needs the path of your folder. [Installation](install.md#the-ways-to-run-it) compares the ways.

## Does anyone else see my bookmarks?

The app sends them to nobody, and it has no telemetry. [Privacy](privacy.md) says how to check this. When you use an agent, it sends what it reads to the company that runs its AI. So choose one that may see your bookmarks.

## Can a company run it in its own network?

Yes, also without a connection to the internet. [Privacy and on-premises use](privacy.md#run-it-inside-a-company) shows the ways.

## Does it sync between my computers?

No. Each computer has its own folder. [Your data](your-data.md#move-to-another-place-or-computer) says how to copy it.

## Does it work in Firefox or Safari, or on a phone?

With the local program or the container, the app opens in another browser too. The tests run in Chrome only, so tell us when something is wrong. With a double click, it needs Chrome or Edge, because only they open a folder. It does not run on a phone.

## Does the import change my bookmarks in Chrome?

No. The app reads only the file that you exported. Later changes in Chrome do not come into the app by themselves. Another import brings only the bookmarks with a new address. It changes, moves, and deletes nothing that is in the app already.

## Can I put the bookmarks back into Chrome?

The app has no export for a browser. Your bookmarks are plain text in `bookmarks.jsonl`, so another program can read them.

## Does an update change my bookmarks?

No. An update replaces only the folder `app`. Your bookmarks are in a folder of their own. After an update from a version before 0.5.0, you [choose this folder once more](troubleshooting.md#my-bookmarks-are-gone-after-an-update).

## Can I get a deleted bookmark back?

Yes. It stays in the file and under **Deleted**, until you or your agent remove its line from the file. See [Restore a deleted bookmark](edit.md#restore-a-deleted-bookmark).
