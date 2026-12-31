# bookmark-store

## MODIFIED Requirements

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
