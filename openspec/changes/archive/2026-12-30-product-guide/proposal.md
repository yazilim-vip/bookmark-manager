Issue: GitLab #10
Depends on: GitLab #8, GitLab #12

# Proposal

## Why

A person who opens the project for the first time sees no picture of the product, and no text that leads through it. The project will be public, so this text must stand alone.

## What Changes

- `README.md` says what the product is, who it is for, and how to start, with screenshots.
- New pages for a user, in the order that the documentation of similar open source apps has: an introduction, a quick start, the installation, one page for each topic with screenshots, troubleshooting, and a FAQ.
- One command makes all screenshots again from the real app with invented bookmarks.
- A documentation site on GitLab Pages shows the guide, the install, and the other documents. Only members of the project can open it, until the project is public.
- The site has `llms.txt` and a plain Markdown form of each page, so that an agent can find the product, read about it, and install it.

Out of scope:

- A video, a domain of its own for the site, and a Turkish translation of the documents.
- The step that opens the project and the site to the public: `GitLab #11`.
- The tests of the app in a pipeline.

## Capabilities

### New Capabilities

- `product-guide`: explain the product to a person who does not know it, with pictures that match the app.

### Modified Capabilities

None.

## Impact

- This repository: `README.md`, the guide, the pictures, the script for them, the folder `site/`, and a pipeline that builds the site.
- The Terraform repositories of the organization: the access level of the site. The owner applies it.
- No change of the app, and no dependency of the app. The site has npm packages of its own, and they never reach the `app` folder.
