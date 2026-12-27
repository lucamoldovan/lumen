# LUMEN interface audit — Phase 5

## Purpose

This audit is based on the current React render tree and stylesheet on `work/phase-5-product-architecture-interface`. It is a source-level UX and interaction audit, not a claim that every control has been exercised against a running Electron build or physical DMX hardware.

The target is a professional lighting console: dense but legible, task-oriented, predictable, keyboard-friendly, and visually calm. The reference point is the workflow quality of established lighting desks (including grandMA-style programmer and playback conventions), not a pixel-for-pixel copy of another product.

## Cross-application findings

1. **The main application is still concentrated in one component.** `src/App.jsx` is approximately 138 KB and owns six workspaces, transport, fixture patching, cue timeline, MIDI/OSC, stage layout, show import/export and updater state. This makes layout changes risky and allows unrelated state to leak between pages. Continue extracting page-level containers and focused controls without changing the engine's authority.
2. **The visual language is too panel/card-heavy.** The current stylesheet uses bordered panels and rounded boxes for many unrelated controls. Reserve strong surfaces for actual work areas, inspectors and safety boundaries. Use typography, spacing, dividers and section captions for ordinary control groups.
3. **Controls are frequently presented as dense button/input clusters.** Each group needs a clear title and a one-line explanation before the controls. Inputs need visible labels; tooltips alone are not enough. Keep advanced parameters grouped and make the common action obvious.
4. **The shared toolbar is static.** It previously said LIVE PROGRAMMER even when another page was active. It now reflects the active workspace and gives a short description. Page-specific headings remain and should be unified during page extraction.
5. **Overlapping and constrained work areas need responsive verification.** The app uses a full-viewport fixed-height shell, nested scroll regions, multi-column grids and several fixed/absolute overlays. At reduced window sizes, panels can compete for space. Validate at 1280×720, 1440×900 and narrow window widths; prioritize the primary work area and let secondary inspectors collapse.
6. **Functional affordance needs consistency.** Disabled, unavailable, selected, armed, running and disconnected states must be visually distinct. A control that cannot run should explain why. Safety-sensitive actions must never be disguised as ordinary toggles.
7. **The application needs a consistent information hierarchy.** Every page should use: workspace title and purpose; primary task area; supporting tools; contextual inspector; status/feedback. Avoid repeating a card for every small group.

## Page-by-page audit

### 1. PATCH — fixture library and patching

**Purpose:** Define fixture personalities, assign universe/address, manage groups and validate the patch.

**Observed structure:** Fixture library drawer, patch setup form, fixture pool/table or grid, patch audit panel and command line.

**Issues to address:**
- The library drawer contains search, profile import/export, MVR actions and a JSON editor as a vertical button stack. Separate fixture selection from profile management; group import/export under a clearly named profile-tools section.
- Patch setup should read as one compact workflow: personality → universe → start address → quantity → group → add. Put a short explanation above the form and show footprint/address conflicts before commit.
- Table and grid are two views of the same patch data; keep selection, sort/filter and pagination consistent between them.
- Audit errors and warnings should be actionable: identify the fixture/channel, explain the consequence, and offer a direct route to the relevant row.
- The command line should be secondary to the visual patch workflow and should not consume primary screen area by default.
- Verify that drawer, context menus and profile editor never cover the add/patch controls or trap keyboard focus.

### 2. LIVE — programmer

**Purpose:** Select fixtures, adjust attributes, build a look, store presets and run effects.

**Observed structure:** Fixture groups, fixture sheet, scenes, attribute encoders, attribute banks, quick actions, phaser controls, preset pools and command dock.

**Issues to address:**
- The programmer is the highest-priority workspace and should feel like a console, not a dashboard of equal-weight cards. Fixture selection and attribute control should dominate.
- Encoders currently present decorative dial/value blocks; they must communicate which attribute they control, current value, range and whether the value is in the programmer or inherited from playback.
- Attribute banks and preset pools need descriptive captions. Preset recall/store/update/delete must show exactly which pool and attribute bank they affect.
- Quick actions and phaser controls were combined into one large wrapping row. This is difficult to scan and risks accidental edits. They are now separated into labeled groups.
- Phaser controls now include a waveform/value preview for sine, ramp, triangle and square, plus a fader-style value readout. The preview is illustrative and must remain visually clear that it does not prove physical output.
- Remaining phaser work: test all waveforms against `createPhaser`/`applyPhaser`, clamp values to the selected attribute's real range, verify phase/spread semantics and add deterministic tests for preview samples.
- The command dock should be collapsible, remain reachable, and not cover fixture/encoder controls. Consider a compact command input with expandable keypad.
- Selection, highlight, clear, full/zero, release and programmer clear should have predictable and distinct effects. Do not overload “clear selection” with “clear programmer”.

### 3. VISUALIZER — stage plan

**Purpose:** Arrange fixtures and stage elements, inspect positions and visualize beams.

**Observed structure:** Stage canvas, stage sizing/tools, fixture and stage-element inspector, fixture groups, fixture sheet, scenes, programmer controls, preset pools and command dock.

**Issues to address:**
- The stage canvas and contextual inspector are already a distinct workspace from LIVE; preserve that separation. Keep programmer encoders, preset pools and playback controls in LIVE rather than allowing them to migrate into the visualizer.
- Stage tools (grid, labels, beams, truss/riser/screen) need clear grouping and concise explanations. The header currently places dimensions, element creation, visibility toggles and reset in one tool row.
- The inspector should show only the selected fixture or stage element, with a stable empty state when nothing is selected.
- Keep stage dimensions and coordinate units visible; make drag/rotate handles large enough and prevent accidental selection of the canvas background.
- Beam display needs a legend and a clear visual distinction between fixture position, orientation and beam footprint.
- Layout reset must be clearly separated from ordinary editing and should confirm before destructive reset when user-authored stage elements would be discarded. The current reset path clears fixture coordinates and replaces stage elements, so it deserves a deliberate destructive-action treatment.
- Verify that the stage canvas scales without clipping and that fixture labels/handles do not overlap excessively at dense patch sizes.

