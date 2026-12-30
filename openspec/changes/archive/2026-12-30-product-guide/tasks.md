# Tasks

## 1. The guide

- [x] 1.1 Write the script that makes the pictures. Verify with `node --test` that every picture in the documents exists, that no picture is unused, and that the script writes all of them
- [x] 1.2 Write the pages for a user: introduction, quick start, installation, one page for each topic, troubleshooting, and FAQ. Verify with a script that each text in bold that names a control is a text of the English app, and with a fresh reader that the steps work from the start to the end
- [x] 1.3 Write `README.md` again with the pictures, the text for an agent, and the install by hand. Verify that all links work

## 2. The site

- [x] 2.1 Set the access level of the site to members only (in the Terraform repositories of the organization). Done when the owner applied it, and the API of GitLab shows it
- [x] 2.2 Add `site/` with the skill `dev-docs-site`, and the pipeline file. Verify that the build passes, that a broken link stops it, and that the pages look right in both themes and at 360 pixels
- [x] 2.3 Update `AGENTS.md`: the site, the command for the pictures, and the pictures as a step of a release. Verify that each named command runs as written
- [x] 2.4 The owner reads the pages and the site on the own computer. Done when the owner accepts them, and the issue records it
- [x] 2.5 Make `llms.txt`, the Markdown form of each page, and `robots.txt` in the build. Verify with `node --test` that `llms.txt` names each document, and in the build that each link of it works

## Workflow follow-up

- After the merge, check the live site: the start page and `search-index.json` must lead to the sign-in without a session, and a member must see the guide.
- Put the address of the site into its configuration and into `README.md`.
- After the merge, update the `Spec:` line of the issue, and close the issue.
