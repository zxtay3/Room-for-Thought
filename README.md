# Room for Thought

Imagine your space, then step inside. Room for Thought is a personal 3D room-planning prototype built with React, TypeScript, Three.js, React Three Fiber, and Drei.

## Features

- Adjustable rectangular room dimensions and cutaway walls.
- Editable room names with Undo/Redo and saved metadata; floor-plan labels show each room’s name and current area, including in PNG exports.
- A two-room prototype: add an aligned adjacent room with one shared wall and a connecting doorway, and walk between them.
- Left/right door hinge selection, saved per door and undoable; the panel and swing guide mirror together. Older doors default to a left hinge.
- Door swing clearance guides and placement checks for the fixed inward 90° swing; existing blocked designs load with a warning.
- Multiple doors and windows on any of the four walls, with wall, size, and position controls.
- A six-item furniture catalogue with a table, basic chair, sofa, bed, wardrobe, and textured leather dining chair.
- Per-item width, depth, and height controls for tables, basic chairs, sofas, beds, and wardrobes, with collision checks, saving, and undo. Leather dining chairs retain their source-model size.
- Furniture selection, dragging, rotation, duplication, and deletion.
- Shift-click or sidebar checkboxes select multiple items in one room; drag any selected item to move them together with atomic collision checks and Undo.
- Optional 10 cm, 25 cm, or 50 cm grid snapping while dragging, with a matching floor grid.
- Room-boundary and furniture-overlap checks, with valid/invalid drag previews.
- A temporary two-point distance ruler in Floor plan, with live preview and metre readings.
- Four-wall clearances for selected furniture, with dimension lines and live drag labels in floor-plan view.
- Perspective overview, orthographic floor plan, and eye-level walkthrough views. The floor plan shows only the usable interior floor, with an outline marking its placement boundary.
- Per-item colour presets and custom colours for generated furniture, with reset, saving, and undo; leather chair textures are preserved.
- Colour presets, custom finishes, and adjustable lighting and shadows.
- Snapshot-based undo and redo, with up to 50 edits.
- PNG export of the current Overview or Floor plan, without measurement overlays, grid guides, or selection highlights.
- Named design alternatives, duplication, and switching.
- JSON file saving and opening, alongside a browser-local design library.

## Run locally

Install a current Node.js LTS release compatible with the dependencies in `package-lock.json`, including npm. Then:

```bash
git clone https://github.com/zxtay3/Room-for-Thought.git
cd Room-for-Thought
npm ci
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`. If the development server is already running, use that instance rather than starting another.

```bash
npm run build    # Type-check and build into dist/
npm run lint     # Run ESLint
node --test tests/*.test.mjs # Regression checks
npm run preview  # Serve the built app locally, after building
```

## Controls

| Action | Control |
| --- | --- |
| Add furniture | Choose **Add to room** on a catalogue card |
| Select furniture | Click an item or use the selection dropdown |
| Move furniture | Drag it, or adjust its X/Z sliders |
| Snap while dragging | Enable **Snap to grid** in the room toolbar and choose a spacing |
| Rotate furniture | Use the rotation slider |
| Duplicate/delete | Use the selected-furniture buttons |
| Orbit in Overview | Drag empty space |
| Zoom | Scroll over the room |
| Floor plan | Choose **Floor plan**; drag empty floor to pan |
| Walkthrough | From Overview, choose **Enter walkthrough**; use WASD/arrows to move and the mouse to look |
| Release walkthrough mouse | Press **Esc**; use **Resume mouse-look** to continue |
| Return to editing | Choose **Overview** or **Floor plan** |
| Cancel furniture dragging | Press **Esc** |
| Undo/redo | Toolbar buttons, or Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z; Ctrl/Cmd+Y also redoes |

A green drag footprint indicates valid placement; red indicates an overlap or room-boundary violation. Invalid drops leave the original item in place. View changes do not modify the saved layout.

Snapping rounds the furniture footprint centre on X/Z before collision checks. It works in Overview and Floor plan; existing items do not move when enabled. Position sliders remain free for fine adjustments. Grid settings are session-only editor preferences and are not stored in design files.

Wall clearances measure the rotated rectangular footprint against the room’s left, right, back, and front boundaries, including openings. They do not measure gaps to other furniture or detailed model surfaces. All four lines appear for a selected item in Floor plan; the side panel shows placed-item values in any view. Negative preview values indicate an item outside the room.

