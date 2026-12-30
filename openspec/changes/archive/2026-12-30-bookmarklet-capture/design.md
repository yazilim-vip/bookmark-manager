# Design

## Context

See `proposal.md` for the reason. A test in headless Chrome, on a plain page and on a page with a strict content security policy, showed what the code of a page can do:

| Action | Result |
|--------|--------|
| Open the app as a file, in a new tab or in the same one | Chrome refuses it |
| Open the app over `http` with data after the `#` | Works |
| Copy text | Works |

The test ran the code in the page. It did not click a real button in the bookmarks bar.

## Goals / Non-Goals

**Goals:**

- The way for an app that was opened as a file works on a managed computer, because the user opens the app like that there.

**Non-Goals:**

- One click for an app that was opened as a file. Chrome does not allow it.

## Decisions

### One button that fits the way the app runs

The app builds the code of the button from its own address. Over `http` or `https` the button opens the app, and else it copies. The user sees one button and no choice. When the address of the app changes, the user drags the button again.

A button that always copies was rejected, because it needs one more step where one click works. A small server for each user was rejected, because the app must not need one.

### Send the page after the `#`

The browser never sends the part after the `#` to a server. The app reads it at the start and removes it from the address, so a reload does not open the dialog again, and the history does not keep it.

### Treat the data as foreign text

Each web page can open the app with data after the `#`. So the data only fills the fields of the dialog. The app takes only a web address, shows text only as text, and saves nothing before the user confirms.

### Two lines of plain text for the copy

The button copies the title in the first line and the address in the second. The text is readable, and it is also useful in another program. A paste with only an address uses the same path, so a computer that blocks bookmarklets keeps a way with the keyboard.

The app reacts to a paste only outside of a text field. The address field of the dialog is the exception: it takes the two lines apart, because a field of one line would join them.

### Say on the page that the copy worked

Without a sign the user cannot know if the copy worked. The button shows a short note on the page for some seconds. It needs no style sheet and no picture, so the policy of a page does not stop it. A page without `https` has no modern access to the clipboard, so the button uses the old command of the browser there.

## Risks / Trade-offs

- [A managed browser can block bookmarklets] → The paste of an address stays.
- [The page can see that the button ran, because the code runs in the page] → The code holds the address of the app at most, and never a bookmark.
- [Each click opens a new tab of the app, and Chrome can ask for the folder again there] → The filled dialog waits until the folder is open.
- [Chrome shows no address or no title for some pages, such as its settings] → The button does not work there, and the user types the bookmark.
