# LUMEN interface refinement — workspace audit and operator workflow

**Base:** `ui/console-refinement`  
**Working branch:** `work/full-engine-audit-and-hardening`  
**Design contract:** `docs/PRODUCT_VISION.md`

## Direction

The target is a purpose-built lighting console, not a generic dark SaaS dashboard. Keep the existing black / white / blue identity, but replace decorative glow and nested rounded cards with a precise hierarchy: stable top navigation, compact context/status bars, dense work surfaces, aligned tables, consistent encoders, and restrained active-state colour.

The latest stylesheet pass establishes shared surface, border, typography, focus, selection, spacing and control tokens across the existing workspaces. It intentionally does not replace the React application or invent functionality disconnected from engine state.

## Global shell

### Keep
- Persistent workspace navigation and the always-visible Grand Master.
- Show import/export/save and fullscreen capability.
- The command entry and keyboard keypad, because they support console-style operation.
- Clear selection and programmer state.

### Improve next
- Replace the hard-coded “LIVE SESSION / SESSION 01” header copy with actual show/session metadata from the loaded show model.
- Group save, import and export under a compact Show/File menu; keep Save and dirty/unsaved state visible.
- Add a compact transport/bridge health indicator with explicit states: simulation, disconnected, connected, armed, blackout and fault. Do not equate bridge connection with physical DMX confirmation.
- Show the current workspace and selected fixture count consistently.
- Add shortcut hints to high-frequency actions and make keyboard focus visible.

### Remove or reduce
- Decorative glow on ordinary buttons and panels; reserve blue for active, selected, focused and keyboard-target states.
- Large rounded nested containers and repeated panel borders.
- Redundant workspace subtitles where the panel title already makes the function clear.
- Any status label that reports a hardware state not established by the transport.

## PATCH

### Keep
Fixture library, fixture builder, patch table/grid, group assignment, profile import/export, MVR import/export and address editing.

### Add
1. Searchable fixture-library categories and recent/favourite personalities.
2. A compact patch summary: fixture count, universe count, used slots, free slots and overlap count.
3. Per-fixture personality evidence state: verified against exact manufacturer/model/mode, user-confirmed but unverified, or incomplete.
4. Inline channel map preview and a clear “visual only / physical output blocked” state for unresolved profiles.
5. Multi-select operations for universe, address offset, group and personality replacement, each with collision preview.
6. A quick “locate fixture” action that identifies a selected fixture in the visualizer without changing its live output.

### Move / reduce
- Keep deep profile editing in the Fixture Builder, not in the everyday patch table.
- Keep diagnostics and patch integrity detail in a collapsible inspector, not as a separate patch-audit workspace.
- Do not show ambiguous channel guesses as verified personality data.

## LIVE

### Keep
Fixture groups, fixture selection, programmer, colour wheel, position, beam/movement attributes, palettes, presets, scene actions and command entry.

### Add
1. A clear attribute-family switcher: Intensity, Position, Colour, Beam, Gobo, Control and Custom.
2. Context-aware encoders that display the actual mapped attribute, value range, coarse/fine resolution and raw DMX value where useful.
3. A programmer sheet listing only changed attributes, with per-attribute clear and global clear.
4. A compact selection summary showing fixture count, mixed values and profile compatibility.
5. Direct store/update preset actions from current programmer values.
6. Keyboard nudging and fine/coarse encoder adjustment.

### Move / reduce
- Keep phaser construction in EFFECTS; show only running effect status and quick stop/clear actions in LIVE.
- Avoid showing controls for attributes that are not mapped by the selected fixtures.
- Do not duplicate the full fixture personality channel chart in the live programmer.

## EFFECTS

### Keep
The current state-connected phaser controls and waveform preview.

### Add
1. Multiple simultaneous effect instances with named effects and clear running/stopped states.
2. Per-effect fixture target and attribute selection.
3. Per-step values, phase offset, spread, direction, rate and width where supported by the engine.
4. A compact effect list with edit, duplicate, stop and delete actions.
5. A live output-value readout so the preview can be checked against actual engine values.

### Move / reduce
- Keep routine playback triggers in BUSKING; EFFECTS is for authoring and tuning.
- Do not display waveform settings that are not yet implemented by the engine.

## VISUALIZER

### Keep
The stage canvas, fixture placement, stage dimensions, fixture identity and selection feedback.

### Add
1. Pan/tilt beam direction and approximate beam footprint when fixture data supports it.
2. Layer visibility and lock controls for truss, riser, stage and fixture layers.
3. Snap/grid, align, distribute and multi-select movement.
4. Fixture locate/identify with a clear distinction between visual identification and physical locate.
5. Zoom-to-fit, zoom percentage, pan and saved stage views.

### Move / reduce
- Keep the stage as the dominant surface; avoid putting programmer encoders here.
- Use one compact inspector for selected stage objects rather than multiple floating cards.

## BUSKING

### Keep
Group columns, colour presets, manual columns, fast combined looks and immediate active feedback.

