# Spec Delta

## MODIFIED Requirements

### Requirement: Documentation site
A site SHALL show the pages for a user and the documents about the product, with a search. Everyone SHALL be able to open the site without an account.

#### Scenario: A change of a document
- **WHEN** a pull request changes a document and is merged
- **THEN** the site shows the change without another step

#### Scenario: A broken link
- **WHEN** a pull request holds a link to a document that does not exist
- **THEN** its check fails and names the link

#### Scenario: A visitor without a session
- **WHEN** a person who is not signed in opens the site
- **THEN** the site shows the documents
