# Retrospective

## As planned

- The scanner, the choice of new records, the dialog, and the undo work as the spec says. The owner imported the own export of Chrome in the app and accepted the result.
- A script ran the import code of the app on the same export: 35 links in the file, 34 added, 1 `chrome` address skipped, and 5 empty folders added. A second import added nothing, and the undo gave the empty file back.
- Reading an export of 5000 bookmarks and choosing the records takes less than 0.1 seconds.

## Deviations

- Task 1.1: in an address, the scanner decodes only `&quot;`, because Chrome escapes nothing else there. The design says that it decodes the character references. More decoding would change an address that really holds `&amp;`.
- Task 1.1: the content of a folder without a name moves up one level, because the file format has no folder without a name.
- Task 2.1: the dialog stays open after an undo and shows how many records it removed and how many stayed. In the mockup, it closes.
- Task 2.1: only the first import is tested both over http and as an opened file. The other scenarios of the page are tested over http, to keep the test run short.
- Known limits: an empty folder that somebody deleted comes back with the next import, because only bookmarks are protected. When the last line of the file had no line end, the import adds one, and the undo leaves it there.

## To keep

None.
