# contributing

## MODIFIED Requirements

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
