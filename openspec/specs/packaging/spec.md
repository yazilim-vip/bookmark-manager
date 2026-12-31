# packaging Specification

## Purpose

Lets a person get, run, and update the app without a build and without administrator rights, by hand or with a coding agent.

## Requirements

### Requirement: A release is one folder
Each release SHALL offer a download that holds the app folder with everything that the app needs, its version, and the steps for an agent. The app SHALL need no build and no other download.

#### Scenario: Open a release
- **WHEN** a user unpacks the download and opens `index.html` with a double click in Chrome or Edge
- **THEN** the app starts, and no request goes to another site

#### Scenario: Which version is this
- **WHEN** a person or an agent reads `version.txt` in the app folder
- **THEN** it holds the version of the release

#### Scenario: A person without an account
- **WHEN** a person who is not signed in opens the address of the latest release
- **THEN** the download starts, and the address is the same for each later release

### Requirement: Run without a container and with one
The documentation SHALL say how to run the app with the local program, with one container command, with a static file server, and with a double click. It SHALL say which of them give an agent the tools. No way SHALL be a requirement for another one. In the documented commands, a server SHALL be reachable only from the same computer. The container command SHALL need no download of the app before it, and no account.

#### Scenario: A static file server
- **WHEN** the user starts a static file server for the app folder as the documentation says
- **THEN** the app opens at an address of `localhost`, and the user can choose a bookmark folder

#### Scenario: A container
- **WHEN** a user without the app folder runs the container command of the documentation on a computer with an amd64 or an arm64 processor
- **THEN** the app opens at an address of `localhost`, and it shows the bookmarks of the folder that the command names

#### Scenario: What the container can do
- **WHEN** the container runs
- **THEN** its program has no root rights, the bookmark folder is its only mount, and it works with a read-only file system and without a network to the outside

#### Scenario: The terminal closes or the computer starts again
- **WHEN** the user closes the terminal, or Docker starts again
- **THEN** the app is there at the same address

#### Scenario: The files belong to the user
- **WHEN** the container writes a file into the mounted folder on Linux
- **THEN** the file belongs to the user, not to root

#### Scenario: A newer image
- **WHEN** the user starts a newer image at the same address and loads the page again
- **THEN** every file of the page is from the newer version

### Requirement: Install with an agent
The documentation SHALL hold a short text that a user can give to a coding agent. An agent that knows only this text SHALL be able to install the app and to connect itself to the tools, without an account. The steps SHALL work on Windows, macOS, and Linux. They SHALL NOT depend on one agent or provider, and SHALL need no administrator rights.

#### Scenario: Install
- **WHEN** the user gives the text to an agent and only allows its steps
- **THEN** the app runs, the tools are in the personal settings of the agent, and the agent gives the address of the app

#### Scenario: The way and the place
- **WHEN** the user names no way to run the app and no place
- **THEN** the agent takes the first way that the computer allows, and it asks for a place only when the default place cannot be used, or when an update finds no installed app

#### Scenario: The agent may not change its settings
- **WHEN** the agent cannot add the tools to its own settings, or cannot start the program with the session
- **THEN** it gives the user one command or one entry for each, and continues with the installation

#### Scenario: What the installation adds
- **WHEN** the agent adds the entry for the tools and the entry for the start
- **THEN** it showed both to the user before, it gave itself no permission for the tools, and the documentation says how to remove both

#### Scenario: Which steps the agent reads
- **WHEN** a user copies the text from the documentation of a release
- **THEN** its address holds the steps of a released version, and not of a branch

#### Scenario: Several people use the computer
- **WHEN** the user says that other people use the computer at the same time
- **THEN** the agent installs the app for a double click, and says why

#### Scenario: The end of the installation
- **WHEN** the installation is done, and the user starts a new session in an unrelated project and tells the agent to add a bookmark
- **THEN** the bookmark appears in the open app
- **AND** the agent had told the user to do this check before it called the installation complete

#### Scenario: The user wants a container
- **WHEN** the user tells the agent to install the app with a container
- **THEN** the container runs with the bookmark folder of the computer, it starts again with Docker, and the agent has the tools

#### Scenario: Neither Node.js nor a container
- **WHEN** the computer has neither, or does not allow them
- **THEN** the agent installs the app for a double click, and says that it cannot find the bookmarks by itself and what the user must do

#### Scenario: The user has only the package
- **WHEN** the agent cannot reach the address, and the user gives it the downloaded package
- **THEN** the agent installs the app from the package with the steps in it

#### Scenario: Something is at that place
- **WHEN** the chosen place holds files that are not the app
- **THEN** the agent changes nothing there and asks the user for another place

### Requirement: Update with an agent
The same text SHALL also update the app, and SHALL add the tools to an installation that has none. An update SHALL replace only the app folder, and it SHALL keep the old one until the user says that the new one works. An update SHALL never delete a bookmark file, and SHALL delete another file that is not a part of the app only after the user agrees.

#### Scenario: A new version
- **WHEN** an older version is installed and the user asks the agent for an update
- **THEN** the app folder holds the new version at the same path, and the bookmark folder is unchanged

#### Scenario: Nothing new
- **WHEN** the installed version is the latest one
- **THEN** the agent says so and changes nothing

#### Scenario: Bookmarks in the app folder
- **WHEN** the app folder or a folder in it, at any depth, holds a `bookmarks.jsonl`
- **THEN** the agent replaces nothing, and it tells the user to move the bookmarks to a folder of their own first

#### Scenario: Another file in the app folder
- **WHEN** the app folder holds a file that the new version does not hold
- **THEN** the agent shows it to the user, and continues only when the user says that it can go

#### Scenario: No answer
- **WHEN** the user does not say if the new version works
- **THEN** the old app folder stays, and the agent says where it is

#### Scenario: From a version without the program
- **WHEN** a version without the program is installed and the user asks for an update
- **THEN** the agent has the tools, the app is at the same path, and no bookmark was moved
- **AND** the agent asks the user to choose the old bookmark folder in the app before it adds the first bookmark

#### Scenario: The program runs during an update
- **WHEN** the program runs and the agent updates the app
- **THEN** the program starts again with the new version, and the page shows it after a reload
