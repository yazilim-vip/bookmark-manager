# Spec Delta

## MODIFIED Requirements

### Requirement: Sort the list
The user SHALL be able to sort the bookmarks of each folder by name or by the newest. The app SHALL start with the names, in the order of the alphabet of its language.

#### Scenario: The newest first
- **WHEN** the user sorts by the newest
- **THEN** each folder shows its newest bookmark first, and a bookmark without a time stands last

#### Scenario: The order by name
- **WHEN** a folder holds `Çay`, `Cuma`, and `Dal`
- **THEN** the Turkish app shows `Cuma`, `Çay`, `Dal`, and the English app shows `Çay`, `Cuma`, `Dal`
