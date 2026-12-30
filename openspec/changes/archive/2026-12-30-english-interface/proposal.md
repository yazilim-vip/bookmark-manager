Issue: GitLab #12
Depends on: GitLab #8

# Proposal

## Why

Every text of the app is Turkish. The project will be public, and its documents are in English, so a person who does not read Turkish cannot use the app.

## What Changes

- The app shows its texts in English or in Turkish. It takes the language of the browser at the first start.
- The user can choose the other language in the app, and the app remembers the choice.
- The sort by name and the dates follow the language.

Out of scope:

- A third language.
- A translation of the documents. They stay in English.
- The rules for the agent in the folder of the user. They are in English already.

## Capabilities

### New Capabilities

- `interface-language`: show the app in the language of the user.

### Modified Capabilities

- `browse-and-search`: the order by name follows the language of the app, and not always the Turkish alphabet.

## Impact

- This repository: the English texts, the choice of the language, tests, and the version 0.3.0.
- No change of the file format, no dependency at run time, and no deployment.
