# Retrospective

## As planned

- One command makes the 12 pictures from the real app with invented bookmarks, and a test finds a missing or an unused one.
- The access level of the site was applied before the pipeline reached the main branch.
- The owner read the site on the own computer and accepted it.

## Deviations

- Task 1.2: the first version was one long guide. The owner asked for the form that similar projects have, so it became an introduction, a quick start, one page for each topic, and help.
- Task 1.2: two readers without knowledge of the app found faults that no test found: a picture of a state that most users never see, a missing install step, and a wrong claim about a second import. The pages were corrected after each of them.
- Task 1.3: the addresses on GitLab ask for a sign-in, because the project is private. Their files and the release exist. A download without a session belongs to GitLab #11.
- Task 2.1: the setting also turned the hosted runners of GitLab on, and the runner of the group off for this project.
- Task 2.5 is new: the owner asked for `llms.txt`, so that an agent can find the product and read about it.
- Not tested: the export steps in a real Edge, and the pipeline on GitLab before the first merge request.

## To keep

- A comparison of each claim in a document with the code finds faults that a comparison of the names of the controls does not find.
- The search of a Docusaurus site uses the address `/search/`, so a document with the name `search.md` clashes with it. The build only warns.
