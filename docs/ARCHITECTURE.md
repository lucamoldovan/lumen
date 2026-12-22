# LUMEN core architecture

## Runtime boundary

The web UI remains React 19 + Vite. It owns interaction and presentation. The core modules are framework-independent ES modules so they can be unit-tested in Node and reused by a future local runtime.

A browser cannot send arbitrary UDP packets to a lighting network. Art-Net and sACN packet builders therefore produce protocol-correct byte arrays, while actual socket transmission is reserved for a local service. The current bridge contract uses a local WebSocket connection; it is deliberately not auto-connected and does not imply output is live.

## Data flow

```text
Patch + Show Data
      |
      v
Fixture Profiles ---> Programmer Buffer ---> Playback Resolver
      |                       |                       |
      +-----------------------+-----------------------+
                              |
                              v
                      DMX Universe Builder
                              |
                      Grand Master / Safety
                              |
                    Art-Net or sACN Encoder
                              |
                     Local Bridge (future)
                              |
                        DMX Interface
```

## Show data

A show snapshot is versioned and includes fixtures, scenes, cues, busking presets, manual busking columns and output configuration. Browser autosave is a convenience cache, not a backup. Portable show files use JSON and are validated before import.

## Programmer semantics

The programmer buffer is attribute-selective. A fixture can have a dimmer value in the programmer without implicitly storing its color, position or beam attributes. Clearing the programmer removes temporary programmer data; it does not silently revert the current look.

## Fixture personalities

A profile defines a channel footprint and an explicit attribute-to-channel map. Generic profiles exist for development and are marked unverified. Manufacturer fixtures must use an exact manufacturer/model/mode personality sourced from an authoritative fixture definition before output is enabled.

## Playback semantics

Cue snapshots hold per-fixture attribute values. The initial resolver applies LTP ordering to non-intensity attributes and HTP to dimmer values. Fade interpolation, tracking, cue parts, release masks and playback masters remain future work.

## Safety gates before real output

- Verify each fixture profile and selected mode.
- Validate all address footprints and universe boundaries.
- Confirm Art-Net Port-Address or sACN universe mapping.
- Validate destinations and network interface.
- Require explicit operator arming.
- Provide blackout and release-all behavior.
- Surface missing profiles, conflicts, transport loss and stale frames.
- Never show a transmitting state unless the transport confirms it.
