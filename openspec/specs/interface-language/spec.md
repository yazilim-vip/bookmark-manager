# interface-language Specification

## Purpose

Shows the app in a language that the user reads, without a change of the bookmarks.

## Requirements

### Requirement: Follow the language of the browser
At the first start, the app SHALL show Turkish texts when Turkish comes before English in the languages of the browser, and English texts in each other case.

#### Scenario: A browser in Turkish
- **WHEN** a user whose browser prefers Turkish opens the app for the first time
- **THEN** each text of the app is Turkish

#### Scenario: A browser in another language
- **WHEN** a user whose browser prefers German, and has no Turkish, opens the app for the first time
- **THEN** each text of the app is English

### Requirement: Choose the language
The user SHALL be able to choose the language on the start screen and beside the list, and the app SHALL remember the choice in this browser.

#### Scenario: Change the language
- **WHEN** the user chooses `English` in the Turkish app
- **THEN** the app shows English texts and the same folder, and it does so after the next start too

#### Scenario: Text that is not saved
- **WHEN** the user changes the language while a field holds text that is not saved
- **THEN** the browser asks before the text is lost

#### Scenario: The browser refuses the storage
- **WHEN** the browser does not let the app store the choice
- **THEN** the app starts in the language of the browser and works as usual

### Requirement: Complete texts
Both languages SHALL have the same texts, and the bookmark file SHALL be the same in both.

#### Scenario: A text is missing
- **WHEN** a developer adds a text to one language only
- **THEN** a check of the project fails and names the text

#### Scenario: The same file
- **WHEN** the user adds a bookmark in the English app and opens the file in the Turkish one
- **THEN** the bookmark is there, and the change of the language wrote nothing to the file
