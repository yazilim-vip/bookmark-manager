# FAQ

Short answers to common questions. When something does not work, look into [Troubleshooting](troubleshooting.md).

## Do I need an AI or an agent?

No. You can do everything in the app by hand. The app itself calls no AI.

## Must I install a skill or a plugin into my agent?

No. The app puts the rules into your bookmark folder, in the file `AGENTS.md`. [Work with your agent](agent.md#use-it-from-any-folder) also shows how the agent finds your bookmarks from another project.

## Does anyone else see my bookmarks?

The app sends them to nobody, and it has no telemetry. [Privacy](privacy.md) says how to check this. When you use an agent, it sends what it reads to the company that runs its AI. So choose one that may see your bookmarks.

## Can a company run it in its own network?

Yes, also without a connection to the internet. [Privacy and on-premises use](privacy.md#run-it-inside-a-company) shows the ways.

## Does it sync between my computers?

No. Each computer has its own folder. [Your data](your-data.md) says how to copy it.

## Does it work in Firefox or Safari, or on a phone?

No. The app saves to a folder on your computer, and that needs Chrome or Edge on a computer.

## Does the import change my bookmarks in Chrome?

No. The app reads only the file that you exported. Later changes in Chrome do not come into the app by themselves. Another import brings only the bookmarks with a new address. It changes, moves, and deletes nothing that is in the app already.

## Can I put the bookmarks back into Chrome?

The app has no export for a browser. Your bookmarks are plain text in `bookmarks.jsonl`, so another program can read them.

## Does an update change my bookmarks?

No. An update replaces only the folder `app`. Your bookmarks are in the folder that you chose.

## Can I get a deleted bookmark back?

Yes. It stays in the file and under **Deleted**, until you or your agent remove its line from the file. See [Restore a deleted bookmark](edit.md#restore-a-deleted-bookmark).

## Do I need a server or a container?

No. Open `index.html` with Chrome or Edge. That is enough. [Installation](install.md#other-ways-to-run-it) shows both for a person who wants them.
