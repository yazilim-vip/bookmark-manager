# Retrospective

## As planned

- The app starts in English or Turkish by the languages of the browser, and the user can change it. The owner tried the English app and the change of the language, and accepted them.
- A test names each text that one of the languages lacks. Another one opens every screen, dialog, and notice of the English app and finds no Turkish text.

## Deviations

- Task 1.1: the choice has a file of its own, `app/language.js`, because the order, the dates, and the button for the bookmarks bar need it too.
- Task 2.1: the choice is stored only when the page really goes away. So a user who stays, because a text is not saved, keeps the old language also after the next start.
- Task 2.2: the title of the list was cut at 360 pixels, in Turkish already before this change. It now takes two lines.
- Task 2.3: `docs/architecture.md` changed too, because the browser now stores one more thing than the folder.

## To keep

- A test that derives the foreign words from the texts themselves finds a forgotten text without a list by hand.