### Add
1. A configurable executor grid with page/bank selection.
2. Dedicated position, beam and effect trigger rows alongside colour looks.
3. Momentary flash, latch/toggle and release behaviour with clear state labels.
4. Per-executor release time and priority display.
5. A compact performance status row for BPM/tap tempo and active playbacks.
6. Save and recall busking layouts as part of the show file.

### Move / reduce
- Keep fixture group creation in PATCH/LIVE; BUSKING should consume the groups rather than become a second patch editor.
- Avoid auto-generating a large colour shelf in every group when the operator has configured a smaller set of show-specific presets.

## CUES

### Keep
Cue list, timeline, tracks, cue timing, attribute editing, sequence organisation, GO, back and release.

### Add
1. Dedicated playback/executor rows with current cue, next cue, fade progress and playback master.
2. Per-cue delay, fade-in, fade-out, tracking state and priority in a compact inspector.
3. Cue update from programmer, merge/overwrite choice and clear confirmation.
4. Sequence-level GO/back/stop and a clear distinction between cue selection and cue playback.
5. A cue status/history log and safe recovery after an interrupted timeline.
6. A clear view of tracked versus explicitly stored fixture attributes.

### Move / reduce
- Separate timeline editing tools from live playback transport so accidental drags do not trigger performance actions.
- Keep MIDI/OSC binding configuration in OUTPUT; expose only binding feedback in CUES.
- Do not repeat cue metadata in multiple side panels.

## OUTPUT

### Keep
Art-Net/sACN routing, local bridge connection, USB device area, universe monitoring, MIDI, OSC, RDM discovery and safety controls.

### Add
1. A transport health panel with last frame time, frame rate, dropped/error count and last fault.
2. Explicit network interface binding and a visible selected NIC/IP once implemented.
3. A universe monitor with 512-slot view, activity indicators and dimmer-channel highlighting.
4. A USB discovery list with vendor/product identifiers, driver, serial port and protocol compatibility state.
5. A guided commissioning flow: simulation → loopback → DMX monitor → one fixture → full rig.
6. A visible output lease/owner state and watchdog countdown.
7. RDM capability labels distinguishing discovery/read-only support from GET/SET/RDMnet.

### Move / reduce
- Keep protocol routing and device configuration in OUTPUT; keep everyday cue and busking actions out of it.
- Do not show a generic “connected” state as proof that fixtures are receiving valid DMX.
- Keep advanced diagnostics in a dedicated subview, not mixed into basic routing controls.

## Engineering sequence

1. Shared visual tokens and console chrome — first pass implemented in `src/styles/app.css`.
2. UI interaction tests for patch, programmer, cue and output workflows.
3. Refactor `App.jsx` into workspace components without changing behaviour.
4. Improve LIVE attribute families and programmer clarity.
5. Improve CUES playback/executor model.
6. Improve BUSKING executor layouts.
7. Improve OUTPUT health and commissioning.
8. Add Visualizer scene editing tools and multi-effect authoring.
9. Verify all workspaces at normal desktop, compact desktop and high-DPI sizes.

## Acceptance checks

- Every visible control has a working action or is visibly disabled with an explanation.
- No panel overlaps, clips critical controls or hides the current output/safety state.
- The operator can identify selected fixtures, programmer changes, active playback and output status at a glance.
- Black remains dominant; blue indicates interaction/state; status colours are reserved for real warnings and faults.
- Existing show files, fixtures, cues, profiles and hardware safety semantics remain compatible.
- CI, UI tests and production build pass before merge; hardware claims require physical commissioning.


## Implemented LIVE programmer sheet

The LIVE programmer now exposes a compact changed-value sheet below the attribute banks. It groups active values by fixture, shows each programmed attribute and value, supports clearing a single attribute without discarding the fixture's other programmer values, and provides a global clear action. This is a programmer-state operation; it does not claim to restore fixture output values. The underlying programmer helper keeps undo history when one attribute is cleared.


## Implemented PATCH operator actions

PATCH now exposes a compact summary for patched universes, known channel slots and unconfirmed personalities. Multi-selected fixtures can be assigned to an existing fixture group in one operation or selected together in VISUALIZER for visual locating. These actions update the existing show fixture state; the summary deliberately labels channel usage as known slots and does not treat unknown personalities as zero-footprint fixtures.


## LIVE console cohesion pass

- Reworked fixture-sheet tiles into flat console pool cells rather than individual rounded cards. Each cell now presents a stable fixture number, family silhouette, name, universe/address, colour marker and dimmer level bar/readout.
- Added a compact fixture-sheet selection summary for selected, visible and patched counts.
- Aligned fixture groups, fixture and scene pools, programmer banks and preset pools around shared flat surfaces, restrained dividers and consistent active/selected states.
- Standardised LIVE attribute-bank spacing, value typography, slider treatment and tab selection so different attribute families read as one console system while retaining their mapped controls.
- Kept programmer values grouped by fixture with compact attribute chips and individual clear actions.
- Kept scene and preset pools as dense executor-style grids, not nested dashboard cards.
- Added responsive fixture-pool column adjustments for narrower workspaces.
- This is a presentation and layout pass; fixture selection, programmer updates, preset recall/store and scene recall continue to use existing application state and handlers.


