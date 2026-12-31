# Quick start

From nothing to your own bookmarks in the app, with an agent that can use them. It takes five steps. You need a computer with macOS, Windows, or Linux, and a coding agent, an AI assistant that can work with the files on your computer.

## 1. Give this to your agent

```text
Install or update Bookmark Manager for me. Read this file completely first, and follow its steps:
https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/v0.5.0/app/INSTALL.md
```

[Without an agent, or in another way](install.md)

The agent shows you what it adds to its settings and to the start of your computer. At the end, it gives you the address of the app.

## 2. Open the app

1. Open the address from your agent in your browser. Without a change, it is <http://localhost:8080>.
2. Keep a bookmark to it in your browser, so that you find it again.

The page has the name "Bookmarks". It now says **No bookmarks yet**. The app made a folder for your bookmarks already. To take another one, click **Choose another folder**, paste its full path, and click **Change folder**.

When you had an older version, your bookmarks are still in your old folder. Click **Choose another folder**, and paste the full path of that one.

![The dialog "Your bookmark folder" with the path of the folder and a field for another one](images/folder-dialog.png)

## 3. Import your bookmarks

1. Open `chrome://bookmarks` in a new tab. Open the three-dot menu at the top right of that page, not the one of the browser, and choose **Export bookmarks**. Save the file. In Edge, open `edge://favorites`, and export your favorites from its menu.
2. In the app, click **Import** at the bottom left, and then **Choose file**.
3. Select the saved file, and click **Done**.

[Import bookmarks](import.md) shows this with pictures. To start without an import, click **Add bookmark**.

## 4. Find one

Press `/`, type a word, and press `Enter`. The first result opens in a new tab.

## 5. Tell your agent to add one

An agent sends what it reads to the company that runs its AI, so use one that may see your bookmarks.

1. Leave the app open, and start a new session of your agent, in any project. Most agents load new tools only then.
2. Say:

```text
Add https://example.com/guide to my bookmarks, with a good title.
```

3. When the agent asks if it may use the tool, agree to it. The bookmark appears in the app after a few seconds.

## Next steps

- [Work with your agent](agent.md): let it sort your bookmarks, and take back a change
- [Save the open page](save-a-page.md) with one button in the bookmarks bar
- [Add and edit bookmarks](edit.md), and [make folders](folders.md)
