# product-guide Specification

## Purpose

Lets a person who does not know the product understand it, install it, and use it, with pictures that match the app.

## Requirements

### Requirement: Start from the README
`README.md` SHALL say what the product is, who it is for, what it needs, and how to start with an agent. The text for an agent SHALL stand alone, with nothing directly after it that a person could copy with it by mistake.

#### Scenario: The first visit
- **WHEN** a person opens the project page for the first time
- **THEN** the page shows a picture of the app, the text for an agent ready to copy, and a link to the other ways to install

### Requirement: Pages in the usual order
The documents for a user SHALL have an introduction, a quick start, an installation page, one page for each topic, troubleshooting, and a FAQ. The site SHALL show them in this order, and the documents for a developer after them.

#### Scenario: The quick start
- **WHEN** a person without the app follows the quick start from its start to its end
- **THEN** the person has the app open, with a chosen folder and imported bookmarks, without a step from another page

### Requirement: Guide with a picture for each step
The pages for a user SHALL lead through the choice of a folder, the import, the search, the edit, the undo, the save of the open page, and the work with an agent. Each of these steps SHALL have a picture with an alternative text.

#### Scenario: Follow the guide
- **WHEN** a person with the installed app follows the pages for a user
- **THEN** each named button and text exists in the English app with the same words

### Requirement: Pictures from the real app
One command SHALL make every picture again, from the app of this repository and with invented bookmarks only.

#### Scenario: Make the pictures again
- **WHEN** a developer runs the command
- **THEN** each picture that the documents show is written again, and no picture is left that no document shows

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

### Requirement: Readable for an agent
The site SHALL have an `llms.txt` that says what the product is, where the steps to install it are, and which pages exist. Each page SHALL also exist as Markdown, and its HTML SHALL link to that form and to `llms.txt`.

#### Scenario: An agent finds the pages
- **WHEN** an agent reads `llms.txt` of the site
- **THEN** it finds the address of the install steps and a link to the Markdown form of each document, with one sentence about it
