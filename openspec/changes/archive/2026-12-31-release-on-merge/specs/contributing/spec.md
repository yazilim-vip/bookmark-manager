## MODIFIED Requirements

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
