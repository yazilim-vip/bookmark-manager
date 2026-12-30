# Retrospective

## As planned

- With the app opened as a file, the button in the bookmarks bar copies the page, and the paste in the app opens the filled dialog. The owner tried it with a real button and accepted it.
- The code of the button ran in headless Chrome on a plain page, on a page with a strict policy, and on a page without `https`.

## Deviations

- Task 2.5: the owner confirmed the way with copy and paste. A real click that opens the app over `localhost` is not confirmed yet. The tests cover its code, but headless Chrome has no bookmarks bar.
- Task 2.2: the dialog hides the button in a window of 480 pixels or less, because nobody can drag to a bookmarks bar there.
- Task 2.2: the button opens an empty tab first, and then the app in it. The option `noopener` of the browser would hide that a tab was refused.
- Task 2.4: `docs/install.md` also says to drag the button again after a change of the address of the app.

## To keep

- `window.open()` with `noopener` always returns nothing, so the code cannot see a refused tab. A page can also put its whole address into the referrer, so a link that must not tell the address needs `noreferrer`.
