# Multi-room verification

## Automated regression coverage

`node --test tests/*.test.mjs`: 67 passing tests. New cases cover all four attachment walls, partial shared sections, independently sized branches, wall spacing and overlap rejection, connection positions and hinges, translated drag coordinates, traversal through shared doors, solid-wall/panel collision, transfers, malformed imports, legacy two-room migration, complete save-file round trips, and atomic Undo/Redo for adding/removing rooms.

`npm run build`, `npm run lint`, and `git diff --check` pass. Vite reports its existing large-bundle advisory.

## Localhost browser checks

Used a disposable design and inspected actual Floor plan and Overview canvas screenshots:

- Added four rooms, including an L-shaped branch and a shorter, offset room sharing part of a wall. Rejected an overlapping addition.
- Resized and renamed a room independently; checked its floor-area label.
- Moved a connecting door numerically, changed its hinge, and verified the opposite room shows the matching position.
- Dragged a connecting door; one Undo restored its original position and Redo restored the edit.
- Fixed a regression found during this check: automatic scrolling to opening settings interrupted canvas dragging. Repeated the cross-room door drag after removing that scroll; it completed without moving the viewport.
- Protected a room with attached children from removal. Removed a leaf room containing furniture and restored the full room, furniture and connection with Undo.
- Transferred coloured furniture to a third room, resized/rotated it, dragged it in a room with both X and Z offsets, rejected an out-of-bounds drag, and checked Undo/Redo.
- Checked leather-chair and sofa rendering and moved a multi-selection together.
- Measured a known 3 m room edge using the temporary ruler.
- Triggered PNG export successfully; the app reported “PNG download started.” Downloaded image contents were not inspected.
- Entered and exited walkthrough. The test browser blocked mouse-look; traversal and wall/panel collisions are covered by automated tests, not claimed as manual walkthrough verification.
- The test browser cancelled the native Save dialog. Save-file serialization, validation and round trips passed automated tests; native disk save/open remains unverified in this browser.
- Rechecked Overview/Floor plan framing after adding an 8 × 8 m fourth room. No application errors appeared in the browser console.

## Current boundaries

Rectangular, axis-aligned rooms attach in a tree with a common ceiling height. Connecting doors open into the added room; room removal requires removing its attached children first. Walls that are not explicitly connected must leave space for their separate wall thicknesses. The green/red pointer-placement preview is planned in `ROADMAP.md`.
