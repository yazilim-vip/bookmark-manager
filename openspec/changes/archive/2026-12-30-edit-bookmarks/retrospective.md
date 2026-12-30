# Retrospective

## As planned

- Adding, editing, deleting, restoring, the changes of the folders, and the undo work as the spec says. The owner tried them in the app and accepted them.
- A script made 5706 random changes on invented files and took all of them back. Each file returned to its start, and no broken line and no folder got lost.
- The rename of a folder with 5000 bookmarks takes less than 0.1 seconds. With a pencil in each row, the slowest letter of a search takes about 0.09 seconds.

## Deviations

- Task 2.1: the pencil is no stop of the Tab key, because `browse-and-search` makes the list one stop. F2 and the right arrow open the form.
- Task 2.2: the choice of a folder also offers "Klasörsüz", which the mockup does not have.
- Task 2.2: the colours of the folders stay while the page is open. After a move and a reload, a folder can get another colour, because the colour follows the first place of the folder in the file. To keep it needs a change of the file format.
- Task 2.2: the scenario "An agent worked in between" of the undo is tested without a page only. "A new folder" is tested by reading the saved text again, not by a reload of the page.

## To keep

- A script that makes random changes and takes all of them back is a cheap proof for an undo. It checks the order of many changes, which single tests do not.
