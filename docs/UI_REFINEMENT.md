# LUMEN console UI refinement

Branch: `ui/console-refinement`

## Scope

This pass refines the existing React/Tauri console UI without replacing the application architecture or changing lighting-engine behaviour. The mandatory product standard is `docs/PRODUCT_VISION.md`.

## Implemented

- Standardised the application environment on neutral black, with charcoal panel separation, white information text, restrained grey dividers and blue active/focus states.
- Applied dark native form-control colour schemes, black select option lists, and dark styling for brand, scene, cue, busking, fixture-library and confirmation menus.
- Rebalanced PATCH so the fixture table gets the primary working area and the audit remains visible in a compact, independently scrollable region.
- Refined LIVE fixture, scene, programmer, quick-control, preset and command-line surfaces while retaining existing state-connected controls.
- Aligned VISUALIZER, BUSKING, CUES and OUTPUT panel surfaces and controls with the same black/white/blue system.
- Added responsive reflow rules for narrower desktop and mobile widths so secondary controls are reorganised rather than simply hidden.

## Deliberate non-changes

- No lighting-engine, DMX transport, fixture personality, cue playback, or hardware behaviour was changed in this styling pass.
- Existing warnings about unverified fixture personalities and physical output commissioning remain meaningful. A darkened interface does not validate a fixture map or prove DMX output.
- The large `src/App.jsx` component has not yet been decomposed; that remains a separate engineering task to avoid mixing a styling pass with a high-risk structural refactor.

## Verification status

Automated lint, unit tests and production build must pass on this branch before merge. The repository currently has no dedicated browser-based UI end-to-end or visual regression suite, so layout review at desktop and narrow-window sizes remains a manual acceptance step. Physical DMX operation is outside the scope of this UI-only change and has not been certified by it.

## Acceptance checklist

- [x] Black-based styling applied consistently to all six workspaces.
- [x] Native selects and form controls use dark colour schemes.
- [x] Context menus and dialogs use black surfaces.
- [x] PATCH audit list remains scrollable while consuming less screen space.
- [x] Responsive layout rules preserve access to secondary panels.
- [ ] CI lint, tests and production build pass on this exact branch head.
- [ ] Operator review confirms no clipping, overlap or unreadable controls at target window sizes.
- [ ] UI workflow automation is added in a follow-up test-focused change.


## Effects workspace follow-up

- Added a dedicated EFFECTS navigation workspace for Phaser creation, selection, preview and start/stop controls.
- Removed the Phaser control bank from LIVE while retaining the existing Phaser engine state, persistence and animation loop.
- Restored restrained rounded corners across panels, controls, fixture/scene tiles and menus without changing the black/white/blue palette.
- Phaser controls remain connected to the existing selected-fixture state and shared lighting engine. Physical output still requires separate commissioning and hardware verification.


## Fixture-aware LIVE controls follow-up

- Made the colour selector circular and corrected the pointer-to-hue angle so the selected hue matches the visible wheel segment.
- LIVE attribute tabs and quick attribute banks are now derived from the mapped attributes shared by the current fixture selection. Position and beam controls are no longer offered when the selected fixture profiles do not define those channels.
- RGB/RGBW colour controls are shown only when the selected fixture profiles map at least one RGBW colour component.
- The supplied LS90 profile currently describes channel 11 as "Color / Wheel / Macro" and explicitly marks its function as unresolved. It is intentionally not exposed as a working colour-wheel channel until its DMX slot/value map is confirmed; inventing wheel slot values could send the wrong colours to the fixture.
- Automated checks and live UI review are still pending for this follow-up. Physical fixture behaviour has not been verified.
