## ADDED Requirements

### Requirement: The folder of the app is no place for bookmarks
An update replaces the folder of the app. So the app SHALL start no bookmark file in the folder that holds its own files. Bookmarks that are in that folder already SHALL stay in reach.

#### Scenario: The folder of the app
- **WHEN** the user chooses the folder of the app, and it holds no `bookmarks.jsonl`
- **THEN** the app creates nothing, says why, and offers the choice of another folder

#### Scenario: Bookmarks in the folder of the app
- **WHEN** the folder of the app holds a `bookmarks.jsonl` and the user opens it
- **THEN** the app shows the bookmarks, and a notice says that an update can delete them and how to move them
