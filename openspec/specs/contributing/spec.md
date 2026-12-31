# contributing Specification

## Purpose

Lets a person outside of the project use the code, propose a change, and trust a release.

## Requirements

### Requirement: Open license
The repository SHALL hold the MIT license, and the README SHALL name it.

#### Scenario: May I use this
- **WHEN** a person without an account opens the project page
- **THEN** the page shows the MIT license

### Requirement: Contribute without private knowledge
`CONTRIBUTING.md` SHALL say how to report a problem, how to run the app and the checks, and what a pull request needs. No step in it or in `AGENTS.md` SHALL need a private repository. It SHALL ask the reader never to put real bookmarks into an issue or a test.

#### Scenario: The first change
- **WHEN** a person outside of the project follows `CONTRIBUTING.md` on a fresh clone
- **THEN** the app opens and all checks run, with nothing but Node.js and Chrome

#### Scenario: A security problem
- **WHEN** a person finds a security problem
- **THEN** `SECURITY.md` says how to report it without a public issue

### Requirement: Checks for each pull request
Each pull request SHALL run the tests of the app, the test of the container image, and the build of the site. The tests of the local program SHALL run on Windows, macOS, and Linux. The code of a pull request SHALL NOT get a secret or a right to write.

#### Scenario: A change that breaks a test
- **WHEN** a pull request breaks a test
- **THEN** its check fails and names the test

#### Scenario: A computer without Docker
- **WHEN** a contributor runs the checks on a computer without Docker
- **THEN** the test of the image is skipped, and all other checks run

#### Scenario: A fault on one system
- **WHEN** a pull request breaks the program only on Windows
- **THEN** the check that the main branch needs fails, and the pull request cannot be merged

### Requirement: A release from the main branch
A merge into the main branch SHALL make the release of the version in the app folder when this version has none, after all checks passed. No person SHALL have to start it. A version SHALL have only one release. The release SHALL publish the container image of the same commit, with the version as its tag and as `latest`. A pull request that changes the app or its image SHALL raise the version, and its check SHALL fail without that.

#### Scenario: A new version
- **WHEN** a pull request with a new version is merged
- **THEN** a tag and a release with the package and the notes of this version exist, and the image has the tag of this version

#### Scenario: The version exists
- **WHEN** a pull request that changes only the documents is merged
- **THEN** the merge makes no release and no image, and the run says so

#### Scenario: A change of the app without a new version
- **WHEN** a pull request changes a file of the app and keeps the version
- **THEN** its check fails and asks for the new version
