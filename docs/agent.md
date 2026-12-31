# Work with your agent

Your coding agent can add, sort, tag, move, and delete your bookmarks. It needs no plugin and no skill, because the app puts the rules for it into your bookmark folder. The app itself calls no agent.

An agent sends what it reads to the company that runs its AI. Use an agent that may see your bookmarks. For the bookmarks of your job, take one that your employer allows.

## Give it a task

1. Start your coding agent in your bookmark folder. In most agents, you open the folder as a project, or go to the folder in a terminal and start the agent there.
2. Many agents read the file `AGENTS.md` in the folder by themselves. When yours does not, tell it: "Read AGENTS.md in this folder first, and follow it."
3. Say what you want. Copy one of these requests, and change the words:

```text
Move all bookmarks about Kubernetes into the folder Work / Platform.
```

```text
Add https://example.com/guide to the folder Learning, with a good title and two tags.
```

```text
Find bookmarks that are in the wrong folder. Show me a plan first, and wait for my answer.
```

```text
Give each bookmark without tags one to three tags. Use the tags that I have already.
```

## Use it from any folder

An agent that works in another project does not know where your bookmarks are. Put these lines into the personal instructions of your agent, the file or the setting that it reads in each session. Write the path of your own folder:

```text
My bookmarks are in the folder <path of my bookmark folder>.
Before you read or change them, read the file AGENTS.md in that folder, and follow it.
```

Then you can say "Save this page to my bookmarks" in the middle of other work. The agent can ask for your permission first, because the folder is outside of the project.

## How the agent knows what to do

The app writes the file `AGENTS.md` when you choose the folder for the first time. It says how the bookmarks are stored, what the agent may change, and how it checks its work. You can [read the rules](https://github.com/yazilim-vip/bookmark-manager/blob/main/app/rules.js) before you start. The app cannot force an agent to follow them, so look at the result of a large change.

## See the change in the app

Leave the app open while the agent works. A change shows after a few seconds, without a reload. When a changed bookmark is open in the [form](edit.md#edit-a-bookmark), the text **Updated, because it changed in the file.** stands below the field.

![The folder Work / Platform after an agent moved three bookmarks into it, with a note in the form that the folder changed](images/change-by-agent.png)

## When you both change the same field

When you and the agent change the same field, the app does not choose for you. Click **Use the one in the file** or **Keep mine**.

![The form with two values for one title, and the buttons "Use the one in the file" and "Keep mine"](images/choice-after-agent.png)

## Take back a change by the agent

**Undo** in the app takes back only your own changes. To take back a change by the agent, ask the agent. The rules tell it to copy the file before it changes more than 10 bookmarks. You can [restore](edit.md#restore-a-deleted-bookmark) a bookmark that the agent deleted.
