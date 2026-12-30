# Design

## Context

See `proposal.md` for the reason. The page tests start the real app in headless Chrome with a folder in memory. The skill `dev-docs-site` holds the shared files of each documentation site of yazilim.vip: Docusaurus over plain Markdown, on GitLab Pages.

## Goals / Non-Goals

**Goals:**

- The documents are readable on GitLab without the site.

**Non-Goals:**

- A site that shows the specs. A user does not need them, and they stay in the repository.

## Decisions

### Make the pictures with the start of the page tests

A script uses the same start of Chrome as the page tests, puts invented bookmarks into the folder in memory, does the steps, and writes the pictures. The app needs no change for it. Real bookmarks can never get into a picture, because the script knows no other folder.

The dialog of Chrome that asks for a folder is not part of the page, so no picture shows it. The guide describes it in words.

### Follow the order of similar projects

The documentation of linkding, Karakeep, Linkwarden, wallabag, Joplin, and Actual Budget was compared on 2026-12-30. They share one order: an introduction, the first steps with the installation, one short page for each topic, help, and the part for developers. This project takes the same order, so a reader finds a page where they expect it. One long guide was the first version. It hid the quick start, and a reader could not link to a topic.

### Keep the pictures in the repository

The pictures stand beside the documents, so `README.md` shows them on GitLab. The script writes each picture at a fixed size, and `AGENTS.md` names the command after which a change of the app shows up.

### Make the files for agents in the build

The site follows https://llmstxt.org, version 2.1: `llms.txt` at the root, each page as Markdown, and links to both in the head of each page. A small plugin of this project makes them from the documents after each build, so they cannot get old. A public plugin was rejected, because it is one more package for about 80 lines. The links in `llms.txt` are relative, so they need no address of the site.

### Keep the pipeline in this repository

The other projects of yazilim.vip keep the pipeline in a private catalog. This project will be public, and a person outside of the group could then not run it. So the project holds its own pipeline file. It builds the site on each merge request, and publishes it on each push to the main branch.

### Close the site before the first publication

The access level of the site is set to members only, and applied, before the pipeline reaches the main branch. After the first publication, a request without a session must lead to the sign-in.

## Risks / Trade-offs

- [A picture shows an old state of the app] → The steps of a release in `AGENTS.md` say to make the pictures again.
- [The site has about 1400 npm packages at build time] → They come from a lockfile, no package runs an install script, and none of them is in the app.
- [The address of the site is known only after the first publication] → The configuration gets it in a second small merge request.
