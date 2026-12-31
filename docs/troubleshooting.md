# Troubleshooting

Find the message or the problem that you see. Your agent can help with most of them: give it the text of this page.

## The app can't reach its program

The page says **The app can't reach its program. Nothing is saved.** or your browser finds nothing at the address. The local program does not run.

- Ask your agent: "Start Bookmark Manager again."
- With a container, run `docker start bookmark-manager`.
- By hand, open a terminal in the folder that holds `app`, and run `node app/server/main.mjs setup`. It keeps your settings, and prints the command that starts the program in `serve`.

An open page goes on by itself when the program runs again, and it keeps the text that you typed.

## My agent does not have the tools

1. Start a new session of your agent. Most agents load new tools only then.
2. Look into the personal settings of your agent, and not into the ones of a project. There must be an entry `bookmarks` for MCP. The [installation page](install.md) shows it.
3. Test the entry. The command prints `"ok": true` for the tools, or what is wrong:

   ```bash
   node app/server/main.mjs check --config <path of config.json>
   ```

   With a container, it is `docker exec -i bookmark-manager node /srv/app/server/main.mjs check`. The container must run.

A company can turn such tools off. Your agent then works with [the file itself](agent.md#an-agent-without-the-tools).

## My agent asks for a permission

This is right. The installation gives your agent no permission, so the agent asks you at the first use of a tool. Read which tool it is: a search only reads, and the other ones change your bookmarks. Many agents can remember your answer.

## Another program has the port

- For a new installation, this is no problem: the setup takes the next free port, and prints the address.
- An installed app that finds its port taken does not start. Stop the other program, or write another `port` into the settings file `config.json`, and start the program again. With a container, start it with [another port](install.md#by-hand-with-a-container).

A new port is a new address. So make a new bookmark to the app, and [drag the button](save-a-page.md) for the bookmarks bar again.

## My bookmarks are gone after an update

They are still in your old folder. An update from a version before 0.5.0 starts with a new, empty folder, because only your browser knew the old one. It knew the name and not the path.

1. Find the folder with your file `bookmarks.jsonl`. When the app says which folder you used in the earlier version, look for this name.
2. Click **Choose another folder**, and paste the full path of the folder.
3. Click **Change folder**.

When you added bookmarks to the new folder already, ask your agent to copy them. The app merges nothing.

## Folder not found

You moved or deleted the folder, or its disk is not connected. The app shows **Folder not found**, and it creates nothing. Click **Choose another folder**, and paste the new path, or connect the disk and click **Try again**.

## The program can't use a folder

On a Mac, the system can keep a program that starts by itself out of folders such as Documents, Desktop, or iCloud Drive. The app then cannot read or write the file. Take a folder outside of them, or allow the access in the privacy settings of the system.

## The button in the bookmarks bar does nothing

This is the button from [Save the open page](save-a-page.md).

- Click it on a normal web page. It does not work in the app itself, and not on pages of the browser, such as an empty new tab.
- When the browser did not open a new tab, allow pop-ups for that site.
- When you moved the app, or open it in another way or at another address than before, delete the button from the bar and [drag a new one](save-a-page.md#put-the-button-into-the-bookmarks-bar).
- Your company can block such buttons. Then copy the address, and paste it into the app.

## A line could not be read

The app shows **1 line could not be read.** when a line of the file is damaged. Your other bookmarks still work, and the app does not change the line.

1. Click **Show line**. The app shows the line and its number.
2. Ask your agent to repair this line, or repair it in a text editor. The notice then goes away by itself.

## Without the program: the browser asks for the folder again

This is for an app that you open with a double click or from a static file server. After a restart, it can show **Allow access to your folder again**.

1. Click **Allow** in the app.
2. The browser asks too. Choose **Allow on every visit** when it offers that, and the question does not come back.

## Without the program: the company blocks the folder

When you see **Couldn't open the folder**, click **Try again** and agree to the question of the browser. When no question comes, the company that manages your browser can have turned this off. When you see **You can only read.**, the app shows your bookmarks, but it cannot change them.

In both cases, the app with [its program](install.md) does not need this permission. Your agent can also still change the file `bookmarks.jsonl` in your folder.
