# Design

## Context

See `proposal.md` for the reason. `docs/design/design-rules.md` and `docs/design/mockup.html` hold the approved look and behaviour. `Format.change()` and `Format.add()` change the text of the file and find a conflict in one field. `App.save()` reads the file again before each save. No button uses `Format.change()` yet.

## Goals / Non-Goals

**Goals:**

- One action of the user is one save, also when it changes many lines. The file never holds half of a renamed folder.

**Non-Goals:**

- An undo after a reload. The user then uses the list of deleted bookmarks, or edits again.

## Decisions

### Keep the changes apart from the page

A new file, `app/edit.js`, turns each action into a change of the text, and gives the way back with it. It knows no page element, so its tests run in Node.js. The page parts of this change go to files of their own when `app/app.js` would become hard to read.

### Undo by the opposite change, not by an old copy

The app keeps what each action changed: the records before and after. The undo is a new save that puts back only these fields, and only where the file still holds the value of the action. The mockup puts back a copy of all data. In the real app, that would remove what an agent did in between.

The last 50 actions of the open page stay in memory. An import is one of them, so the undo never jumps over it.

### One save after the other

A user can leave a field and change the next one before the first save ends. The app runs the saves in a queue, and each one starts from the record that the save before it left. Otherwise the app would report a conflict with itself.

### Rename a folder in every record that names it

A folder is only a list of names in the records. The rename and the move read the file again and change the first names of the path in each record in the folder, also in a deleted one, so that a restored bookmark comes back to the renamed folder. A bookmark that an agent added meanwhile moves too.

A folder with the name of another one in the same place is refused, and the comparison ignores case and accents like the search. To merge two folders was rejected, because the undo could not tell them apart.

### Keep a folder that becomes empty

A folder without a record of its own exists only while something is in it. When a move, a delete, or a rename takes the last thing out, the same save adds a folder record. To delete an empty folder marks its record as deleted, and keeps the folder above it.

### Refuse an address that exists

To add a bookmark, or to change an address, is refused when another bookmark that is not deleted has the same address, compared as in `chrome-import`. The message names that bookmark and its folder. Double addresses that are in the file already stay, and their other fields can change.

### Never lose typed text without a sign

A field whose save fails keeps the text of the user and says why. A page with text that is not saved asks before it closes.

## Risks / Trade-offs

- [The user edits while an agent writes in the same milliseconds] → The known limit of `bookmark-store` holds.
- [A list of tags is one text field with commas, and an agent can write a tag that holds a comma] → The app changes the tags only when the user changed that field.
- [Deleted bookmarks make the file longer over time] → A line has about 250 characters, so 1000 of them are about 250 KB. An agent can remove them on request.
