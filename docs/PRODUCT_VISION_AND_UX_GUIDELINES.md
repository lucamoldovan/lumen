# LUMEN — Product vision, visual identity and UX guidelines

**Status: authoritative product-design brief.** This document is the source of truth for visual and interaction decisions across LUMEN. It applies to every workspace and every future UI change.

## 1. Product vision

LUMEN is a professional lighting-control application for real-world lighting operators. It should feel like a dedicated lighting console translated into powerful desktop software—not a generic dashboard with lighting controls added.

Take inspiration from the workflow efficiency, professional control philosophy and operational clarity of grandMA3 and Avolites Titan, without copying either product.

Balance two equally important priorities:

- **Speed:** operators can access controls and execute actions quickly, with minimal unnecessary interaction.
- **Clarity:** every control, panel, workspace and action is understandable; operators can tell what they are controlling and what is happening.

The console should be balanced: information-rich and capable, but never unnecessarily crowded. Neither speed nor clarity may be sacrificed for the other.

## 2. Visual identity and colour system

The interface is dark and predominantly black.

- Main application background: deep black.
- Secondary surfaces: slightly lighter charcoal and near-black.
- Panel backgrounds: subtle dark grey, differentiated from the main background.
- Primary text: white.
- Secondary text: neutral grey.
- Accent: blue.
- Borders and dividers: restrained dark grey.
- Warnings and errors: clear, recognisable status colours.
- Active and selected states: purposeful blue-based highlights.

White and blue define LUMEN's identity. Blue communicates interaction, selection, focus and active state. White provides readability and hierarchy. Avoid excessive gradients, colourful backgrounds, glowing effects and decorative styling. Do not use blue indiscriminately.

Colour hierarchy: black establishes the environment; dark grey separates functional areas; white communicates information; blue communicates interaction and active state; status colours communicate warnings, faults and operational conditions. Keep meanings consistent across all workspaces.

## 3. Layout philosophy

Do not build the interface around endless cards. Use screen space efficiently and prefer flat panels, clearly defined sections, compact toolbars, structured tables and lists, direct controls, subtle dividers, aligned controls and consistent spacing.

Use cards only when they genuinely improve grouping or understanding. Avoid excessive rounded containers, nested cards, oversized padding, large empty areas and decorative elements.

Every panel must have a clear purpose. Put a concise descriptive label above controls when their purpose is not immediately obvious. Group controls by function.

### Screen-space management

Review each workspace independently. If it contains too many panels, windows or controls, do not squeeze everything into the available space. Identify related functions, separate unrelated functions into meaningful tabs or sub-workspaces, keep frequently used controls immediately accessible, and move advanced or infrequent functions into contextual panels or secondary tabs.

Do not remove useful functionality merely to make a page look cleaner. The goal is better organisation, not reduced capability. Do not create tabs without a meaningful operator task behind them.

## 4. Navigation and workspaces

The current major workspaces are PATCH, LIVE, VISUALIZER, BUSKING, CUES and OUTPUT. These are functional areas, not a restriction on the final navigation structure.

Keep navigation clear. Operators should always know where they are, what they are controlling and how to reach related functionality.

If a workspace becomes overloaded, split it into logical sub-workspaces or additional tabs. Advanced configuration, device discovery, diagnostics and commissioning tools do not necessarily belong on the same screen as everyday output controls. Do not create extra tabs just for appearance; each must represent a meaningful task.

## 5. Workspace requirements

### PATCH

Provide fixture library access, fixture selection and patching, DMX address and universe management, personality information, fixture groups and organisation, patch validation/audits, clear fixture identification, and channel/attribute information. Tables must be easy to scan and edit. Separate fixture-library management from active patch management if combining them creates excessive complexity.

### LIVE

Prioritise direct fixture control and fast programming: fixture selection, groups, programmer controls, attribute encoders, dimmer and colour controls, position/movement controls, presets, scenes, quick programming actions and clear active programmer values. Arrange controls around real operator workflow. Avoid hiding frequently used controls behind unnecessary dialogs. Make selecting fixtures, adjusting values, seeing results and saving/updating programming straightforward.

### VISUALIZER

Provide a dedicated stage-viewing environment focused on stage representation, fixture positioning and identification, visual feedback, clear selection states, and useful stage navigation/view controls. Keep the stage primary. Do not overload it with programming controls that belong in LIVE.