## LIVE base workspace correction

- Fixed the malformed JSX closing sequence in the effects workspace that caused the latest lint/build verification to fail.
- Re-established the LIVE work surface as a single console plane: the fixture sheet is the primary pool and the scene sheet is its companion pool, separated by a restrained divider rather than nested cards.
- Programmer and preset areas remain grouped in the lower console region, using the same flat panel, heading, focus, spacing and border language.
- The workspace reflows into a stacked layout at narrower widths instead of forcing the two pools into cramped columns.
- This is a layout correction only; existing fixture, scene, programmer, preset and effect handlers remain connected to their current application state.


## LIVE console desk implementation — grid and contextual views

The LIVE workspace now has a dedicated console sub-navigation with task-oriented views:

- **PLAYBACK** keeps the fixture pool and scene pool together as the primary operating surface.
- **PROGRAMMER** gives the fixture pool priority and expands the programmer / quick-attribute area while hiding unrelated scene and preset pools.
- **PRESETS** keeps fixture selection available alongside the preset pool and removes competing lower panels.
- **VISUALIZER** and **EFFECTS** are direct routes to their dedicated workspaces, with the global workspace navigation remaining available to return to LIVE.

The fixture and scene pools use fixed grid systems with empty cells, aligned tiles, paging and stable panel boundaries. The desk uses a compact sub-navigation strip, black surfaces, restrained dividers and blue active/focus states. At narrower widths, preset access moves into a lower full-width region; the mobile layout stacks the work areas instead of forcing the desktop columns to compress.

This is a structural pass toward a dedicated lighting-console workflow, not a claim of pixel-level equivalence to any other console. The actual fit still needs visual review at the supported desktop window sizes, and the latest CI build must pass before this branch is accepted.


## LIVE compact pools and persistent utility windows

The LIVE desk now uses smaller, denser fixture and preset tiles. Fixture pages show fewer fixtures while the Programmer pool is open, preserving room for attribute controls rather than compressing the programmer beneath a full-size fixture sheet. Preset tiles are reduced in height and use a tighter grid.

Programmer and Preset Pools are independent latched panels: each can be opened without closing the other and has its own close control. The Visualizer and Effects controls open in-workspace dock windows rather than navigating away from LIVE. Both dock windows remain open until their own close control is used. The compact visualizer reflects the shared stage layout, fixture positions, colours, labels, beam visibility setting and fixture selection. The Effects dock uses the existing phaser and stored-effect state/actions.


## LIVE console layout correction

The Programmer is a lower console work area, not a replacement workspace: opening it keeps both the fixture sheet and scene pool visible above it. Its fixture sheet reduces the visible fixture count to protect the space needed by the attribute controls. Preset Pools remain independently openable and scroll within their own panel without covering the fixture or scene pools. Visualizer and Effects are treated as utility windows with a defined viewport boundary so they do not reflow or collide with the underlying console controls. These changes correct the LIVE layout model; visualizer accuracy and preset recall remain tied to the fixture's mapped personality data and should be validated against representative fixture profiles.


## LIVE movable and resizable utility windows

Programmer, Preset Pools, Visualizer and Effects use a shared floating-window treatment. Each panel can be repositioned by dragging its labelled grip and resized from its lower-right edge. The windows share the same near-black surface, restrained borders, compact dark title treatment and blue focus accent. Window content remains connected to the existing fixture, programmer, preset, stage and effect state; this is a window-management change rather than a replacement of those functions.


## LIVE utility window placement correction

- Programmer, preset pools, visualizer, and effects use stable, non-overlapping opening positions in a two-row console layout.
- Dragging a window is rejected when its proposed bounds intersect another utility window.
- Resizing uses a dedicated bottom-right handle and is likewise rejected if the resulting bounds would overlap another window.
- Closed windows retain their last valid geometry, so reopening a window restores its previous position and size rather than spawning over another panel.
- The four windows retain the unified dark panel styling and remain independently movable/resizable.


## LIVE auto-fit window layout

- Opening any combination of programmer, preset pools, visualizer, and effects automatically tiles the visible windows into the available area below the LIVE navigation.
- One open window uses the available workspace area; two use side-by-side space; three use a two-row layout with the third window spanning the lower row; four use a two-by-two layout.
- Each panel receives a bounded width and height so its content scrolls internally instead of forcing the window beyond the available screen.
- Dragging and resizing are supported consistently on all four windows. A move or resize is rejected only when it would overlap another currently open window; closed windows do not reserve space.


## LIVE content-aware window sizing

- Opening windows now assigns space according to their content rather than splitting the screen into equal-width tiles.
- Visualizer and Programmer receive the wider column; Effects and Preset Pools receive the narrower column.
- With four windows open, the layout uses two rows with the same wide/narrow proportions. With three, two content-sized columns share the upper row and the third window spans the lower row. With two, the wider functional panel sits beside the narrower one; with one, it uses the full available area.
- Widths and heights are calculated from the space below the LIVE navigation, while each panel keeps internal scrolling and minimum usable dimensions.
