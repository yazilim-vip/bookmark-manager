# Privacy and on-premises use

The app sends your bookmarks to nobody. It has no telemetry and no account, and it works without the internet. When you use a coding agent, that agent sends what it reads to the company that runs its AI.

## What the app sends

Nothing leaves your computer. The app sends no usage data and no error report, and it does not ask for updates. The page sends your bookmarks only to the local program on the same computer, which writes the file.

| Question | Answer |
|----------|--------|
| Where are my bookmarks? | In the file `bookmarks.jsonl`, in [your bookmark folder](your-data.md#where-the-folder-is) |
| Who can read them? | Each person and each program that can read this folder, and [who can open the app](#other-programs-and-other-accounts) |
| What does the browser keep? | Which language you chose, and without the program, which folder |
| What does the local program keep? | Your folder and the port, in its settings file |
| What does another web server see, when I use one? | That the browser loads the files of the app. It gets no bookmark |

The page also holds a rule for the browser, a content security policy, in the first lines of `app/index.html`. With `connect-src 'none'`, a script of the page cannot send data in the background, not even to the server that delivered the app. The local program serves the page with `connect-src 'self'` in its place, so the page can reach this program and nothing else. The rule also blocks forms, and pictures and scripts from other sites. Another site opens only when you open a bookmark.

## What your agent sends

- The app calls no agent. You choose the agent, and what it may do.
- With the tools, your agent can search your bookmarks in each project. The titles, addresses, folders, tags, and notes that it finds go to the company that runs its AI, together with the rest of that session. Without the tools, the same happens with what it reads in the file.
- So choose an agent that may see your bookmarks. When one project must stay apart from them, [remove the tools](agent.md#remove-the-tools), or turn them off for that project when your agent can do this.
- An address or a note can hold a secret, for example a link that signs you in. Do not keep such links here.

## Other programs and other accounts

The local program answers only to your computer. Another computer gets no connection. A web page of another site gets no bookmark, cannot change one, and cannot show the app in a frame.

It has no password. So each program, and each person who is signed in to the same computer at the same time as you, can open the address of the app. Such a person can read, change, and delete your bookmarks, choose another folder, and write a text that your agent reads later.

This is fine on a computer that only you use. When other people use it at the same time, take the [double click](install.md#with-a-double-click). It runs no program, and then the rights of your folder decide who can read it.

## Check it yourself

1. Open the app, and open the developer tools of the browser with `F12`.
2. Select the tab for the network, and load the page again.
3. Use the app: search, add a bookmark, and change it. The list shows only the address of the app itself, on your own computer.

You can also disconnect the computer from the network. The app works without it. The code is open, so you can [read all of it](https://github.com/yazilim-vip/bookmark-manager/tree/main/app).

## What is outside of the app

- A bookmark that you open is a normal visit to that site.
- A folder that a cloud service copies, for example OneDrive or iCloud Drive, is also at that service. Choose another folder when you do not want this. When two computers write to such a folder at the same time, the service can make a second file.
- The file is not encrypted. The protection of your computer and its disk is also the protection of the file.
- This documentation site uses no analytics. GitHub serves it, and sees its visits as each web server does.

## Run it inside a company

The app needs no connection to the internet and no licence server.

| Way | What a person gets |
|---|---|
| Give each person the folder `app` from the [package](https://github.com/yazilim-vip/bookmark-manager/releases/latest/download/bookmark-manager.zip) | The local program with the tools, or the double click |
| Copy the image `ghcr.io/yazilim-vip/bookmark-manager` into the registry of the company | The container on the computer of each person, with the tools |
| Put the folder `app` as static files on a web server of the company | The app without the tools. The browser opens the folder of the person |

- Use HTTPS on a web server, because the browser gives a page access to a folder only over HTTPS, from `localhost`, or from an opened file. The server can deliver the folder `app/server` too, and nothing on it runs there.
- The image is no server for other computers. It answers only to `localhost`. Do not put it behind another server.

With each way, the bookmarks of a person stay in the folder of that person.

### For a review

- The licence is [MIT](https://github.com/yazilim-vip/bookmark-manager/blob/main/LICENSE).
- The app and its program have no dependency and no build. The app is plain HTML, CSS, and JavaScript, and the program needs only Node.js. The image adds the app to the official image of Node.js.
- [Architecture](architecture.md#the-protection-of-the-program) says how the program keeps other sites away, and what it does not stop.
- [SECURITY.md](https://github.com/yazilim-vip/bookmark-manager/blob/main/SECURITY.md) says how to report a security problem. Only the latest release gets a repair.
- An administrator can forbid a page to write into folders. The browser policies that the app without its program depends on are in [Architecture](architecture.md#what-a-managed-chrome-can-block).
- Nobody has tested the installation by an agent on a computer that a company manages.
