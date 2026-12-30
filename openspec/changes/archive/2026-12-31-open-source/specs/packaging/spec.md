# Spec Delta

## MODIFIED Requirements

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
