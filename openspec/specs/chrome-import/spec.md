# chrome-import Specification

## Purpose

Brings the bookmarks that a person already has in Chrome into the bookmark file, with their folders, from the HTML file that Chrome exports.

## Requirements

### Requirement: Import the export file of Chrome
The app SHALL import the bookmarks of an HTML file that Chrome exported and that the user selects. Each bookmark SHALL keep its title, its address, its folder, and the time when it was added.

#### Scenario: The first import
- **WHEN** the user selects an export with 34 web bookmarks and the bookmark file is empty
- **THEN** the app shows 34 bookmarks in their folders without a reload

#### Scenario: Special characters
- **WHEN** a title or a folder name in Chrome is `R&D <draft> "ğüşiöç"`
- **THEN** the imported text is the same

#### Scenario: A bookmark without a title
- **WHEN** a bookmark of the export has no title
- **THEN** it is imported, and the app shows its site name

#### Scenario: The export file stays as it is
- **WHEN** an import ends
- **THEN** the selected file is unchanged, and no request went to another site

### Requirement: Folders keep their structure
The import SHALL keep folders inside folders and folders without a bookmark. The folder of the bookmark bar SHALL NOT become a folder. Its content SHALL move up one level.

#### Scenario: Folders inside folders
- **WHEN** a bookmark is in the folder `CI/CD` inside `Work` on the bookmark bar
- **THEN** its folder is `CI/CD` inside `Work`, at the top level

#### Scenario: A bookmark directly on the bar
- **WHEN** a bookmark is on the bookmark bar and in no folder
- **THEN** it is imported without a folder

#### Scenario: An empty folder
- **WHEN** the export holds a folder with no bookmark and no folder in it
- **THEN** the app shows that folder as empty

### Requirement: A second import adds no duplicate
The import SHALL skip a bookmark when the bookmark file had a record with the same address before the import, also when that record is deleted or in another folder. It SHALL skip an empty folder that exists already.

#### Scenario: The same file again
- **WHEN** the user imports the same export a second time
- **THEN** the bookmark file is unchanged, and the summary says that nothing is new

#### Scenario: A bookmark that moved
- **WHEN** an agent moved an imported bookmark to another folder, and the user imports the export again
- **THEN** the bookmark is there once, in the folder that the agent chose

#### Scenario: A deleted bookmark
- **WHEN** a bookmark was deleted in the bookmark file, and the user imports the export again
- **THEN** the bookmark stays deleted

#### Scenario: One address in two folders of Chrome
- **WHEN** the export holds a new address in two different folders
- **THEN** both bookmarks are imported

#### Scenario: One address twice in one folder
- **WHEN** the export holds a new address twice in the same folder
- **THEN** one bookmark is imported

### Requirement: The summary names what did not come in
After an import, the app SHALL show how many bookmarks it added, how many were there already, and how many empty folders it added. It SHALL name each address that it did not import because it is not an `http` or `https` address.

#### Scenario: An address of Chrome itself
- **WHEN** the export holds `chrome://settings/`
- **THEN** the summary counts one skipped bookmark and shows this address as text, not as a link

### Requirement: An import can be undone
The summary SHALL offer to undo the import. The undo SHALL remove the records that this import added, and SHALL change nothing else.

#### Scenario: Undo directly after the import
- **WHEN** the user undoes an import into an empty bookmark file
- **THEN** the bookmark file is empty again

#### Scenario: An agent worked in between
- **WHEN** an agent changed one imported bookmark and added another one before the user undoes the import
- **THEN** the changed bookmark and the added one stay, all other imported records are gone, and the app says how many stayed

### Requirement: A wrong file changes nothing
The app SHALL refuse a file that is not a bookmark export, and SHALL say why. When an import cannot be saved, the bookmark file SHALL keep its content.

#### Scenario: Another file
- **WHEN** the user selects a picture or an HTML page that is not a bookmark export
- **THEN** the app says that the file is not a bookmark export, and the bookmark file is unchanged

#### Scenario: An export without bookmarks
- **WHEN** the user selects an export that holds no bookmark and no folder
- **THEN** the app says that the export is empty, and the bookmark file is unchanged

#### Scenario: No write access
- **WHEN** the browser does not allow the app to change the folder
- **THEN** the app offers no import

#### Scenario: The save fails
- **WHEN** the browser stops the save of an import with an error
- **THEN** the app says that nothing was imported, and the bookmark file is unchanged

### Requirement: The app explains how to get the file
The import dialog SHALL say how to export the bookmarks from Chrome. The app SHALL offer the import on the empty list and above a list with bookmarks.

#### Scenario: First use
- **WHEN** the bookmark file is empty and the user starts the import
- **THEN** the dialog shows the steps in Chrome and a button to select the file

#### Scenario: By keyboard
- **WHEN** the user opens the dialog with the keyboard and closes it with Escape
- **THEN** the focus returns to the button that opened it
