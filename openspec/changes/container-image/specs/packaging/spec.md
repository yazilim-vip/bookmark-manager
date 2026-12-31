## MODIFIED Requirements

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
