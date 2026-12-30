# Your data

Your bookmarks are in the folder that you chose, and nowhere else. The app has no server, and it sends them to nobody.

| File in your folder | What it holds |
|---|---|
| `bookmarks.jsonl` | Your bookmarks: plain text, one bookmark on each line. The fields are in [Architecture](architecture.md#the-bookmark-file) |
| `AGENTS.md` | The rules for an agent that changes the file |
| `bookmarks.backup-….jsonl` | A copy that an agent made before a large change. Delete it when you do not need it |

The browser remembers only which folder and which language you chose.

## Make a backup

The app makes no backup. Copy your bookmark folder to another place when you want one.

## Move to another place or computer

1. Copy your bookmark folder to the new place.
2. On another computer, [install the app](install.md) first.
3. Open the app, and click **Choose folder**. When it knows a folder already, the button is **Choose another folder**.
4. Select the folder in its new place.

The app does not move or merge anything. It shows the bookmarks in the folder that you select. Two computers do not sync.

## Remove the app

Delete the folder `app`, and the button in the bookmarks bar when you made one. Your bookmarks stay in their own folder until you delete that one too.