Exact numeric inputs sit beside the furniture dimension, position, and rotation sliders. Enter or leaving a field validates and applies one undoable edit; Escape cancels. Invalid numbers, unsupported sizes, overlaps, and wall crossings leave the item unchanged. Numeric entries are not rounded to slider steps or the snapping grid.

Dimension sliders resize the selected table, basic chair, sofa, bed, or wardrobe around its existing centre. Resizes that overlap furniture or cross the room boundary are rejected. Chair seat height scales with total height. Duplicates retain custom dimensions; older saves use the catalogue defaults.

Select generated furniture to choose a preset or custom colour under **Furniture colour & dimensions**. Colour changes affect table/chair surfaces, sofa upholstery, bed bedding, or wardrobe doors; supporting materials retain their original finish. **Reset furniture colour** restores the original materials, including the sofa’s two-tone upholstery. Picker changes are grouped until you leave the control; Undo restores the previous colour. Duplicates, room transfers, design alternatives, JSON saves, and image exports retain colours. Older saves use the original defaults. Generated furniture uses a blue footprint outline for selection so its colour stays visible. The leather dining chair keeps its original textures and selection behaviour.

## Export an image

Choose **Export image** above the room in Overview or Floor plan. The PNG uses the current camera, cutaway setting, lighting, and canvas resolution. It captures placed furniture with its normal materials, excluding selection highlights, drag previews, measurement overlays, grid guides, and editor controls. Floor-plan boundary outlines remain visible. Your selection, grid preference, design data, and undo history are preserved. Export is disabled in walkthrough. This downloads a picture; use JSON saving to keep an editable design.

Use **Add to wall** before adding an opening, or its **Wall** selector to relocate it. Positions are measured along that wall; front/back use room width and left/right use room length. Invalid wall changes are rejected. Opening overlap checks apply within each wall; door swings are checked against furniture in room coordinates. Older files retain their back-wall openings.

Hinge sides are named from inside the room facing the selected wall. A hinge change is rejected if its new swing would overlap furniture.

Door clearance uses a polygon sampled from the door panel’s closed-to-90° sweep, including panel thickness. Blue shading marks the reserved area; red/pink indicates placed furniture blocking it. Guide colours adapt to the floor brightness, with a contrasting outline. Moving, resizing, rotating, adding, or duplicating furniture checks the area, as do door and room-dimension edits. Old designs remain loadable and saveable with warnings so conflicts can be repaired. The guide is an approximate footprint check, not a building-code or accessibility assessment. PNG export omits these guides.

## Two adjacent rooms

Choose **Add adjacent room** above the viewport. Room 2 is placed to the right of Room 1, with a single shared wall and a centred 1 m doorway opening into Room 2. Existing openings on Room 1’s right wall must be moved or removed first. The two-room view initially opens in Floor plan.

Use **Editing room** or click the other room to select which room the sidebar edits. Each room has its own width, furniture, finishes, and exterior openings. Furniture coordinates, snapping, wall measurements, and collision checks stay local to its room. Shared depth and ceiling height are locked while connected in this first version. The shared wall is reserved for the connecting door. Click its panel/frame in Overview, its brown doorway marker in Floor plan, or choose it in the left **Doors & windows → Selected opening** menu. Clicking any door selects its owning room, turns its panel/frame blue, opens the left **Doors & windows** settings, and synchronises the wall selector. Floor plan has brown door markers and cyan window markers. Drag any door/window panel or frame in Overview, or its marker in Floor plan, to move it along its wall. Grab offsets are preserved, optional grid snapping applies, invalid drops are cancelled, and Escape cancels a drag. Window height remains controlled by its sidebar slider. Each completed drag is one undo step. The connecting door uses the same settings panel; its position is editable while its wall, size, and hinge remain fixed in this prototype. Move it along the shared wall using its position slider or exact input; width remains 1 m. Clearance checks reject blocked positions. Movement is saved and undoable, and walkthrough follows the new opening.

