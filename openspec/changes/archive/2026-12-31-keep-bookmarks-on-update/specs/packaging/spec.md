## MODIFIED Requirements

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
