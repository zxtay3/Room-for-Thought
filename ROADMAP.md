# Planned improvements

## Next room-placement improvement: floor-plan preview

Implement after the multi-room attachment, shared-door, saving and Undo foundation has passed regression and visual checks, before adding complex room shapes or importing floor plans. This is the user's preferred next step for room placement; no calendar deadline is assigned.

- Add room enters a placement mode in Floor plan with a default-sized translucent room.
- Move the preview around the plan. Snap it to a nearby existing wall and use the same attachment, shared-wall, doorway and overlap validation as the current room controls.
- Green means the room and connecting doorway can be placed; red means invalid, with a short reason. An invalid preview never changes the design.
- Click to place the room and connection as one Undo action. Escape cancels without changing the design or save state.
- Select the placed room and resize it with the existing room width and length controls. Keep attachment and collision checks active.
- Test pointer placement, invalid positions, zoom/pan, cancellation, saving/loading, Undo/Redo, and the appearance of both colours in the actual browser.

The current release uses explicit attachment-wall, dimensions and alignment controls. The preview is planned, not implemented.
