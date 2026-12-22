# Project verification workflow

For every feature or fix, and whenever working on a new commit in this project:

- Start or reuse the localhost development server. Inspect the app through available browser tools, including actual screenshots of the 3D canvas; automated unit tests alone are not a visual check.
- Exercise affected controls and relevant existing workflows: placement and collision rejection, resizing, rotation, colours, selection, both rooms and transfers, saving/loading, Undo/Redo, camera modes, and image export as applicable.
- Use disposable test designs and preserve existing user designs. Inspect browser console errors and fix reproducible application issues.
- Run `node --test tests/*.test.mjs`, `npm run build`, `npm run lint`, and `git diff --check` before committing implementation changes. Add meaningful regression coverage for bugs fixed.
- After a new commit, verify that it contains the checked changes and the working tree has no unexpected changes. Repeat affected browser checks if the committed code differs from what was tested. Fix failures and retest before pushing when a push is authorized.
- Report what was visually checked, which automated checks passed, and anything blocked or not verified. Never describe automated checks as browser testing.

This is a workflow for active project work, not an unattended background watcher. Do not create scheduled monitoring unless requested.
