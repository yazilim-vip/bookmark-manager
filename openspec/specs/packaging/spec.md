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
The documentation SHALL say how to run the app with a double click, with a static file server, and with one container command. No way SHALL be a requirement for another one. In the documented commands, a server SHALL be reachable only from the same computer. The container command SHALL need no download of the app before it, and no account.

#### Scenario: A static file server
- **WHEN** the user starts a static file server for the app folder as the documentation says
- **THEN** the app opens at an address of `localhost`, and the user can choose a bookmark folder

#### Scenario: A container
- **WHEN** a user without the app folder runs the container command of the documentation on a computer with an amd64 or an arm64 processor
- **THEN** the app opens at an address of `localhost`, and the user can choose a bookmark folder

#### Scenario: What the container can do
- **WHEN** the container runs
- **THEN** its server has no root rights, and it gets no bookmark

#### Scenario: A newer image
- **WHEN** the user starts a newer image at the same address and loads the page again
- **THEN** every file of the page is from the newer version

### Requirement: Install with an agent
The documentation SHALL hold a short text that a user can give to a coding agent. An agent that knows only this text SHALL be able to install the app, without an account. The steps SHALL NOT depend on one agent or provider, and SHALL need no administrator rights.

#### Scenario: Install
- **WHEN** the user gives the text to an agent and names a folder
- **THEN** the app is in that folder, and the agent says how to open it and what to do first

#### Scenario: The user has only the package
- **WHEN** the agent cannot reach the address, and the user gives it the downloaded package
- **THEN** the agent installs the app from the package with the steps in it

#### Scenario: Something is at that place
- **WHEN** the chosen place holds files that are not the app
- **THEN** the agent changes nothing there and asks the user for another place

### Requirement: Update with an agent
The same text SHALL also update the app. An update SHALL replace only the app folder, and it SHALL keep the old one until the user says that the new one works. An update SHALL never delete a bookmark file, and SHALL delete another file that is not a part of the app only after the user agrees.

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
