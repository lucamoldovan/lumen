# LUMEN product and engineering roadmap

This document tracks implementation status and release gates. A checked item means the software capability is implemented; it does not imply physical hardware certification.

## Console and show workflow

- [x] Browser-based console with a dark, console-first workspace layout.
- [x] Establish shared black/white/blue interface tokens and consistent active-workspace navigation styling.
- [x] Show workspace-specific context in the console toolbar for PATCH, LIVE, VISUALIZER, BUSKING, CUES and OUTPUT.
- [x] Patch and fixture selection workflows.
- [x] Create, rename and delete fixture groups.
- [x] Store fixture looks in the Live scene pool.
- [x] Rename, duplicate and delete stored scenes.
- [x] Custom scene tile colours and inline SVG icons.
- [x] Copy a scene and insert its snapshot into the show timeline.
- [x] Persist scene metadata and custom group definitions in show snapshots.
- [x] Validate scene metadata and group definitions during show import.
- [x] Busking palette presets, saved looks and manual columns.
- [x] Context-menu actions for saved busking looks and manual columns.
- [x] In-app fixture-group creation dialog.
- [x] Timeline cue insertion, selection, editing, duplication and deletion.
- [x] Multiple timeline tracks, clip movement, duration editing and playhead navigation.
- [x] Replace browser-native prompt/confirm interactions with consistent in-app dialogs for scene, cue, group, busking, fixture-personality and physical-output confirmation workflows.
- [ ] Finish decomposing the React entry workspace into focused feature modules (initial extraction of defaults, scene icon and styles completed).
- [x] Replace inert LIVE beam demo buttons with programmer-connected zoom/focus controls and explicit personality-mapping guidance for gobo/prism channels.
- [x] Render the active cue sequence as non-interactive status rather than a button with no action.
- [x] Connect LIVE shutter and strobe channel sliders to programmer values, and replace decorative position encoder readouts with editable coarse pan/tilt DMX values.
- [x] Present the selected PATCH profile's mode as read-only metadata instead of a one-option selector that implied unsupported mode switching.
- [x] Apply a consistent blue interaction/selection hierarchy to active navigation, selected fixtures, groups, presets, executors and keyboard focus states.
- [x] Gate LIVE strobe and pan/tilt controls on actual attribute mappings in every selected fixture personality; label values as raw DMX rather than degrees.
- [x] Wire the CUES context-menu EDIT ATTRIBUTES action to focus the selected cue's attribute inspector.
- [x] Replace static LIVE encoder illustrations with quick sliders and colour controls connected to mapped programmer attributes.
- [x] Add an SVG phaser preview generated with the same waveform evaluation and step quantisation used by the playback engine.
- [x] Add group-level BUSKING pan/tilt controls that write to fixture state and disable unless every fixture in the group has a mapped attribute.
- [x] Align selected fixture and cue states in VISUALIZER and CUES with the shared blue active-state system.
- [x] Make OUTPUT route configuration controls visibly disabled while physical transmission is armed, and show green live status only for an armed, non-blackout output.
- [x] Preserve LIVE preset and executor banks at narrower desktop and mobile widths by reflowing them instead of hiding them.
- [x] Apply black-native styling to selects, form controls, dropdown menus and contextual menus across the console.
- [x] Compact the PATCH audit panel while retaining a scrollable list of all warnings and errors.
- [x] Standardise black form controls, native select option palettes, dialogs and context menus across the six workspaces.
- [x] Refine PATCH, LIVE, VISUALIZER, BUSKING, CUES and OUTPUT panel surfaces and active-state styling.
- [x] Reflow LIVE side panels and cue inspectors at narrower desktop and mobile widths without intentionally hiding their controls.
- [ ] Add automated UI workflow and visual regression coverage for the refined workspace layouts.
- [ ] Add scene/cue multi-select, drag-to-copy and keyboard shortcuts.
- [ ] Add undo/redo coverage for scene and group editing.
- [ ] Add direct drag-and-drop from the scene pool into the timeline.
- [ ] Add a visual cue-to-scene link inspector and explicit update-from-scene workflow.

## Timeline and playback engine

- [x] Cue snapshots with per-fixture attribute values.
- [x] HTP dimmer and LTP attribute resolution, including explicit simultaneous-playback merge behaviour.
- [x] Cue fade/release interpolation and tracking snapshots.
- [x] Phaser waveform, step, rate and phase-spread primitives.
- [x] Framework-independent engine facade with immutable snapshots and subscriptions.
- [ ] Add snap/grid settings, zoom, loop regions and range markers.
- [ ] Add track rename, colour, mute/solo and reorder.
- [x] Add deterministic HTP/LTP overlap resolution for simultaneous cues on the same fixtures.
- [ ] Add full cue-part support, per-executor priorities and multiple independent playback stacks.
- [ ] Add timeline keyboard navigation and a complete undo history.

