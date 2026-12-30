# Retrospective

## As planned

- The license, the texts for contributors, the new addresses, and the three workflows.
- The scan found no secret. A comparison with the real bookmarks of the owner found no address and no title in the files.
- A fresh reader followed `CONTRIBUTING.md` on a fresh clone, changed one label, and all 287 tests passed.

## Deviations

- Task 2.1: the tests ran on Linux for the first time, and two failed there. One test now writes again after the question of the browser, and the page tests use one font on Linux.
- Task 2.2: the workflow publishes no site from a private repository, because GitHub offers none on the free plan.
- Task 2.3: the release also stops when its tag exists without a release, because the tag could name another commit.
- Task 1.1: the fresh reader missed three rules. `CONTRIBUTING.md` now names the pictures, the texts in two languages, and who changes the changelog.

## To keep

- Run page tests on Linux before the first public workflow. The focus after a question of the browser and the width of the system font differ there.
