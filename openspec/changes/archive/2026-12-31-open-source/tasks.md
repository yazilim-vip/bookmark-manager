# Tasks

## 1. The content

- [x] 1.1 Add the MIT license, `CONTRIBUTING.md`, `SECURITY.md`, and `CHANGELOG.md` with the three versions. Verify with a fresh reader on a fresh clone that the app opens and all checks run
- [x] 1.2 Take the private names out of `AGENTS.md`, `openspec/`, and the comments, and write the old issue numbers as `GitLab #N`. Verify with a search that no file names a private repository, an email address, or a person outside of the license
- [x] 1.3 Name GitHub in the README, the documents, `app/INSTALL.md`, `llms.txt`, and the tests. Verify that the tests pass and that no file except the archive notes names GitLab

## 2. The automation

- [x] 2.1 Add the workflow for pull requests: all tests and the build of the site. Verify with a syntax check of the workflow, and that the tests find Chrome through the variable `CHROME`
- [x] 2.2 Add the workflow for the site, with the path of the project. Verify with a local build that each page, picture, and link of `llms.txt` works below that path
- [x] 2.3 Add the workflow for a release. Verify its script locally: the package holds only `app`, the notes are those of the version, and a version that exists stops it
- [x] 2.4 Remove `.gitlab-ci.yml`

## 3. The check before the move

- [x] 3.1 Scan all files for secrets and for real bookmarks. Verify that a secret scanner finds nothing, and that no address of the owner's own bookmarks is in a file
- [x] 3.2 Prepare the Terraform change for the private repository in the Terraform repositories of the organization. Verify with `terraform validate`

## Workflow follow-up

- The owner applies the private repository. Push the files as one commit, with the private address of GitHub as the author.
- Run the checks there, and scan that one commit. The owner looks at the repository.
- The owner applies the opening: public, the site, the protected main branch, and private reports of security problems.
- The owner starts the release `v0.3.0`. Compare the package with the main branch.
- Without an account: open the site, download the package, and let a fresh agent install the app with only the text for the user.
- The owner applies the archive on GitLab: read-only, the site off, and the new address in the description. Close the issue before it.
