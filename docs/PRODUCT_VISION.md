# LUMEN — Product Vision, Interface Design & UX Guidelines

> **Mandatory implementation rule:** Read this document in full before every code, UI, architecture, or documentation change that can affect LUMEN. Re-read it at the start of each task/branch and before making follow-up changes. Treat it as the product-level acceptance standard. If an implementation decision conflicts with this document, stop and resolve the conflict deliberately rather than silently ignoring the guideline.

## 1. Product vision

LUMEN is a professional, desktop-first lighting-control application for real-world lighting operators. It should feel like a dedicated lighting console translated into capable desktop software. Take inspiration from the workflow efficiency, operational clarity, and control philosophy of grandMA3 and Avolites Titan without copying their interfaces or identity.

Balance two equally important priorities:

- **Speed:** fast access to controls and actions with minimal unnecessary interaction.
- **Clarity:** every control, panel, workspace, and action must be understandable; operators must know what they control and what the system is doing.

The interface must be information-rich but never needlessly crowded. Do not sacrifice speed for minimalism or clarity for density.

## 2. Visual identity

Use a dark, black-based design system. White and blue define LUMEN's identity.

- Main background: deep black.
- Secondary surfaces: near-black and charcoal.
- Panels: subtle dark grey, visibly separated from the background.
- Primary text: white; secondary text: neutral grey.
- Accent: blue, used purposefully for interaction, focus, selection, and active states.
- Borders/dividers: restrained dark grey.
- Warnings, faults, and errors: clear, recognisable status colours.

Colour hierarchy: black establishes the environment; dark grey separates functional areas; white communicates information; blue communicates interaction and active state; status colours communicate operational conditions.

Avoid excessive gradients, colourful surfaces, glowing effects, and decorative styling. Maintain the same colour meaning in every workspace.

## 3. Layout and screen-space philosophy

Do not build the interface around endless cards. Prefer flat panels, clearly defined sections, compact toolbars, tables, structured lists, direct controls, subtle dividers, contextual panels, and aligned controls. Use cards only when they genuinely improve grouping or understanding.

Avoid excessive rounded containers, nested cards, large empty areas, and unnecessary padding. Every panel must have a purpose. Add a concise label or subtitle when its function is not self-evident.

Review each workspace independently. If it is overloaded, do not squeeze everything into the available space. Group related functions, separate unrelated tasks into meaningful tabs/sub-workspaces, keep frequent controls immediately accessible, and move advanced or infrequent tools into contextual or secondary areas. Do not remove useful capability merely to make a screen look cleaner. Do not create tabs without a meaningful operator task.

## 4. Navigation and workspaces

The principal functional areas are:

- **PATCH**
- **LIVE**
- **VISUALIZER**
- **BUSKING**
- **CUES**
- **OUTPUT**

These are functional areas, not an inflexible limit on navigation. Operators must always understand their current workspace and how to reach related functions. Advanced configuration, device discovery, diagnostics, and commissioning need not share a screen with everyday output controls.

### PATCH

Provide fixture-library access, fixture selection and patching, DMX address/universe management, personality information, fixture groups and organisation, patch validation/audit information, clear fixture identification, and channel/attribute information. Tables must be easy to scan and edit. Make fixtures, addresses, personalities, and errors immediately identifiable. Separate library management from active patch management if combining them creates complexity.

### LIVE

Treat LIVE as a primary workspace for direct fixture control and fast programming. Provide fixture selection, groups, programmer controls, attribute encoders, dimmer and colour controls, position/movement controls, presets, scenes, quick programming actions, and clear indication of active programmer values. Arrange controls around real operator workflows. Do not hide frequently used controls behind unnecessary dialogs. Make selection, adjustment, visual feedback, and saving/updating programming straightforward.

### VISUALIZER

Provide a dedicated stage-viewing environment focused on stage representation, fixture positioning and identification, visual feedback, selection states, and stage navigation/view controls. Keep the stage as the primary visual element. Do not overload this workspace with programming controls that belong in LIVE.

### BUSKING

Optimise for fast, performance-oriented operation: quick-access groups, presets, colour and position controls, effects/phasers, playback triggers, clearly visible active states, and immediate feedback. Routine operation should not require navigation through several configuration screens.

### CUES

Provide cue lists, sequences, cue attributes, playback controls, timing/fade information, playback state, editing, and organisation. Separate cue editing from playback operation when this improves usability. Operators must understand the active cue, what comes next, and what playback is doing.

### OUTPUT

