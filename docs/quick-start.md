# Quick start

From nothing to your own bookmarks in the app, in six steps. The last one is optional. You need Chrome or Edge on your computer.

## 1. Get the app

With your coding agent, an AI assistant that can work with the files on your computer: copy this text and give it to the agent.

```text
Install or update Bookmark Manager for me. Read this file completely first, and follow its steps:
https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/main/app/INSTALL.md
```

By hand:

1. Download [bookmark-manager.zip](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip), the package of the latest release.
2. Unpack it. Inside is the folder `app`.
3. Put the folder `app` where it can stay, for example in your home folder.

More about this, and the update, is in [Installation](install.md).

## 2. Open it

1. Open the file `index.html` in the folder `app` with Chrome or Edge. A double click is enough when one of them is your default browser. Otherwise, open Chrome or Edge first, and drag the file into its window.
2. Keep a bookmark to the app in your browser, so that you find it again.

The page and its tab have the name "Bookmarks". The app is a page on your own computer, so it has no web address.

## 3. Choose a folder

![The start screen with the button "Choose folder"](images/start-screen.png)

1. Click **Choose folder**.
2. Make a new folder for your bookmarks, for example `My bookmarks` in your documents, and select it. Do not take the folder `app`, because an update replaces it.
3. Your browser asks if the page may change files in this folder. Agree to it.

The app now says **No bookmarks yet**. It made two files in the folder: `bookmarks.jsonl` for your bookmarks, and `AGENTS.md` with the rules for an agent.

## 4. Import your bookmarks

1. Open `chrome://bookmarks` in a new tab. Open the three-dot menu at the top right of that page, not the one of the browser, and choose **Export bookmarks**. Save the file. In Edge, open `edge://favorites`, and export your favorites from its menu.
2. In the app, click **Import** at the bottom left, and then **Choose file**.
3. Select the saved file, and click **Done**.

[Import bookmarks](import.md) shows this with pictures. To start without an import, click **Add bookmark**.

## 5. Find one

Press `/`, type a word, and press `Enter`. The first result opens in a new tab.

## 6. Let your agent sort them

This step is optional. An agent sends what it reads to the company that runs its AI, so use one that may see your bookmarks.

1. Leave the app open, and start your coding agent in your bookmark folder.
2. Give it this text:

```text
Read AGENTS.md in this folder first, and follow it. Find bookmarks that are in the wrong folder. Show me a plan first, and wait for my answer.
```

3. Agree to the plan, or change it. The app shows the result after a few seconds.

## Next steps

- [Save the open page](save-a-page.md) with one button in the bookmarks bar
- [Add and edit bookmarks](edit.md), and [make folders](folders.md)
- [Work with your agent](agent.md): more requests, and how to use it from another project
