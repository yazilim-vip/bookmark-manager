# Design rules

These rules hold for every screen of the app. [mockup.html](mockup.html) shows them: open the file in a browser. The dark bar at the top of the mockup selects a screen, and it is not a part of the app. The mockup holds invented bookmarks, and it reads and writes no file.

The app uses plain HTML and CSS, with no component library. It loads no font, icon, or script from another site.

## Behaviour

- **Open:** a click on the tile or the title of a bookmark opens the site in a new tab. Each one is a real link, so a middle click also works.
- **Edit:** the pencil in the row opens the form beside the list. The pencil is always visible. Copy and delete are in the form.
- **Save:** a field saves when the user leaves it. A wrong address is not saved, and the reason stands under the field.
- **Move:** the user chooses a folder from a list. The view stays in the current folder, and the form shows the next bookmark.
- **Undo:** each change offers an undo. A deleted bookmark stays in the list of deleted bookmarks.
- **Search:** it covers every folder. Enter opens the first result.
- **Folders:** they nest. A folder also shows the bookmarks of the folders in it. An empty folder stays, and only an empty folder can be deleted.
- **Change by an agent:** a field that the user did not touch takes the new value. For a field with text that is not saved, the user chooses one of the two values. A deleted bookmark offers a return.
- **No permission to write:** the list and the search work, and every action that writes is hidden.

## Colour

| Role | Variable | Light | Dark |
|------|----------|-------|------|
| Page | `--ground` | `#ececf0` | `#0d0e11` |
| Panel | `--panel` | `#ffffff` | `#191b20` |
| Text | `--ink` | `#17181c` | `#f1f1f4` |
| Second text | `--soft` | `#5a5c66` | `#a8abb6` |
| Border of a control | `--line` | `#878994` | `#6f727d` |
| Divider | `--hair` | `#e6e6eb` | `#2a2d34` |
| Row under the pointer | `--hover` | `#f4f4f7` | `#22252b` |
| Selected row | `--pick` | `#ebebf0` | `#2a2d35` |
| Main action and focus | `--accent` | `#2447d8` | `#a3b5ff` |
| Text on the main action | `--on` | `#ffffff` | `#10142b` |

- Each top-level folder has one colour, and the folders in it share that colour: `#7cc4ff`, `#c3a6ff`, `#ffc53d`, `#7fd8a4`, `#ff9d88`, `#e9a8da`, `#b3d66f`, `#78d6d3`, `#d5b48c`.
- A folder colour is never the only sign. The name of the folder stands beside it.
- The letter on a folder colour is `#17181c` in both themes.
- Text has a contrast of at least 4.5:1. The border or the fill of a control has at least 3:1.

## Type and size

- The font is the system font of the computer. Body text is 15 pixels, a field is 16, and second text is 14. The smallest text is 13.
- A row of the list is 42 pixels high, with the title and then the address on one line. On a narrow screen, it has two lines and 52 pixels.
- A main button is 44 pixels high. An icon button is 36 pixels, and 44 on a narrow screen.
- A panel has corners of 16 pixels, a dialog 18, a button 11, and a field 10.

## Layout

| Width of the app | Layout |
|------------------|--------|
| More than 1020 pixels | Folders, list, and the form beside each other |
| 641 to 1020 pixels | Folders and list. The form lies over the list |
| 640 pixels or less | One column. The folders open from a button, and the form covers the screen |

Nothing scrolls sideways at a width of 360 pixels.

## Keyboard

- `/` goes to the search. The arrow keys move through the list, and the list is one stop of the Tab key.
- Enter opens the bookmark. F2 or the right arrow opens the form. Escape closes it, and the focus returns to the row.
- Ctrl+Z or Cmd+Z takes the last change back.
- When the form lies over the list, the focus stays in the form.
- The focus always has a visible outline of 2 pixels.
