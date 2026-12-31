## MODIFIED Requirements

### Requirement: Checks for each pull request
Each pull request SHALL run the tests of the app, the test of the container image, and the build of the site. The code of a pull request SHALL NOT get a secret or a right to write.

#### Scenario: A change that breaks a test
- **WHEN** a pull request breaks a test
- **THEN** its check fails and names the test

#### Scenario: A computer without Docker
- **WHEN** a contributor runs the checks on a computer without Docker
- **THEN** the test of the image is skipped, and all other checks run

### Requirement: A release from the main branch
One command of a person with write access SHALL make a release from the main branch, after all checks passed. A version SHALL have only one release. The release SHALL publish the container image of the same commit, with the version as its tag and as `latest`.

#### Scenario: A new version
- **WHEN** the version in the app folder has no release and the command runs
- **THEN** a tag and a release with the package and the notes of this version exist, and the image has the tag of this version

#### Scenario: The version exists
- **WHEN** the version in the app folder has a release already
- **THEN** the command makes no release and no image, and says so
