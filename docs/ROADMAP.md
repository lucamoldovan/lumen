# LUMEN build checklist and product roadmap

This is the working engineering checklist. Completed items describe implemented software, not physical hardware certification.

## Console workflow

- [x] Preserve the dark, console-first Live workspace.
- [x] Store scenes from the current selected fixtures and their attribute values.
- [x] Rename scenes.
- [x] Set an independent custom tile color for each scene.
- [x] Choose a proper inline SVG icon for each scene (flash, rainbow, sun, moon, waves, effects, music, fire, snow, pulse, spotlight, blackout and color).
- [x] Duplicate and delete scenes.
- [x] Copy a scene and paste it into the show timeline as a cue at the current playhead.
- [x] Resolve scene values into the cue snapshot so the timeline clip recalls the look even if the source scene is later edited.
- [x] Create fixture groups, rename them, delete them and move selected fixtures between groups.
- [x] Persist custom group definitions and scene metadata in show files.
- [x] Validate scene icon/color metadata and group definitions during show import.
- [ ] Replace prompt-based group/scene renaming with a consistent inline inspector or edit dialog.
- [ ] Add scene/cue multi-select, drag-to-copy and keyboard shortcuts.
- [ ] Add undo/redo coverage for scene and group editing.
- [ ] Add a visual cue-to-scene link inspector and explicit "update cue from scene" workflow.

## Timeline and playback

- [x] Place cue clips on multiple tracks.
- [x] Drag clips, resize durations and scrub the playhead.
- [x] Paste a copied scene into track 1 at the playhead.
- [ ] Add direct drag-and-drop from the scene pool into the timeline.
- [ ] Add copy/paste and duplicate for existing cue clips, including multi-select.
- [ ] Add snap/grid settings, zoom, loop regions and range markers.
- [ ] Add cue track rename, color, mute/solo and reorder.
- [ ] Add robust overlap/priority behavior for simultaneous cues on the same fixtures.
- [ ] Add full cue-part support, per-executor priorities and multiple independent playback stacks.
- [ ] Add timeline keyboard navigation and a complete undo history.

## Fixture patch and profiles

- [ ] Confirm the actual universe assignment for every fixture; current seed assumes Universe 1.
- [ ] Verify every local personality against the exact manufacturer manual and fixture operating mode.
- [ ] Confirm the LS90 pan/tilt coarse/fine mapping, directions, beam and control channels.
- [ ] Confirm each stage wash and front spot channel map, including unknown macro/function slots.
- [ ] Verify all ten LED bar channel layouts and implement independent 8-segment RGB programming.
- [ ] Add a patch audit report for overlaps, gaps, unverified profiles and universe boundaries.
- [ ] Add fixture profile preview and channel tester with safe value ranges.

## Output and hardware

- [ ] Prove Art-Net output with a DMX monitor and one non-critical fixture.
- [ ] Verify node Port-Address, destination, NIC routing and source-loss behavior.
- [ ] Implement explicit network interface binding and stronger transport health reporting.
- [ ] Stress-test browser suspension, local bridge restart, network loss and client backpressure.
- [ ] Identify the exact FT232R adapter model/protocol and verify the DMX waveform with a monitor.
- [ ] Test USB break/MAB timing, 512 slots, refresh stability, disconnect and shutdown on Windows.
- [ ] Complete blackout, disarm, process-exit and cable-loss commissioning before full-rig use.
- [ ] Run a one-universe, one-fixture rehearsal before expanding to the full patch.

## Engineering quality

- [ ] Break the large App.jsx component into tested workspace components and hooks without changing the established console layout.
- [ ] Add UI end-to-end tests for scene editing, group operations, timeline paste and show import/export.
- [ ] Add Windows-specific automated tests for the serial worker where practical.
- [ ] Add hardware-in-the-loop tests with a DMX monitor or protocol test fixture.
- [ ] Keep README, architecture, audit and commissioning documents current with each output change.

## Release gates

1. **UI workflow gate:** scene/group/cue interactions pass regression tests and survive save, reload, export and import.
2. **Software output gate:** lint, unit tests, production build and local bridge integration tests pass.
3. **Bench gate:** one known-good Art-Net node, DMX monitor and one fixture pass channel, blackout and loss tests.
4. **Full-rig gate:** all fixture profiles, addresses, universes, node ports and loss behaviors are verified and recorded.
5. **Show gate:** full rehearsal is completed with a known-good show backup and a tested emergency blackout procedure.

Do not skip a gate because the interface looks complete or a network/serial socket reports a successful write.
