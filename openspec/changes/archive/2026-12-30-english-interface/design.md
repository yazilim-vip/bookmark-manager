# Design

## Context

See `proposal.md` for the reason. Every text is in the object `Texts` of `app/texts.js`. The scripts read it when they start. Four more places depend on the language: the `lang` of the page, the order by name, the form of a date, and the capital letter in the picture of a bookmark. The code of the button from `GitLab #8` holds texts too.

## Goals / Non-Goals

**Goals:**

- A missing text in one of the languages cannot reach the main branch.

**Non-Goals:**

- A framework for translations. Two objects with the same keys are enough.

## Decisions

### Choose at the start, and load the page again after a change

The app chooses the language before it draws anything. A change of the language stores the choice and loads the page again. To exchange every text in an open page would touch each file, for an action that a user does once.

A reload closes the open folder for a moment and forgets the undos. So a text that is not saved asks first, as with each reload.

### Turkish for a browser in Turkish, and English for each other one

The app reads the preferred languages of the browser. It takes the first one that is English or Turkish, and English when none is.

### Keep the choice in the browser

The choice is a matter of the person at this computer, not of the bookmarks. So it goes into the storage of the browser beside the folder, and not into the file. When the browser refuses the storage, the app follows the language of the browser and works.

### Search the same way in both languages

The search ignores the case and the marks of letters, and `ı` counts as `i`. This stays the same in English, because the bookmarks can hold Turkish titles.

## Risks / Trade-offs

- [English texts are longer or shorter than the Turkish ones] → The layout tests at 360 pixels run in both languages.
- [Most tests look for Turkish texts] → They start the app in Turkish. New tests check English.
- [The bookmarks bar keeps the button in the old language] → The button works as before. The user can drag it again.
