# edit-bookmarks Specification

## Purpose

Lets a person change the bookmarks and the folders on screen and take a change back, without losing what an agent does at the same time.

## Requirements

### Requirement: Add a bookmark
The user SHALL be able to add a bookmark with an address, a title, a folder, tags, and a note. Only the address SHALL be required. The app SHALL suggest the folder that is open.

#### Scenario: Add to the open folder
- **WHEN** the folder `Work` is open and the user adds the address `https://example.com/guide`
- **THEN** the file holds a new record in `Work` with an id and the time, and the list shows the bookmark with the focus on it

#### Scenario: A wrong address
- **WHEN** the user saves `example` or `javascript:alert(1)` as the address
- **THEN** nothing is saved, the dialog stays open with its content, and the reason stands at the address

#### Scenario: The address exists
- **WHEN** another bookmark has the address already
- **THEN** nothing is saved, and the message names that bookmark and its folder

### Requirement: Edit a bookmark
The form SHALL show the title, the address, the folder, the tags, and the note of one bookmark. A field SHALL save when the user leaves it, and only when its text changed. The app SHALL say what it saved.

#### Scenario: Change the title
- **WHEN** the user changes the title and leaves the field
- **THEN** the record has the new title, its other fields are unchanged, and the list shows the title

#### Scenario: Give up a change
- **WHEN** the user changes a field and presses Escape in it
- **THEN** the field shows the saved value, and nothing is saved

#### Scenario: A wrong address in the form
- **WHEN** the user changes the address to `example` and leaves the field
- **THEN** the file keeps the old address, and the reason stands under the field

#### Scenario: Two fields quickly
- **WHEN** the user changes the title and then the note before the first save ends
- **THEN** the record has both new values, and the app reports no conflict

#### Scenario: Move to another folder
- **WHEN** the user chooses another folder while a folder is open
- **THEN** the bookmark is in the new folder, the view stays in the open folder, and the form shows the next bookmark of the list

#### Scenario: The save fails
- **WHEN** the browser stops the save of a field with an error
- **THEN** the field keeps the text of the user and says that it is not saved

#### Scenario: Close the page with text that is not saved
- **WHEN** a field holds text that is not saved and the user closes the page
- **THEN** the browser asks before it closes the page

### Requirement: An agent changes the same bookmark
While the form is open, the app SHALL show a change by an agent in each field that the user did not touch. For a field with text that is not saved, the user SHALL choose one of the two values.

#### Scenario: An untouched field
- **WHEN** an agent changes the note while the form is open, and the user did not change the note
- **THEN** the form shows the new note and says that it changed in the file

#### Scenario: A field with text that is not saved
- **WHEN** the user typed a new title, and an agent changes the title before the user leaves the field
- **THEN** the form shows both titles, the file keeps the title of the agent, and it changes only when the user chooses the own title

#### Scenario: The agent deletes the bookmark
- **WHEN** an agent deletes the bookmark that is in the form
- **THEN** the form says so, its fields cannot change, and it offers to bring the bookmark back

### Requirement: Delete and restore
The user SHALL be able to delete a bookmark without a question before it. A deleted bookmark SHALL stay in a list of deleted bookmarks, and the user SHALL be able to restore it from there.

#### Scenario: Delete a bookmark
- **WHEN** the user deletes a bookmark from the form
- **THEN** it leaves the list, its record is marked as deleted, and the focus goes to the next bookmark

#### Scenario: Restore a bookmark
- **WHEN** the user restores a bookmark from the list of deleted bookmarks
- **THEN** it is in its folder again with the same content

#### Scenario: The last bookmark of a folder
- **WHEN** the user deletes or moves the only bookmark of a folder
- **THEN** the folder stays in the tree and is empty

### Requirement: Undo
The user SHALL be able to take back each change that was made in the open page, the last one first. The undo SHALL change only what the change was about, and it SHALL NOT replace a later change by an agent.

#### Scenario: Undo from the message
- **WHEN** the user deletes a bookmark and presses the undo in the message
- **THEN** the bookmark is in the list again, with the focus on it

#### Scenario: Undo several changes by keyboard
- **WHEN** the user changed a title and then moved the bookmark, and presses Ctrl+Z or Cmd+Z twice outside of a text field
- **THEN** the bookmark is in its old folder with its old title

#### Scenario: Undo a new bookmark
- **WHEN** the user adds a bookmark and takes that back
- **THEN** the record is not in the file

#### Scenario: An agent worked in between
- **WHEN** the user changes the title of a bookmark, an agent adds another one, and the user takes the title back
- **THEN** the old title is back, and the bookmark of the agent stays

#### Scenario: An agent changed the same field
- **WHEN** the user changes a title, an agent changes it again, and the user wants to take the title back
- **THEN** the title of the agent stays, and the app says why

#### Scenario: Undo while typing
- **WHEN** the focus is in a text field with typed text and the user presses Ctrl+Z or Cmd+Z
- **THEN** only the typing in that field goes back

### Requirement: Change the folders
The user SHALL be able to add, rename, and move a folder, and to delete an empty one. A rename or a move SHALL be one save and SHALL include everything in the folder.

#### Scenario: A new folder
- **WHEN** the user adds the folder `Plans` inside `Travel`
- **THEN** the tree shows `Plans` as an empty folder in `Travel`, also after a reload

#### Scenario: Rename a folder
- **WHEN** the user renames `Work`, which holds bookmarks and the folder `CI/CD`, to `Job`
- **THEN** each bookmark is in the same place below `Job`, `Work` is gone, and the folder has the same colour

#### Scenario: Restore into a renamed folder
- **WHEN** a deleted bookmark was in `Work`, the user renames `Work` to `Job`, and restores the bookmark
- **THEN** the bookmark is in `Job`

#### Scenario: Move a folder
- **WHEN** the user moves `Tools` from `Work` to the top level
- **THEN** `Tools` stands at the top level with everything in it, and `Work` stays

#### Scenario: A name that exists
- **WHEN** the user renames a folder to the name of another folder in the same place, also with other case or accents
- **THEN** nothing is saved, and the message names the folder that exists

#### Scenario: A slash in a new name
- **WHEN** the user names a folder `CI/CD`
- **THEN** the tree shows one folder with that name

#### Scenario: Delete a folder
- **WHEN** a folder and the folders in it hold no bookmark, and the user deletes it
- **THEN** it leaves the tree, and the folder above it stays

#### Scenario: A folder with bookmarks
- **WHEN** a folder holds a bookmark
- **THEN** the app offers no way to delete the folder

### Requirement: Keyboard and narrow screens of the form
The user SHALL be able to do every change without a mouse. When the form lies over the list, the focus SHALL stay in the form. Nothing SHALL scroll sideways at 360 pixels.

#### Scenario: Open and close the form by keyboard
- **WHEN** the focus is on a bookmark, and the user presses F2 or the right arrow, and then Escape
- **THEN** the form opens with the focus in the title, and after it closes the focus is on the same bookmark

#### Scenario: The form on a narrow screen
- **WHEN** the user opens the form at 360 pixels
- **THEN** it covers the list, and the Tab key stays in the form

### Requirement: No write access, no change
Without write access, the app SHALL hide every action that writes.

#### Scenario: Read access only
- **WHEN** the browser lets the app only read the folder
- **THEN** the app shows no button to add, edit, delete, or restore, and the keys of these actions do nothing
