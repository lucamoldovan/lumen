# Phase 3 — Fixture profiles and patching

## Repeated segment profiles

Fixture personalities may define a `segments` array for repeated channel blocks. Each entry has:
- `id`: unique safe segment identifier.
- `count`: number of repeated elements.
- `startOffset`: zero-based first channel offset in the fixture footprint.
- `stride`: number of channels per element.
- `attributes`: supported color component names mapped to offsets within each stride.

Example for an eight-pixel RGB bar with a master dimmer on channel 25:

```json
{
  "id": "pixel-bar-26ch",
  "name": "Eight Pixel RGB Bar",
  "channels": 26,
  "attributes": { "dim": { "offset": 24 } },
  "segments": [
    {
      "id": "pixels",
      "count": 8,
      "startOffset": 0,
      "stride": 3,
      "attributes": { "red": 0, "green": 1, "blue": 2 }
    }
  ]
}
```

The encoder accepts per-element values as `pixel1Red`, `pixel1Green`, `pixel1Blue` (through `pixel8Blue`), or as `pixels[index].red` / `pixelValues[index + 1].red`. Values are encoded independently and clamped to 0–255. Existing fixture footprint and address-overlap checks continue to use the complete profile channel count.

## Safety and verification

- Profile offsets are zero-based; patch addresses shown in the UI are one-based.
- Repeated channels are validated against the profile footprint and against ordinary attribute offsets.
- A profile remains unverified until the operator confirms it against the actual fixture model and DMX mode.
- Ambiguous channel functions in the supplied QLC+ show reference remain deliberately unmapped. In particular, channel 26 on the wall-wash bars is not guessed.
- This format does not yet describe multi-break fixtures, color calibration, pixel ordering transforms, or manufacturer-specific pixel effects.

## Starter patch

The built-in show patch retains the agreed single-universe fixture order and addresses: five Stage Wash fixtures, four LS90 moving heads, ten 26-channel LED bars, two front-light spots, and seven generic front dimmers. The patch is not marked physically verified.

## Patch audit and channel test data

`auditFixturePatch(fixtures, customProfiles)` reports missing or invalid personalities, invalid addresses and universes, universe-boundary overflow, overlapping footprints, duplicate fixture IDs, unconfirmed personalities, unverified profiles, and unresolved channel labels. Structural errors block a patch from being considered review-ready. Warnings remain visible because software cannot prove that a fixture's physical DMX personality matches its profile.

`createFixtureChannelTestSequence(fixture, profile, { operatorConfirmed: true })` creates a one-channel-at-a-time test sequence with an all-zero final frame. It returns frame data only; it does not arm output or transmit DMX. Any physical channel test must be initiated deliberately by the operator, with the fixture isolated as appropriate and a safe output path selected.