Enter walkthrough from Overview and walk through the shared doorway. The viewer respects the doorway frame, open door panel, furniture, solid shared-wall sections, and outer boundary. Dragging keeps furniture in its owning room. To transfer it, select an item and use **Move to Room 1/2** beside the furniture controls. The editor searches for a free destination position, preserving the item’s ID, dimensions, and rotation and checking walls, furniture, and door swings. It selects the destination room and item after success. If no position is found, neither room changes. Transfers save normally and undo in one step; they do not simulate carrying furniture through the doorway. **Remove room 2** removes its contents as one undoable edit. JSON files, design alternatives, and history include both rooms; old single-room files still load. PNG export includes the whole visible layout.

## Saving designs

Use the design controls to name, duplicate, and switch between alternatives. **Save** writes a JSON design file. In browsers supporting the File System Access API, the first save chooses a file and later saves update that same file during the session. Reopening the app may require selecting the file again. **Open** imports a saved design.

File-picker support varies by browser; a desktop Chromium-based browser is recommended for saving to the same file. Browser-local designs belong to that browser and can disappear if its site data is cleared, so keep JSON copies of designs you want to retain.

## Project structure

- `src/App.tsx`: editor state, layout, and editing actions.
- `src/components/`: catalogue and design-management controls.
- `src/scene/`: room geometry, furniture, lighting, cameras, and interaction.
- `src/lib/`: placement checks, history, storage, and shared definitions.
- `public/models/`: locally served furniture assets and source information.

## Model credits

The leather dining chair uses [Dining Chair 02 from Poly Haven](https://polyhaven.com/a/dining_chair_02), created by **James Ray Cock**, provided under **CC0**. The local glTF asset and textures are in `public/models/polyhaven-dining-chair-02/`; see its `SOURCE.txt` for source details.

Its catalogue dimensions are approximately **43.4 × 57.6 × 97.3 cm** (width × depth × height), based on the source model scale, not a verified retail product specification. The table, basic chair, sofa, bed, and wardrobe are generated from geometry in the application. Sofa, bed, and wardrobe parts scale together to stay within their rectangular collision footprint; wardrobe doors remain closed and do not reserve opening clearance. Catalogue illustrations are schematic previews.

## Prototype limitations

The layout is limited to one room or two aligned rectangular rooms, rather than arbitrary whole-house floor plans. Collision checks use furniture footprints, not detailed model surfaces. Walkthrough can cross the shared connecting doorway; exterior doorways remain solid boundaries. Placement searches sample candidate positions and may not find every possible fit. There is no account system or cloud design synchronisation.

## Moving a selection together

Shift-click furniture to toggle it in the current room’s selection, or use the **Group selection** checkboxes. Drag any selected item to translate the whole selection, keeping each item’s spacing, rotation, dimensions, and colour. Clicking an unselected item selects it alone; use **Clear selection** or click empty space to deselect. Switching rooms clears the selection.

Snapping applies to the dragged item’s centre and uses the same movement for all selected items, preserving their spacing. Every final footprint is checked against walls, unselected furniture, and door swings. If any item is blocked, the whole drop is cancelled. Escape cancels a drag. One completed group move is one Undo/Redo step; saved designs store the resulting positions normally. Selection itself is temporary editor state. Resize, rotate, colour, duplicate, delete, and room transfer controls require a single selected item in this first version.

## Room names and floor areas

Edit **Room name** under **Room dimensions**. Enter or leaving the field commits one rename; Escape restores the current name. Names are trimmed and limited to 40 characters; an empty name falls back to Room 1 or Room 2. Old design files use those defaults. Names are saved independently for both rooms and used by the room selector, opening settings, and furniture-transfer controls. Floor-plan labels show the name and width × length area to one decimal place in square metres. Labels update when dimensions change and remain in floor-plan image exports.

## Measure a distance

In **Floor plan**, choose **Measure distance**, click a starting point, then click an ending point. The dashed preview becomes a solid line with the straight-line distance in metres. The next click starts another measurement. Scroll to zoom; the measured distance remains in world units. Choose **Exit measurement**, press Escape, or switch to Overview to return to editing.

The ruler uses the clicked points projected onto the floor plane. It does not snap to furniture edges or the editor grid. While measuring, canvas clicks do not select, drag, or pan furniture/openings. Measurements are temporary, do not affect saved designs or Undo/Redo, and are excluded from exported images. Changing rooms or room dimensions clears the current measurement.
