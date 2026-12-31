# Your data

Your bookmarks are in one folder on your computer, and nowhere else. The app sends them to nobody.

| File in your folder | What it holds |
|---|---|
| `bookmarks.jsonl` | Your bookmarks: plain text, one bookmark on each line. The fields are in [Architecture](architecture.md#the-bookmark-file) |
| `AGENTS.md` | The rules for an agent that changes the file |
| `bookmarks.backup-….jsonl` | A copy that an agent made before a large change. Delete it when you do not need it |

## Where the folder is

With the local program or the container, click **Choose another folder** at the bottom left. The app shows the full path. When you chose no other folder, everything is in the usual places of your system:

| What | macOS and Linux | Windows |
|---|---|---|
| Your bookmarks | `~/.local/share/bookmark-manager/bookmarks` | `%LOCALAPPDATA%\bookmark-manager\bookmarks` |
| The app | `~/.local/share/bookmark-manager/app` | `%LOCALAPPDATA%\bookmark-manager\app` |
| The settings: your folder and the port | `~/.config/bookmark-manager/config.json` | `%APPDATA%\bookmark-manager\config.json` |

When you set `XDG_DATA_HOME` or `XDG_CONFIG_HOME`, the installation uses them. Without the program, the browser knows only the name of the folder that you chose.

Some companies delete `%LOCALAPPDATA%` on their computers when you sign out. On such a computer, choose another folder.

## Choose another folder

![The dialog "Your bookmark folder" with the path of the folder and a field for another one](images/folder-dialog.png)

1. Click **Choose another folder** at the bottom left.
2. Paste the path into **Full path of another folder**. The folder must exist.
3. Click **Change folder**. When the folder has no bookmarks yet, the app says so first. **Use this folder** starts an empty list there.

The app moves and copies no file, so the old folder stays as it is. The tools of your agent use the new folder at once.

In a container, the folder comes from the start command. The app then shows a text that you can give to your agent. Without the program, the browser asks you to select the folder.

## Make a backup

The app makes no backup. Copy your bookmark folder to another place when you want one.

## Move to another place or computer

1. Copy your bookmark folder to the new place.
2. On another computer, [install the app](install.md) first.
3. [Choose the folder](#choose-another-folder) in its new place.

The app does not merge anything. It shows the bookmarks in the folder that you choose. Two computers do not sync.

## Remove the app

1. [Remove the tools](agent.md#remove-the-tools) and the entry for the start.
2. Delete the folder of the app and the folder of the settings.
3. Delete the button in the bookmarks bar when you made one.

Your bookmarks stay in their own folder until you delete that one too.