### 4. BUSKING — live look building

**Purpose:** Combine one preset per fixture group into a performance-ready look.

**Observed structure:** Page header, group creation actions, group status strip, dynamic preset columns, preset storage and context menus.

**Issues to address:**
- This is a useful distinct workflow, but group columns can multiply horizontally. Use horizontal scrolling with clear column headers and a compact summary rather than shrinking every column.
- Explain that fixture groups come from LIVE patch/group assignments and that a column applies to its target group.
- Make selected look, stored look and currently applied look visually distinct.
- Avoid long action labels in the header; use concise buttons with explanatory helper text.
- Manual columns need clear target selection, rename and delete affordances. Empty groups should explain how to populate them.
- Context menus must stay within the viewport and close on Escape/outside click.
- Provide a visible indication when a preset changes shared fixture state and how that interacts with the programmer.

### 5. CUES — show timeline and playback

**Purpose:** Arrange cues on tracks, edit timing and attributes, and run show playback.

**Observed structure:** Cue transport, timeline ruler/tracks/clips/playhead, cue list, attribute editor, sequences and context menus.

**Issues to address:**
- The timeline should be the dominant work surface; cue list and inspector are supporting panes. Preserve clear track hierarchy and avoid nested card borders around every track.
- Cue blocks need readable names, selected/active/playing states, start/duration and reliable edge handles. Resize and drag hit areas must be forgiving.
- Transport actions (Back, Go, Release, Play/Pause, Start) should be grouped and labeled consistently; show the active cue and playback state persistently.
- Cue attributes and timing need clear units and concise helper text. Avoid ambiguous unlabeled numeric fields.
- Sequence and track concepts must be explained separately; users should understand which sequence owns a cue and which track it is placed on.
- Context menu actions must be consistent and safe for delete/duplicate/rename. Escape and outside click should dismiss them.
- Timeline zoom/range and playhead scrubbing need predictable behavior; verify that changing view range does not unexpectedly alter cue timing.

### 6. OUTPUT — transport and commissioning

**Purpose:** Configure Art-Net/sACN/USB, route universes, inspect devices and safely arm/disarm output.

**Observed structure:** Protocol configuration, universe routing, output overview, safety status, MIDI/OSC bindings and RDM discovery.

**Issues to address:**
- Separate configuration, commissioning/diagnostics and control integration into clear sections. Avoid making every section look equally important.
- Protocol choice must explain the transport and prerequisites. USB device identity should be operator-friendly; do not expose COM selection as the normal workflow.
- Universe routing should show enabled state, universe, port, destination/mode and validation in a compact table. Errors should be attached to the row that caused them.
- Output safety needs the strongest visual hierarchy on this page. Disarmed, arming, armed, blackout, disconnected and transport-fault states must be unmistakable.
- Arm/disarm must remain explicit and gated. Configuration controls should lock while output is armed; disconnect/fault must force the safe state.
- Output overview should distinguish “packets sent” from “node/device confirmed” and from physical DMX signal verification. Never imply a USB/DMX signal is proven solely because a worker is running.
- MIDI/OSC and RDM are secondary commissioning tools; collapse or tab them so they do not crowd protocol/routing controls.
- RDM discovery must state its prerequisites and current limitations; a discovery request is not proof that a device responded.

## Visual and interaction rules to apply

- Use one strong surface for a meaningful work area; use flat section headings and dividers for related controls.
- Put a visible title and plain-language purpose above each major control group.
- Use explicit labels above inputs. Never rely on placeholder text as the only label.
- Keep high-frequency controls close to the work surface; put advanced/rare actions in an inspector or disclosure.
- Preserve dense professional information, but avoid tiny type and ambiguous icon-only actions.
- Use consistent spacing, row heights, focus rings, hover/pressed/disabled states and keyboard navigation.
- Menus and drawers must respect viewport bounds and close with Escape/outside click.
- Provide meaningful empty, loading, error and disconnected states.
- Maintain LumenEngine as the authoritative source for programmer/playback state. UI refactors must not create a second DMX state path.
- UI automation must use mocked/test bridge output. It must never arm real hardware.

## Work completed in this slice

- Replaced the static shared toolbar label with an active-workspace title and plain-language purpose.
- Added a dedicated phaser waveform/value preview component and separated quick actions from modulation settings.
- Added plain-language purpose captions to the major fixture, programmer, cue, output, patch and inspector panels, plus labels for phaser controls and responsive layout styling.
- The phaser preview is UI feedback only; it is not a hardware signal monitor.

## Next implementation order

1. Extract the page shells and shared page header/section-heading components from `App.jsx`, preserving all current handlers.
2. Redesign LIVE as the reference console workspace; verify the phaser preview against the engine's real waveform math.
3. Separate VISUALIZER from LIVE so the stage plan has its own focused inspector and no duplicated programmer dashboard.
4. Redesign PATCH, BUSKING, CUES and OUTPUT one by one using the page-specific findings above.
5. Add Playwright or equivalent UI E2E coverage after inspecting the current CI environment. Mock the bridge and test safety gates.
6. Validate all page layouts at supported desktop sizes, run lint/unit/build/desktop installer checks and review screenshots before merge.