## Patch and fixture personalities

- [x] Fixture personality schema and JSON import/export.
- [x] Open Fixture Library JSON personality import.
- [x] Patch address and profile validation.
- [ ] Confirm the actual universe assignment for every fixture; current starter patch assumes Universe 1.
- [ ] Verify every local personality against the exact manufacturer manual and operating mode.
- [ ] Confirm LS90 pan/tilt coarse/fine mapping, directions, beam and control channels.
- [ ] Confirm each stage wash and front spot channel map, including unknown macro/function slots.
- [ ] Verify all ten LED bar channel layouts and implement independent 8-segment RGB programming.
- [ ] Add a patch audit report for overlaps, gaps, unverified profiles and universe boundaries.
- [ ] Add fixture profile preview and channel tester with safe value ranges.

## Output and hardware

- [x] Art-Net 4 ArtDmx packet encoder and local UDP forwarding.
- [x] Explicit one-based LUMEN universe to zero-based Art-Net Port-Address conversion.
- [x] sACN / E1.31 packet encoder and local UDP forwarding.
- [x] Authenticated loopback WebSocket between browser and local service.
- [x] Validate WebSocket upgrade headers, masking, control frames, payload limits and fragmented-message assembly.
- [x] Bound outbound WebSocket buffering for slow clients.
- [x] Explicit output arming, route validation, blackout, disarm and stale-frame watchdog.
- [x] Art-Net node discovery and read-only RDM Table-of-Devices discovery.
- [ ] Prove Art-Net output with a DMX monitor and one non-critical fixture.
- [ ] Verify node Port-Address, destination, NIC routing and source-loss behaviour.
- [ ] Implement explicit network interface binding and stronger transport health reporting.
- [ ] Stress-test browser suspension, local service restart, network loss and client backpressure.
- [ ] Identify the exact FT232R adapter model/protocol and verify the DMX waveform with a monitor.
- [ ] Test USB break/MAB timing, 512 slots, refresh stability, disconnect and shutdown on Windows.
- [ ] Complete blackout, disarm, process-exit and cable-loss commissioning before full-rig use.
- [ ] Run a one-universe, one-fixture rehearsal before expanding to the full patch.

## Interoperability and external control

- [x] Web MIDI input parsing and learnable command mappings.
- [x] OSC packet parsing and local UDP input forwarding with source-IP allowlisting.
- [x] MVR patch/layout import and export.
- [x] Open Fixture Library personality import.
- [x] Art-Net RDM Table-of-Devices discovery codecs.
- [ ] Implement RDM GET/SET and assess RDMnet support.
- [ ] Expand MVR/GDTF interoperability, including embedded personality and geometry resources.

## Engineering quality

- [x] Node.js automated test suite for core logic and protocol/output integration.
- [x] GitHub Actions checks for install, lint, test and production build.
- [ ] Break the large `src/App.jsx` component into tested workspace components and hooks without changing the established console layout.
- [ ] Add UI end-to-end tests for scene editing, group operations, timeline workflows and show import/export.
- [ ] Add Windows-specific automated tests for the serial worker where practical.
- [ ] Add hardware-in-the-loop tests with a DMX monitor or protocol test fixture.
- [ ] Keep README, architecture, audit and commissioning documents current with each output change.

## Release gates

1. **UI workflow:** console interactions pass regression tests and survive save, reload, export and import.
2. **Software output:** lint, unit tests, production build and local output integration tests pass.
3. **Bench commissioning:** one known-good Art-Net node, DMX monitor and one fixture pass channel, blackout and loss tests.
4. **Full-rig commissioning:** all fixture profiles, addresses, universes, node ports and loss behaviours are verified and recorded.
5. **Show readiness:** a full rehearsal is completed with a known-good show backup and a tested emergency blackout procedure.

Do not skip a release gate because the interface looks complete or a network/serial socket reports a successful write.


## Full engineering audit follow-up — 2026-12-31

