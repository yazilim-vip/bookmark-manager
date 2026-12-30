# browse-and-search Specification

## Purpose

Lets a person find a bookmark again, by its folder or by a word in it, while an agent can change the bookmarks at any time.

## Requirements

### Requirement: Browse by folder
The app SHALL show the folders as a tree with the number of bookmarks in each one. A folder SHALL also show and count the bookmarks of the folders in it. The app SHALL start with all bookmarks.

#### Scenario: A folder with folders in it
- **WHEN** `Work` holds 2 bookmarks, the folder `CI/CD` in it holds 3, and the user selects `Work`
- **THEN** the list shows 5 bookmarks, those of `CI/CD` under the name of that folder, and the count of `Work` is 5

#### Scenario: Close and open a part of the tree
- **WHEN** the user closes the folder `Work` in the tree
- **THEN** the folders in it are hidden, and the list does not change

#### Scenario: An empty folder
- **WHEN** the user selects a folder without a bookmark
- **THEN** the app says that the folder is empty

#### Scenario: Bookmarks without a folder
- **WHEN** the file holds folders and also bookmarks without a folder
- **THEN** the tree has an entry that shows only the bookmarks without a folder

#### Scenario: Two folders with the same name
- **WHEN** `Work` and `Home` each hold a folder `Tools`
- **THEN** each `Tools` shows only its own bookmarks, and the list shows the path of the folder

### Requirement: Open a bookmark
The title and the tile of a bookmark SHALL be a link that opens the address in a new tab. The opened site SHALL get no access to the app.

#### Scenario: Open a site
- **WHEN** the user clicks the title of a bookmark
- **THEN** the site opens in a new tab, and the app keeps its folder and its search

### Requirement: Search in every folder
The search SHALL look in every folder, at the title, the address, the tags, the folder names, and the note. A bookmark SHALL match when it holds every word of the search, in any field. A deleted bookmark SHALL NOT match.

#### Scenario: Words in different fields
- **WHEN** a bookmark has the title `Pipelines` and the tag `deploy`, and the user searches for `deploy pipe`
- **THEN** the list shows that bookmark

#### Scenario: Search while a folder is open
- **WHEN** the user searches while the folder `Home` is open
- **THEN** the list also shows matches of other folders, with the number of results

#### Scenario: End of the search
- **WHEN** the user clears the search
- **THEN** the app shows the folder that was open before

#### Scenario: Nothing found
- **WHEN** no bookmark matches
- **THEN** the app says so, and it says that it looked in every folder

#### Scenario: Special characters
- **WHEN** the user searches for `c++ (draft)`
- **THEN** the app looks for these characters as plain text

### Requirement: Turkish letters
The search SHALL ignore upper and lower case, and the difference between a Turkish letter and its plain form.

#### Scenario: Typed without Turkish letters
- **WHEN** a title is `İş Başvurusu` and the user searches for `is basvurusu`
- **THEN** the list shows that bookmark

#### Scenario: Typed with Turkish letters
- **WHEN** a title is `ISTANBUL Ulasim` and the user searches for `ıstanbul ulaşım`
- **THEN** the list shows that bookmark

### Requirement: Sort the list
The user SHALL be able to sort the bookmarks of each folder by name or by the newest. The app SHALL start with the names, in the order of the alphabet of its language.

#### Scenario: The newest first
- **WHEN** the user sorts by the newest
- **THEN** each folder shows its newest bookmark first, and a bookmark without a time stands last

#### Scenario: The order by name
- **WHEN** a folder holds `Çay`, `Cuma`, and `Dal`
- **THEN** the Turkish app shows `Cuma`, `Çay`, `Dal`, and the English app shows `Çay`, `Cuma`, `Dal`

### Requirement: A change by an agent keeps the view
When the file changes, the app SHALL keep the open folder, the search, the sort order, the place in the list, and the focus.

#### Scenario: An agent adds a bookmark during a search
- **WHEN** the user searches for `deploy`, and an agent adds a bookmark with that word
- **THEN** the new bookmark appears in the results, and the search keeps its text and the focus

#### Scenario: An agent moves the focused bookmark
- **WHEN** the focus is on a bookmark that an agent moves out of the open folder
- **THEN** the focus goes to a bookmark that is still in the list

#### Scenario: The open folder is gone
- **WHEN** an agent renames the folder that is open
- **THEN** the app shows the nearest folder above it that still exists, or all bookmarks

### Requirement: Use the keyboard
The user SHALL be able to reach each folder, the search, and each bookmark without a mouse. The list SHALL be one stop of the Tab key.

#### Scenario: Find and open
- **WHEN** the user presses `/`, types a word, and presses Enter
- **THEN** the first result opens in a new tab

#### Scenario: Enter without a result
- **WHEN** the search has no result and the user presses Enter
- **THEN** nothing opens

#### Scenario: Move through the list
- **WHEN** the focus is in the search and the user presses the down arrow twice
- **THEN** the focus is on the second bookmark, and it is visible

#### Scenario: Leave the search
- **WHEN** the user presses Escape during a search
- **THEN** the search is empty and has the focus

### Requirement: Narrow screens
On a screen of 640 pixels or less, the folders SHALL open from a button that names the open folder. Nothing SHALL scroll sideways at 360 pixels.

#### Scenario: Choose a folder on a narrow screen
- **WHEN** the user opens the folders from the button and selects one
- **THEN** the folders close, the list shows the folder, and the button has its name and the focus

#### Scenario: Close the folders
- **WHEN** the folders are open and the user presses Escape
- **THEN** they close, and the focus returns to the button

### Requirement: Many bookmarks
With 5000 bookmarks in 100 folders, the app SHALL show the result of a typed letter within 200 milliseconds and the first view within 1 second, on the computer of the developer.

#### Scenario: Type in the search
- **WHEN** the file holds 5000 bookmarks and the user types a word
- **THEN** after each letter the list shows the result within 200 milliseconds
