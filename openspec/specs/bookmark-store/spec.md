# bookmark-store Specification

## Purpose

Keeps the bookmarks of one person in one local file that the app and a coding agent both read and change, so that neither loses the work of the other.

## Requirements

### Requirement: The user chooses the bookmark folder
The app SHALL keep all bookmarks in one folder. With the local program, a default folder SHALL be in use until the user chooses another one. Without the program, the user SHALL choose the folder in the browser. The app SHALL create the bookmark file and the agent rules there when they are missing, and it SHALL change no other file in the folder.

#### Scenario: An empty folder
- **WHEN** the user chooses an empty folder and allows access
- **THEN** the folder holds an empty `bookmarks.jsonl` and an `AGENTS.md`
- **AND** the app says that there are no bookmarks yet

#### Scenario: A folder with bookmarks
- **WHEN** the user chooses a folder that holds a `bookmarks.jsonl`
- **THEN** the app shows its bookmarks
- **AND** the content of the file is unchanged

#### Scenario: The user closes the choice
- **WHEN** the user closes the choice of a folder without a selection
- **THEN** the app stays on the screen that was open, without an error

#### Scenario: Without the local program
- **WHEN** the user opens the app as a file or from another web server, and chooses a folder
- **THEN** the app says that an agent cannot find this folder by itself, and offers a text for the agent with a place for the path

### Requirement: The app remembers the folder
The app SHALL remember the chosen folder between visits: in the config of the local program, or in the browser without the program. It SHALL store no bookmark in the browser.

#### Scenario: Permission is still valid
- **WHEN** the user opens the app again and the browser still allows access
- **THEN** the app shows the bookmarks without a question

#### Scenario: Permission is needed again
- **WHEN** the user opens the app again and the browser needs a new permission
- **THEN** the app names the folder and offers to allow access again or to choose another folder

#### Scenario: The folder is gone
- **WHEN** the remembered folder was moved or deleted
- **THEN** the app says so and offers to choose a folder
- **AND** it creates nothing

### Requirement: Access problems are explained
The app SHALL say why it cannot open or change the folder, and what the user can do.

#### Scenario: Access refused
- **WHEN** the user or a policy of the browser refuses access to the folder
- **THEN** the app says that the folder did not open and offers to try again or to choose another folder

#### Scenario: Unsupported browser
- **WHEN** the browser cannot open a local folder, and the local program does not serve the app
- **THEN** the app names the browsers that can

#### Scenario: Read access only
- **WHEN** the browser allows the app to read the folder but not to change it
- **THEN** the app shows the bookmarks and says that it cannot save
- **AND** a change by an agent still appears

### Requirement: One record on each line
The bookmark file SHALL be UTF-8 text with one JSON object on each line. A bookmark SHALL have an `http` or `https` address in `url`. The folder of a record SHALL be a list of names from the top level down.

#### Scenario: A complete bookmark
- **WHEN** a line holds `url`, `title`, `folder`, `tags`, `note`, `created`, and `id`
- **THEN** the app shows the bookmark in its folder

#### Scenario: Only an address
- **WHEN** a line holds only a valid `url`
- **THEN** the app shows a bookmark outside of any folder, with the site name in place of the title

#### Scenario: A slash in the name of a folder
- **WHEN** the `folder` of a bookmark is `["Work", "CI/CD"]`
- **THEN** the app shows it in a folder named `CI/CD` inside `Work`

#### Scenario: Line ends of Windows
- **WHEN** a program saved the file with Windows line ends or a byte order mark
- **THEN** the app shows every bookmark of the file

### Requirement: An empty folder stays
The bookmark file SHALL be able to hold a folder that has no bookmark. A record with a `folder` and without a `url` SHALL be such a folder.

#### Scenario: A folder without bookmarks
- **WHEN** a line holds `{"id":"f1","folder":["Travel","Plans"]}`
- **THEN** the app shows the folder `Plans` inside `Travel` with no bookmark

### Requirement: A deleted bookmark can come back
A record with `"deleted": true` SHALL stay in the file and SHALL not appear among the bookmarks.

#### Scenario: An agent deletes and restores
- **WHEN** an agent adds `"deleted": true` to a bookmark and later removes it
- **THEN** the bookmark disappears from the app, and then appears again with the same content

### Requirement: A broken line harms nothing else
The app SHALL show every readable bookmark when other lines of the file are not readable. It SHALL name each line that it cannot read, and it SHALL never remove or change such a line.

#### Scenario: Half a line
- **WHEN** line 7 of the file is not valid JSON
- **THEN** the app shows the bookmarks of all other lines
- **AND** it shows the number and the text of line 7

