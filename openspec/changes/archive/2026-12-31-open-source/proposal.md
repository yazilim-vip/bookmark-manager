Issue: GitLab #11

# Proposal

## Why

The owner wants to publish the project as open source. Most people and agents look for open projects on GitHub, and most of them have an account there. The project is still private, so no link outside of it breaks when it moves now.

## What Changes

- The project moves to `github.com/yazilim-vip/bookmark-manager`, and is public there. The project on GitLab becomes a private archive.
- The new repository starts with one commit. The commits, the issues, and the merge requests on GitLab stay private.
- The project gets the MIT license, a `CONTRIBUTING.md`, and a way to report a security problem.
- The checks of the app run for each pull request, and one command of the owner makes a release.
- The documentation site moves to GitHub Pages, and everyone can open it.
- The text for an agent, the steps to install, and each link name GitHub, and work without an account.

Out of scope:

- A container image of our own, an announcement, and a domain of its own for the site.
- A copy that stays in step on both hosts.
- A change of what the app does.

## Capabilities

### New Capabilities

- `contributing`: let a person outside of the project use the code, propose a change, and trust a release.

### Modified Capabilities

- `packaging`: the download and the steps are on GitHub, without an account.
- `product-guide`: the site is open to everyone.

## Impact

- This repository: the license, the texts for contributors, the workflows, the addresses, and the configuration of the site. `.gitlab-ci.yml` goes away.
- The Terraform repositories of the organization: the new repository, the protection of its main branch, and its site, and the archive on GitLab. The owner applies them.
