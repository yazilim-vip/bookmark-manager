# local-program Specification

## Purpose

A small program on the computer of the user owns the bookmark folder, serves the app in the browser, and keeps other sites away from the bookmarks.

## Requirements

### Requirement: One program knows the bookmark folder
The package SHALL hold a program that serves the app and owns the bookmark folder. The app that it serves and the tools for an agent SHALL always use the same folder. The program SHALL need Node.js or a container, and no other installation, no build, and no administrator rights.

#### Scenario: The first start
- **WHEN** the program starts for the first time after the installation and the user opens its address
- **THEN** the app shows the bookmarks of the default folder, without a question for a folder
- **AND** the folder holds a `bookmarks.jsonl` and an `AGENTS.md`

#### Scenario: Another browser
- **WHEN** the user opens the address in a browser that cannot open a local folder
- **THEN** the app shows the bookmarks and can change them

#### Scenario: The program is not running
- **WHEN** the page is open and the program stops
- **THEN** the app says that it cannot reach the program, saves nothing, and keeps the text that the user typed
- **AND** the app continues without a reload when the program runs again

#### Scenario: The port is in use
- **WHEN** the program starts and its port is taken
- **THEN** it ends without a change, and says if the same app or another program has the port

### Requirement: The files have standard places
The installation SHALL put the config into `$XDG_CONFIG_HOME/bookmark-manager` and the bookmarks into `$XDG_DATA_HOME/bookmark-manager/bookmarks`, with the defaults of the XDG Base Directory Specification. On Windows, the defaults SHALL be the folders of `%APPDATA%` and `%LOCALAPPDATA%`. It SHALL write the folder of the bookmarks as an absolute path into the config. After that, no process SHALL compute the folder again.

#### Scenario: No variable is set
- **WHEN** the app is installed on Linux or macOS and no XDG variable is set
- **THEN** the config is in `~/.config/bookmark-manager` and the bookmarks are in `~/.local/share/bookmark-manager/bookmarks`

#### Scenario: A variable is set
- **WHEN** the app is installed and `XDG_DATA_HOME` holds an absolute path
- **THEN** the bookmarks are in the folder `bookmark-manager/bookmarks` below that path

#### Scenario: A relative path
- **WHEN** an XDG variable holds a relative path
- **THEN** the program ignores it and uses the default

#### Scenario: Two processes with different variables
- **WHEN** the page and the tools start with the commands of the installation, and one of them has other XDG variables
- **THEN** both use the same config and the same bookmark folder

#### Scenario: The config is missing
- **WHEN** the config that a command names is missing, not readable, or names no folder
- **THEN** the program and the tools say so with the path of the config, and they create no bookmark file

### Requirement: The user changes the folder in the app
The app that the program serves SHALL show the full path of the bookmark folder and SHALL let the user choose another one. The change SHALL NOT move, copy, or change a file in the old folder.

#### Scenario: A folder with bookmarks
- **WHEN** the user chooses a folder that holds a `bookmarks.jsonl`
- **THEN** the app shows its bookmarks, and the content of the file is unchanged

#### Scenario: A folder without bookmarks
- **WHEN** the user chooses a folder without a `bookmarks.jsonl`
- **THEN** the app says that this folder has no bookmarks yet and names the place of the old ones, before it changes the folder

#### Scenario: A folder that cannot be used
- **WHEN** the folder does not exist, cannot be written, or is a relative path, or touches the folder of the app
- **THEN** the app says why, and the old folder stays in use

#### Scenario: Two open pages
- **WHEN** the user changes the folder in one tab, and then adds a bookmark in another tab that still shows the old folder
- **THEN** the second tab saves nothing, says that the folder changed, and shows the new folder

#### Scenario: A link in place of the file
- **WHEN** `bookmarks.jsonl` in the folder is a link to another file
- **THEN** the app and the tools say that they do not open a link, and neither file changes

#### Scenario: The folder disappears
- **WHEN** the bookmark folder was moved or deleted
- **THEN** the app and the tools say so and name the path, and they create nothing

#### Scenario: In a container
- **WHEN** the program runs in a container
- **THEN** the app shows the place on the computer that the start command named, and a text that the user can give to an agent to change it

#### Scenario: A container without a folder
- **WHEN** the container starts without a mounted folder, as in the command of v0.4.1
- **THEN** the app works as in v0.4.1 with the folder that the user chooses in the browser, and the program writes no bookmark into the container
- **AND** the tools say that no folder is mounted

### Requirement: A user of an older version finds the bookmarks
When the browser remembers a folder from a version without the program, the app SHALL name that folder and offer the choice of the folder.

#### Scenario: The same address as before
- **WHEN** the user opens the program at the address of the older version, and the user chose no folder in the program yet
- **THEN** the app shows the name of the remembered folder and how to choose it

### Requirement: Other sites cannot reach the bookmarks
The program SHALL be reachable only from the same computer. It SHALL answer no request for bookmarks or for the folder that does not come from its own page. It SHALL serve only the files of the app. No setting SHALL make it reachable under another name.

#### Scenario: A page of another site
- **WHEN** a page of another site sends a request to read or to change the bookmarks
- **THEN** the program refuses it, and the page cannot read an answer

#### Scenario: Another name for this computer
- **WHEN** a request names no host, or a host other than this computer with the port of the program
- **THEN** the program refuses it

#### Scenario: Another computer
- **WHEN** another computer in the network opens the port
- **THEN** it gets no connection

#### Scenario: A path outside of the app
- **WHEN** a request asks for a file outside of the fixed list, for example with `..` in the path
- **THEN** the program answers that the file does not exist

#### Scenario: A request without the value of the page
- **WHEN** a request for the bookmarks or the folder has no random value of the running program, or a wrong one
- **THEN** the program refuses it

#### Scenario: A change from another origin
- **WHEN** a request that changes something has no `Origin`, or another one than the page, or comes from another site by its `Sec-Fetch-Site`
- **THEN** the program refuses it and changes nothing

#### Scenario: A question for a permission
- **WHEN** a browser asks with a preflight if another origin may send a request
- **THEN** no answer allows it

#### Scenario: Where the random value is
- **WHEN** a page of another site loads any file or answer of the program as a script
- **THEN** the random value is in none of them

#### Scenario: The app in a frame
- **WHEN** a page of another site shows the address of the program in a frame
- **THEN** the browser shows no app in it

#### Scenario: The rights of new files
- **WHEN** the program creates a folder or a file on macOS or Linux
- **THEN** only the user can read and change it

### Requirement: Changes at the same time lose nothing
When the app and agents save through the program at the same time, the file SHALL hold every change. A save that stops SHALL leave the last complete file.

#### Scenario: Two processes save
- **WHEN** two processes each add 100 bookmarks at the same time
- **THEN** the file holds 200 new bookmarks, and each line is valid

#### Scenario: A process ends during a save
- **WHEN** a process ends while it saves
- **THEN** the file holds its last complete content, and the next save works

#### Scenario: Another program writes the file
- **WHEN** an editor changes the file between the read and the save of the program
- **THEN** the program applies its change to the new content

#### Scenario: Another program holds the file
- **WHEN** the file cannot be replaced, because a virus scanner holds it open for a moment
- **THEN** the program tries again, and when it stays blocked, it reports that the change is not saved

#### Scenario: A line that is not UTF-8
- **WHEN** a line of the file is not UTF-8, and the user changes another bookmark in the page
- **THEN** the line keeps its bytes