### BUSKING

Support fast performance operation with quick-access groups, presets, colour and position controls, effects and phasers, playback triggers, visible active states and immediate feedback. Operators should not need to navigate through several configuration screens for common performance actions.

### CUES

Provide cue lists, sequences, cue attributes, playback controls, timing/fade information, clear playback state, editing and organisation tools. Separate cue editing from playback operation when this improves usability. Make the active cue, next cue and playback state obvious.

### OUTPUT

Focus on physical DMX output and commissioning: Art-Net, sACN, network-interface selection, USB DMX device discovery, output status, universe monitoring, transport health, blackout/safety controls, MIDI/OSC configuration, supported RDM discovery, diagnostics and error reporting. Separate everyday output status from advanced commissioning/diagnostics if necessary. Make faults and disconnected devices immediately understandable.

Never imply that a physical device works merely because software configuration or automated tests pass.

## 6. Programmer, phasers and faders

The programmer must feel like a professional lighting-control environment. Controls must be understandable, accurately labelled and responsive.

Phaser functionality includes sine, ramp, triangle and square waveforms; rate and phase adjustment; low/high limits; step control; attribute selection; start/stop/reset; and clear visual feedback.

The waveform preview should accurately represent the selected waveform and settings, showing a graph, animated playback indicator, live value indicator and fader-style readout where useful. It must reflect actual engine behaviour, not become a disconnected visual demonstration. A preview is not proof of physical DMX output.

Faders should have clear readouts, smooth and precise adjustment, selected/active states, consistent value ranges and useful keyboard interaction where appropriate. Avoid controls too small to operate comfortably.

## 7. Interaction design

Every interactive element must have a clear purpose and predictable behaviour. Prefer inline editing, contextual panels and carefully designed dialogs over unnecessary pop-ups.

Provide immediate, clear feedback. Examples: fixture selection visibly highlights; attribute changes update the programmer; active playback is obvious; output faults are visible; scene save/update confirms completion; destructive actions request appropriate confirmation.

No fake or inert controls. Prevent overlap, clipping, inaccessible panels and unpredictable layout shifts. Design hover, focus, selected, active, disabled, loading, warning and error states.

## 8. Typography and information hierarchy

Use clear, compact, professional typography. White identifies important information, grey secondary information and blue active/interactive elements. Keep font sizes and heading hierarchy consistent. Use tabular numbers where useful for DMX values, addresses and parameter readouts.

Panel headings identify each section. Add a short explanatory subtitle when a panel's purpose is not obvious. Avoid oversized headings and labels that waste console space.

## 9. Responsive behaviour and window management

LUMEN is primarily a desktop lighting-control application. Desktop usability takes priority, while the interface must adapt to different window sizes.

Do not merely shrink everything. Reorganise layouts, allow appropriate sections to collapse, use contextual navigation, preserve access to essential controls, prevent overlap and horizontal overflow, and keep critical status information visible. The interface must remain stable when changing workspaces, opening panels and resizing the application.

## 10. Consistency

All workspaces must share consistent colours, typography, spacing, panel headings, control/button/fader/table styling, dialogs, selection states and keyboard behaviour. The application must feel like one coherent product, not individually styled pages.

## 11. Implementation and quality requirements

Before substantial changes, inspect the existing implementation and understand the functionality of the affected workspace and its dependencies. Do not blindly replace components. Preserve existing functionality, lighting-engine semantics, output-safety boundaries and the established desktop architecture.

Use reusable design tokens and components. Redesign each workspace around its operator workflow. Keep real controls connected to real application state and engine behaviour. Do not introduce a new framework or replace the desktop architecture just to achieve a visual redesign.

Verify controls and interactions, supported window sizes, overlap/clipping, regression behaviour and relevant operator workflows. Add UI end-to-end tests for important workflows, not only component rendering. Run lint, tests and production builds. Document significant changes. Software tests do not certify physical DMX output.

## 12. Acceptance principle

Every screen should contain the functionality that belongs there, presented in the clearest and fastest way possible.

Do not force everything into one window. If a workspace becomes overloaded, organise its functionality into meaningful additional tabs. Do not sacrifice speed for minimalism or clarity for density.

**LUMEN must feel like a serious professional lighting console: predominantly black, white and blue, balanced, fast to operate, easy to understand and designed around real lighting workflows.**