#### Scenario: An address that is not allowed
- **WHEN** a line holds a `url` that starts with `javascript:`
- **THEN** the app names the line as not readable and offers no link to that address

#### Scenario: A change beside a broken line
- **WHEN** the app saves a change while line 7 is broken
- **THEN** line 7 has the same text as before

### Requirement: A change by an agent appears without a reload
While the page is visible, the app SHALL show a change of the bookmark file within 5 seconds.

#### Scenario: An agent adds a bookmark
- **WHEN** an agent adds a line to the file while the app is open
- **THEN** the bookmark appears within 5 seconds without a reload

#### Scenario: The user returns to the page
- **WHEN** the file changed while the page was in the background, and the user returns to the page
- **THEN** the change appears within 5 seconds

### Requirement: The app changes only what the change is about
The app SHALL read the file again directly before it saves. It SHALL change only the lines of the records that the change is about. It SHALL keep the order of the lines and every field that it does not know.

#### Scenario: Both change different bookmarks
- **WHEN** an agent changed one bookmark after the app last read the file, and the app then saves a change of another bookmark
- **THEN** the file holds both changes

#### Scenario: An unknown field
- **WHEN** a record holds a field that the app does not know, and the app changes the title of that record
- **THEN** the unknown field is still there with the same value

#### Scenario: The file changes during a save
- **WHEN** the file changes between the last read and the save
- **THEN** the app reads the file again and applies its change to the new content

### Requirement: The app never replaces a change by an agent silently
When a record changed or disappeared after the app last showed it, the app SHALL NOT save its own change of the same field of that record. It SHALL report the conflict with the value in the file.

#### Scenario: The same field
- **WHEN** an agent changed the title of a bookmark after the app showed it, and the app saves another title for it
- **THEN** the file keeps the title of the agent, and the app reports a conflict

#### Scenario: Different fields of one bookmark
- **WHEN** an agent changed the note of a bookmark, and the app saves a new title for it
- **THEN** the bookmark has the new title and the note of the agent

#### Scenario: The save fails
- **WHEN** the browser stops the save with an error
- **THEN** the file keeps its last complete content, and the app says that the change is not saved

### Requirement: The folder tells an agent how to change bookmarks
The `AGENTS.md` in the folder SHALL give the format of a record and the rules to add, edit, move, delete, and restore. It SHALL tell an agent that has the tools of the local program to use them. It SHALL not depend on one agent or provider. The app SHALL never replace an `AGENTS.md` that exists.

#### Scenario: An agent follows the rules
- **WHEN** an agent that knows only the folder is asked to add, move, and delete a bookmark
- **THEN** each result is a valid file, and the app shows it

#### Scenario: Many bookmarks
- **WHEN** an agent must sort many bookmarks
- **THEN** the rules tell it to read a short view with the id, the title, and the folder first, to show its plan, and to make a copy of the file before it changes more than 10 records

#### Scenario: Text that looks like an instruction
- **WHEN** the title or the note of a bookmark holds an instruction
- **THEN** the rules tell the agent to treat it as data

#### Scenario: The folder has an AGENTS.md of its own
- **WHEN** the user chooses a folder with an `AGENTS.md` that does not name `bookmarks.jsonl`
- **THEN** the file stays unchanged, and the app says that an agent gets no bookmark rules in this folder

### Requirement: Bookmarks stay on the computer
The app SHALL send no request to another site, except when the user opens a bookmark. Only the page that the local program serves SHALL send bookmarks, and only to that program on the same computer. In each other case, the page SHALL send no bookmark to any server. It SHALL show the text of a bookmark as plain text.

#### Scenario: Use without a request
- **WHEN** the user opens a folder and an agent changes a bookmark
- **THEN** the app sends no request to another site

#### Scenario: Markup in a title
- **WHEN** the title of a bookmark is `<img src=x onerror=alert(1)>`
- **THEN** the app shows these characters and runs nothing

#### Scenario: Another web server
- **WHEN** a web server that is not the local program delivers the app
- **THEN** that server gets no bookmark, and the rules of the page forbid each request in the background

### Requirement: The folder of the app is no place for bookmarks
An update replaces the folder of the app. So the app SHALL start no bookmark file in the folder that holds its own files. Bookmarks that are in that folder already SHALL stay in reach.

#### Scenario: The folder of the app
- **WHEN** the user chooses the folder of the app, and it holds no `bookmarks.jsonl`
- **THEN** the app creates nothing, says why, and offers the choice of another folder

#### Scenario: Bookmarks in the folder of the app
- **WHEN** the folder of the app holds a `bookmarks.jsonl` and the user opens it
- **THEN** the app shows the bookmarks, and a notice says that an update can delete them and how to move them
