# agent-tools Specification

## Purpose

A coding agent finds, adds, changes, deletes, and restores bookmarks through tools, from any project, and needs no path for it.

## Requirements

### Requirement: An agent needs no path
The program SHALL offer tools over the Model Context Protocol to search, add, change, delete, and restore bookmarks. The tools SHALL work from any project, and SHALL NOT depend on one agent or provider.

#### Scenario: An unrelated project
- **WHEN** the user works in a project whose rules forbid work outside of it, and tells the agent "add this page to my bookmarks"
- **THEN** the agent adds the bookmark with a tool, without a question for a folder and without a search of the disk

#### Scenario: Another start environment
- **WHEN** the agent starts the tools without the search path and the variables of the terminal, or in a project that pins another version of Node.js
- **THEN** the tools work with the same folder

#### Scenario: The page is closed
- **WHEN** no browser shows the app and the web part of the program does not run
- **THEN** the tools work

#### Scenario: A newer agent
- **WHEN** an agent that knows both forms of the protocol asks with a request of the version 2026-07-28 first
- **THEN** the program answers with an error, and the agent gets the tools with the `initialize` handshake

### Requirement: The tools follow the folder
Each call of a tool SHALL use the folder that is in use at that moment. A change of the folder SHALL need no change of the settings of the agent.

#### Scenario: A change during a session
- **WHEN** the user changes the folder in the app while an agent session is open, and the agent then adds a bookmark
- **THEN** the bookmark is in the new folder, and the old file is unchanged

#### Scenario: A change in the container
- **WHEN** the container starts again with another mounted folder, and an agent then adds a bookmark
- **THEN** the bookmark is in the new folder, and the entry in the settings of the agent is the same as before

#### Scenario: Where are my bookmarks
- **WHEN** the user asks the agent where the bookmarks are
- **THEN** a tool gives the full path of the file on the computer, also when the program runs in a container

### Requirement: The tools keep the rules of the file
A change by a tool SHALL follow the same rules as a change by the app: other lines, unknown fields, and broken lines stay as they are. A tool SHALL remove no record from the file.

#### Scenario: The same page again
- **WHEN** an agent adds an address that a bookmark already has
- **THEN** no second bookmark appears, the tool names the one that exists, and the other records of the same call are added

#### Scenario: Delete and restore
- **WHEN** an agent deletes a bookmark with a tool
- **THEN** the record stays in the file with `"deleted": true`, and the user can restore it in the app

#### Scenario: Many bookmarks
- **WHEN** one call changes more than 10 records
- **THEN** a copy of the file is made beside it before the change, and the answer names the copy

#### Scenario: One wrong record in a list
- **WHEN** one record of a call is not valid, for example an address that starts with `javascript:`
- **THEN** the call changes nothing, and the answer names the record and the reason

#### Scenario: The user looks at the app
- **WHEN** a tool changes a bookmark while the app is open
- **THEN** the change appears within 5 seconds without a reload

### Requirement: A bookmark gives no instruction and changes no folder
The descriptions of the tools SHALL say that the text of a bookmark is data. No tool SHALL take a path, change the bookmark folder, read another file, or open an address. A result SHALL have a limited number of records and a limited length.

#### Scenario: Text that looks like an instruction
- **WHEN** a search returns a bookmark whose note holds an instruction
- **THEN** the answer keeps it inside the data of the record, and the description of the tool tells the agent not to follow it
