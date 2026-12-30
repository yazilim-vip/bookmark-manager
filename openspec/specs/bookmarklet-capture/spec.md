# bookmarklet-capture Specification

## Purpose

Brings the address and the title of an open web page into the app without a browser extension, and without a server that sees them.

## Requirements

### Requirement: Offer the button
The dialog for a new bookmark SHALL offer a button for the bookmarks bar, and say how to use it for the way in which the app runs.

#### Scenario: The app runs over http
- **WHEN** the app is open at `http://localhost:8080` and the user opens the dialog
- **THEN** the button holds the code that opens this address, and the text says that one click opens the app

#### Scenario: The app was opened as a file
- **WHEN** the app was opened with a double click and the user opens the dialog
- **THEN** the button holds the code that copies, and the text says to paste in the app

#### Scenario: A click on the button in the app
- **WHEN** the user clicks the button in the dialog instead of dragging it
- **THEN** no code runs, the dialog keeps its content, and the app says to drag the button to the bookmarks bar

### Requirement: Open the app with the page
Over `http` or `https`, the button SHALL open the app in a new tab with the filled dialog. No server SHALL receive the address or the title of the page.

#### Scenario: Save the open page
- **WHEN** the user clicks the button on the page `https://example.com/guide` with the title `Guide "A & B"`
- **THEN** the app opens the dialog with this address and this title, and the file is unchanged until the user saves

#### Scenario: No request holds the page
- **WHEN** the app opens in this way
- **THEN** no request of the browser holds the address or the title, and the address bar of the app does not show them any more

#### Scenario: The folder is not open yet
- **WHEN** Chrome asks for the permission of the folder first
- **THEN** the filled dialog opens after the folder is open

#### Scenario: Data that is not a web address
- **WHEN** a page opens the app with `javascript:alert(1)` or with broken data
- **THEN** no dialog opens, nothing is saved, and the app works as usual

### Requirement: Copy the page
For an app that was opened as a file, the button SHALL copy the title and the address, and say on the page if it worked.

#### Scenario: Copy the open page
- **WHEN** the user clicks the button on a page
- **THEN** the clipboard holds the title and the address in two lines, and a note on the page says to paste them in the app

#### Scenario: A page without https
- **WHEN** the user clicks the button on a page with `http`
- **THEN** the copy works too

#### Scenario: The copy fails
- **WHEN** the browser refuses the copy
- **THEN** the note says so, and that the user can copy the address from the address bar

### Requirement: Paste a page
The app SHALL open the filled dialog when the user pastes a web address, with or without a title in the line before it.

#### Scenario: Paste the copy of the button
- **WHEN** the user pastes the two lines, and no text field has the focus
- **THEN** the dialog opens with the title and the address, and the open folder is suggested

#### Scenario: Paste only an address
- **WHEN** the user pastes `https://example.com/guide`
- **THEN** the dialog opens with the address, and the focus is on the empty title

#### Scenario: Paste into the address field
- **WHEN** the user pastes the two lines into the address field of the dialog
- **THEN** the address and the title are in their fields, and a title that the user typed stays

#### Scenario: Paste in a text field
- **WHEN** the user pastes into the search or into the form
- **THEN** the text goes into that field, and no dialog opens

#### Scenario: Paste something else
- **WHEN** the user pastes text without a web address
- **THEN** no dialog opens, and the app says that the text holds no web address

#### Scenario: The app can only read
- **WHEN** the app has no permission to write and the user pastes an address
- **THEN** no dialog opens, and the notice about the permission stays
