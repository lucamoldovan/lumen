# LUMEN agent instructions

## Mandatory product-design contract
- **Before every code, UI, styling, layout, interaction, or documentation change that affects product behaviour/design, read `docs/PRODUCT_VISION_AND_UX_GUIDELINES.md` in full.** Re-read it at the start of every task/change set; do not rely on memory, summaries, or a previous turn.
- Follow that brief strictly. Treat it as the authoritative product-design source of truth. If a proposed change conflicts with it, revise the change or explicitly ask the user before proceeding; do not silently override the brief.
- Before implementation, identify the relevant principles and workspace requirements from the brief. After implementation, audit the result against them and record any justified exceptions.
- Any future user-approved change to the design direction must be reflected in the brief and this instruction file before it is treated as authoritative.

## Product contract
- Preserve the approved dark console interface. Do not redesign workspaces unless the task explicitly asks.
- LUMEN is a lighting-control application, not a generic dashboard.
- Never claim real DMX transmission unless a local transport reports a healthy connection and confirms output.
- Never invent manufacturer channel maps. Demo profiles must remain visibly marked unverified until checked against an authoritative fixture personality.
- Keep the browser UI deployable to Vercel. Hardware/network access belongs behind a local bridge, not in the browser.

## Architecture boundaries
- `src/core` contains framework-independent lighting logic.
- React components own presentation and interaction.
- Fixture patch data, programmer values, cue/playback state, DMX frames and transport status are separate concepts.
- Do not let a color palette action overwrite pan/tilt/gobo values.
- Grand Master scales intensity channels, not pan, tilt, color or other attributes.
- Show-file imports must be validated before state is changed.
- Output must default to disarmed/simulation mode.

## Development rules
- Add tests for pure core logic using Node's built-in test runner.
- Run `npm test` and `npm run build` before considering a change complete.
- Avoid new runtime dependencies unless there is a clear reason.
- Keep changes incremental and reviewable.
- Do not commit generated build output or secrets.
- For protocol work, use the relevant protocol specification and add packet-level tests.
