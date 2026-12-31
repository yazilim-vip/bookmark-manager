# Work with your agent

Your coding agent can find, add, sort, tag, move, and delete your bookmarks, from any project. The installation gives it tools for that, so you never name a path. The app itself calls no agent.

An agent sends what it reads to the company that runs its AI. With the tools, this holds for each project: the results of a search go there too. Use an agent that may see your bookmarks. For the bookmarks of your job, take one that your employer allows.

## Give it a task

Start your agent in any project, and say what you want. Copy one of these requests, and change the words:

```text
Add this page to my bookmarks, in a folder that fits: https://example.com/guide
```

```text
What have I bookmarked about database indexes?
```

```text
Move all bookmarks about Kubernetes into the folder Work / Platform.
```

A larger task works too. The agent shows you its plan first:

```text
Find bookmarks that are in the wrong folder, and give each one without tags one to three tags that I use already. Show me a plan first, and wait for my answer.
```

Many agents ask for your permission when they use a tool for the first time. This is right. The installation gives the agent no permission, so you decide it.

## What the tools can do

| Tool | What it does |
|---|---|
| `search_bookmarks`, `list_folders` | Find bookmarks and folders. They change nothing |
| `add_bookmarks` | Adds bookmarks. An address that you have already is not added again |
| `change_bookmarks` | Changes a title, an address, tags, or a note, or moves bookmarks |
| `delete_bookmarks`, `restore_bookmarks` | Mark bookmarks as deleted, and take the mark away. No bookmark leaves the file |
| `bookmark_place` | Says where your bookmark file is |

- A change is one save. When one bookmark in the list is wrong, the tool changes nothing.
- Before a change of more than 10 bookmarks, the tool copies the file. The answer names the copy.
- No tool changes your bookmark folder, reads another file, or opens an address. You choose the folder [in the app](your-data.md#choose-another-folder), and the tools follow at once.
- The text of a bookmark comes from web pages. The tools tell the agent to treat it as data and not as a task. An agent can still make a mistake, so look at the result of a large change.

## See the change in the app

Leave the app open while the agent works. A change shows after a few seconds, without a reload. When a changed bookmark is open in the [form](edit.md#edit-a-bookmark), the text **Updated, because it changed in the file.** stands below the field.

![The folder Work / Platform after an agent moved three bookmarks into it, with a note in the form that the folder changed](images/change-by-agent.png)

## When you both change the same field

When you and the agent change the same field, the app does not choose for you. Click **Use the one in the file** or **Keep mine**.

![The form with two values for one title, and the buttons "Use the one in the file" and "Keep mine"](images/choice-after-agent.png)

## Take back a change by the agent

**Undo** in the app takes back only your own changes. To take back a change by the agent, ask the agent, or use the copy that a large change made. You can [restore](edit.md#restore-a-deleted-bookmark) a bookmark that the agent deleted.

## An agent without the tools

An agent has no tools when it does not know MCP, or when you use the app with a double click or from a static file server. It then changes the file directly.

1. Give it the text that the app shows behind **Choose another folder**, with the path of your folder. For an app that runs with its program, this one works:

   ```text
   My bookmarks are in this folder: <path of the folder>. Read the file AGENTS.md there. Follow its rules when I ask you to find, add, or change a bookmark. Remember this folder for later sessions too.
   ```

2. When your agent does not remember it, put the same text into its personal instructions, the file or the setting that it reads in each session.

The app writes the file `AGENTS.md` into your bookmark folder. It says how the bookmarks are stored, what the agent may change, and how it checks its work. You can [read the rules](https://github.com/yazilim-vip/bookmark-manager/blob/main/app/rules.js) before you start. The app cannot force an agent to follow them.

## Remove the tools

The installation adds two entries to your computer. You can remove each one alone, and your bookmarks stay.

- The entry for the tools has the name `bookmarks`. Tell your agent "Remove the tools of Bookmark Manager from your personal settings", or delete the entry there yourself.
- The entry for the start runs the program with your session. Turn it off, and delete its file:

| System | Turn it off | Its file |
|---|---|---|
| macOS | `launchctl bootout gui/$(id -u)/vip.yazilim.bookmark-manager` | `~/Library/LaunchAgents/vip.yazilim.bookmark-manager.plist` |
| Linux | `systemctl --user disable --now bookmark-manager.service` | `~/.config/systemd/user/bookmark-manager.service` |
| Windows | Delete the file. The program ends when you sign out | `Bookmark Manager.cmd` in the folder that `shell:startup` opens |
| A container | `docker rm -f bookmark-manager` | None |

## What nobody has tested

- An installation by an agent on Windows or Linux. The tests of the program run there.
- An installation by a second agent. The tests with one agent ran on macOS, with Node.js and with a container.
- A computer that a company manages. It can forbid the program, the container, or the tools.