Focus on physical DMX output and commissioning: Art-Net and sACN configuration, network-interface selection, USB DMX device discovery, output status, universe monitoring, transport health, blackout/safety controls, MIDI/OSC configuration, RDM discovery where supported, diagnostics, and error reporting. Separate everyday output status from advanced commissioning/diagnostics when useful. Disconnected devices and output faults must be unmistakable.

**Hardware truth:** Never imply that a physical device works merely because configuration or automated software tests pass. State clearly what has and has not been verified on real hardware.

## 5. Programmer, phasers, faders, and encoders

The programmer must behave and read like a professional lighting-control environment. Controls must be responsive, accurately labelled, and understandable.

The phaser system should support sine, ramp, triangle, and square waveforms; rate and phase adjustment; low/high limits; step control; attribute selection; start, stop, and reset; and clear feedback.

Provide a waveform preview that accurately represents the selected waveform and settings. Where appropriate show a waveform graph, animated playback indicator, live value indicator, fader-style readout, and labelled parameters. The preview must reflect actual engine behaviour; it must not be a disconnected demonstration. A waveform preview is not proof of physical DMX output.

Faders should feel like console controls: clear value readouts, smooth response, accurate adjustment, selected/active states, consistent ranges, and useful keyboard interaction. Avoid controls too small to operate accurately.

## 6. Interaction design

Every interactive element must have a clear purpose and predictable behaviour. Prefer inline editing and contextual panels; use dialogs only when appropriate. Do not use pop-ups for every operation.

Interactions should be immediate and provide visible feedback. Examples: selecting a fixture highlights it; changing an attribute updates the programmer; activating playback shows its active state; output faults are communicated clearly; saving/updating a scene confirms the result; destructive actions receive suitable confirmation.

Do not ship controls that appear interactive but do nothing. Prevent overlap, clipping, inaccessible panels, and unpredictable layout shifts. Design all relevant states: hover, focus, selected, active, disabled, loading, warning, and error.

## 7. Typography and information hierarchy

Use compact, professional, readable typography. White is for important information, grey for secondary information, and blue for active/interactive elements. Keep font sizes and heading hierarchy consistent. Use tabular numerals for DMX values, addresses, and parameter readouts where useful. Panel headings should identify their function; add a short explanatory subtitle when needed. Avoid oversized headings and labels that consume console space.

## 8. Responsive behaviour and window management

Desktop operation takes priority, but the interface must adapt to different window sizes. Do not merely shrink every element. Reorganise panels, collapse suitable sections, use contextual navigation, preserve access to essential controls, prevent overlap, avoid horizontal overflow where possible, and keep critical status visible. The layout must remain stable when changing workspaces, opening panels, and resizing the application.

## 9. Consistency

All workspaces must share the same design system: colours, typography, spacing, panel headings, control styling, button behaviour, selection states, faders, tables, dialogs, and keyboard interaction. Do not redesign one workspace in isolation and leave the rest inconsistent. LUMEN must feel like one coherent professional product.

## 10. Engineering and quality requirements

Before substantial changes, inspect the existing implementation and understand the purpose and behaviour of the affected workspace and related functionality. Do not blindly replace components. Preserve existing functionality and the underlying lighting engine. The UI must remain connected to real application state and actual engine behaviour.

For substantial UI or architectural work:

1. Audit the affected workspaces and identify their functional purpose.
2. Identify overloaded layouts and duplicated functionality.
3. Reuse or establish consistent design tokens and components.
4. Organise navigation and panels around operator tasks.
5. Implement the workflow without breaking existing engine behaviour.
6. Verify every affected control and interaction.
7. Test different window sizes.
8. Check overlap, clipping, focus, and layout regressions.
9. Run relevant automated tests, linting, and production builds.
10. Add/update documentation for significant changes.

Add UI tests for important operator workflows, not only component-rendering tests. Never present software-only tests as proof of hardware operation. Keep architecture maintainable; do not turn the main React application file into an ever-growing collection of unrelated UI components. Do not introduce a new framework or replace the existing desktop architecture merely to achieve a visual redesign.

## 11. Acceptance objective

The finished product must be professional, predominantly black, white-and-blue, visually balanced, fast to operate, easy to understand, information-rich without being crowded, consistent across workspaces, and designed around real lighting workflows.

> **Core principle:** Every screen should contain exactly the functionality that belongs there, presented in the clearest and fastest way possible.

Do not force everything into one window. If a workspace becomes overloaded, organise its functions into meaningful additional tabs. Preserve capability while improving organisation.