- [x] Confirm the current console refinement branch is the base for follow-up engineering work.
- [x] Review the product contract, architecture, engine, fixture profiles, programmer, playback, phaser, output safety and workspace audit.
- [x] Harden DMX composition against malformed fixture entries and invalid explicit universe values.
- [x] Add regression coverage for malformed fixture entries and non-finite Grand Master inputs.
- [ ] Run GitHub Actions on this branch and resolve any lint/test/build failures.
- [ ] Add mocked end-to-end operator workflows for patch, programmer, cue store/recall/release, effects and output blackout.
- [ ] Decompose the 150 KB App component into workspace-level components and hooks without changing the product design or engine semantics.
- [ ] Implement a complete and documented per-attribute playback resolution model, including independent priority layers and robust release transitions.
- [ ] Add multi-break fixture output as independently routed break records with validation and test coverage.
- [ ] Add structured output health, interface binding, heartbeat/backpressure and fault-injection tests.
- [ ] Add fixture-personality verification workflow tied to exact manufacturer/model/mode and evidence; keep uncertain personalities blocked from physical output.
- [ ] Perform Windows installer, UI sizing, and physical DMX commissioning on a monitor and one non-critical fixture.

This checklist distinguishes implemented software from items that still require automated CI, UI review or physical hardware verification.


## Professional console interface refinement — 2026-12-31

- [x] Re-read and follow the mandatory product vision before UI changes.
- [x] Establish a consistent black console surface system, compact panel headers, restrained borders, tabular value styling, blue selection/focus states and consistent control geometry.
- [x] Reduce decorative glow and nested-card styling while retaining the existing workspace identity and colour wheel.
- [x] Audit PATCH, LIVE, EFFECTS, VISUALIZER, BUSKING, CUES and OUTPUT; record practical additions, moves and removals in `docs/INTERFACE_REFINEMENT.md`.
- [ ] Replace hard-coded show/session header metadata with actual show data.
- [ ] Add operator workflow tests before decomposing the main React component.
- [ ] Refactor the monolithic app into workspace-level components while preserving show compatibility and output safety.
- [ ] Implement the highest-value workflow additions in the order documented by the interface audit.
- [ ] Review the new visual system at multiple desktop sizes and high-DPI scaling; verify no overlap or clipped controls.

- [x] Add multi-select PATCH group assignment and visualizer locate actions, with a compact universe / known-slot / personality-confirmation summary.


## Effects and scene programming expansion — 2026-12-31

- [x] Add reusable effect definitions for dimmer waves, chasers, pixel-style waves/chases, rainbow, pulse and strobe patterns, with rate, width, grouping, direction, phase and fixture targeting.
- [x] Add an EFFECTS workspace builder to store, select, start, stop and delete effect definitions.
- [x] Persist and validate effect definitions in show files.
- [x] Add drag-and-drop scene reordering and scene fixture-group assignment controls.
- [x] Replace text glyphs in LIVE fixture tiles with fixture-family SVG silhouettes for wash, moving head/profile, LED bar and blinder types.
- [ ] Implement true per-emitter pixel addressing after fixture personalities expose verified cell layouts; current pixel patterns operate over fixture order and must not be presented as independent LED-cell output.
- [ ] Add operator UI tests for effect playback, scene group recall, and drag reordering; verify playback lifecycle and output composition under load.
- [ ] Audit scene-group assignment semantics and add explicit group-recipe support for overlapping fixture memberships.



## Effects workspace refinement — 2026-12-31

- Reorganised reusable effects into separate CHASE, PIXEL, COLOUR and INTENSITY families, each with type-specific visual pattern previews rather than presenting every effect as a sine-wave phaser.
- Added distinct Pixel Wave, Pixel Chase and Rainbow effect selections with concise descriptions and parameter controls.
- Kept the four-waveform Phaser editor separate from the effect-family library; its waveform preview remains dedicated to Phaser behaviour.
- Temporarily removed BUSKING from primary workspace navigation. Its underlying implementation/data is retained but the workspace is not exposed in the navigation while it is being revisited.
- Limitation: pixel effects still use fixture order as pixel slots, and Rainbow remains a scalar effect pattern until verified per-emitter RGB mapping is implemented.


## Phaser and Sine Dim workspace separation

- Split the waveform preview into its own PHASER PREVIEW panel.
- Moved attribute, low/high, rate, steps, waveform, phase and spread controls into a dedicated SINE DIM / PHASER SETUP panel beneath the preview.
- Moved CREATE PHASER, SELECT PHASER and START/STOP PHASER into that lower setup panel beside the Sine Dim values.
- Kept the independent effect-family library in its own panel below the phaser setup.
- This is a layout/workflow separation only; the existing phaser engine and its output semantics are unchanged.
