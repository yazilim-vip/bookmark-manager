# Privacy and on-premises use

Your bookmarks stay on your own computer. The app has no telemetry, no account, and no server that gets your data. A company can run all of it inside its own network.

## What the app sends

Nothing. The app sends no bookmark, no usage data, and no error report. It also does not ask for updates.

| Question | Answer |
|----------|--------|
| Where are my bookmarks? | In the file `bookmarks.jsonl`, in the folder that you chose |
| Who can read them? | Each person and each program that can read this folder |
| What does the browser keep? | Which folder and which language you chose |
| What does a server see, when I use one? | That the browser loads the files of the app. It gets no bookmark |

The page also forbids itself to contact a server. The first lines of `app/index.html` hold a rule for the browser, a content security policy. With `connect-src 'none'`, the browser blocks each request that a script of the page tries to send.

## Check it yourself

1. Open the app, and open the developer tools of the browser with `F12`.
2. Select the tab for the network, and load the page again.
3. Use the app: search, add a bookmark, and change it. The list shows only the files of the app itself.

You can also disconnect the computer from the network. The app from the download works without it. The code is open, so you can [read all of it](https://github.com/yazilim-vip/bookmark-manager/tree/main/app).

## What is outside of the app

- A coding agent sends what it reads to the company that runs its AI. The app calls no agent. When you use one, choose one that may see your bookmarks.
- A bookmark that you open is a normal visit to that site.
- A folder that a cloud service copies, for example OneDrive or iCloud Drive, is also at that service. Choose another folder when you do not want this.
- The file is not encrypted. The protection of your computer and its disk is also the protection of the file.
- This documentation site uses no analytics. GitHub serves it, and sees its visits as each web server does.

## Run it inside a company

The app needs no connection to the internet and no licence server. Choose one way:

- Give each person the folder `app` from the [package](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip). A double click on `index.html` opens it.
- Put the folder `app` on a web server of the company. Use HTTPS, because the browser gives a page access to a folder only over HTTPS, from `localhost`, or from an opened file.
- Copy the image `ghcr.io/yazilim-vip/bookmark-manager` into the registry of the company, and run it from there. It listens on port 8080 without HTTPS, so put it behind a server with HTTPS when other computers use it.

With each way, the bookmarks of a person stay in the folder of that person. The server holds only the app.

An administrator can forbid a page to write into folders. [Architecture](architecture.md) names the browser policies that the app depends on.
