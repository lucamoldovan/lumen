# LUMEN

LUMEN is a browser-based lighting-control workspace built with React and Vite. The current interface is intentionally kept as the dark console UI while the control model is being separated into reusable systems.

## Development

- Node.js 22+
- `npm install`
- `npm run dev`
- `npm run bridge` (start the local Art-Net/sACN bridge)
- `npm test`
- `npm run build`

Vercel remains the web preview/deployment target. A browser deployment is not itself a local DMX transmitter.

## Current core modules

| Module | Responsibility |
|---|---|
| `src/core/fixtureProfiles.js` | Fixture profile schema, generic starter profiles and validation |
| `src/core/programmer.js` | Attribute-level programmer buffer, clear, undo and redo primitives |
| `src/core/dmxEngine.js` | 512-slot universe composition, fixture encoding and Grand Master dimmer scaling |
| `src/core/playback.js` | Cue snapshots, playback recall/release and HTP dimmer resolution |
| `src/core/commands.js` | Console command parsing |
| `src/core/showStorage.js` | Versioned show snapshots, validation, browser save/load and JSON import/export |
| `src/core/protocols.js` | ArtDmx and sACN packet encoders plus authenticated WebSocket client |
| `src/core/outputSafety.js` | Route validation, explicit operator arming, blackout and fail-safe frame gating |
| `src/core/phaser.js` | Reusable waveform and phase-spread engine for fixture effects |

## Fixture profiles

Custom fixture personalities can be imported from JSON in the Patch fixture library. See `docs/FIXTURE_PROFILES.md` for the format. Profiles remain unverified until their channel maps are checked against the manufacturer's exact mode documentation.

## Local DMX bridge

The local bridge is a separate Node.js process. It binds only to loopback (`127.0.0.1`) and requires a secret token. In PowerShell, start it with:

```powershell
$env:LUMEN_BRIDGE_TOKEN = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
npm run bridge
```

Paste that token into the Output workspace, connect the bridge, verify the patch and routing, then explicitly arm output. The bridge validates Art-Net/sACN packets and forwards them over UDP; disconnect or disarm sends blackout packets to enabled routes. Keep the token private. The default browser origins are local Vite (`localhost:5173` and `127.0.0.1:5173`); hosted HTTPS deployments need a trusted local WSS endpoint and are not assumed to be able to connect to this plain local WebSocket service.

The bridge does not discover network interfaces, USB-DMX hardware or fixture personalities.

OSC input defaults to `127.0.0.1:8001` and accepts loopback traffic only. To receive OSC from a dedicated controller, set `LUMEN_OSC_LISTEN_HOST=0.0.0.0` and set `LUMEN_OSC_ALLOWED_IPS` to the controller's exact IP address (comma-separated for multiple trusted senders). Configure the same port on the controller. Do not expose the listener to an untrusted network.

MVR import reads the scene-description XML and imports fixture names, start addresses and basic positions. Imported fixtures are deliberately left without a DMX personality until you assign an exact profile in the Patch table. Embedded GDTF personality conversion and MVR export are not yet implemented.
 Test first on an isolated network with a DMX monitor or a single non-critical fixture.

## Important limitations

- The existing named Robe, Martin and Chauvet demo profiles are not certified fixture personalities. Do not send them to real fixtures until their manufacturer channel maps and modes have been verified.
- Only the generic Dimmer and RGBW patch entries are currently mapped to the generic DMX encoder. Unmapped fixtures are reported as visual-only in the DMX preview.
- Art-Net and sACN packet construction is implemented and tested as byte encoders, but the web app does not open UDP sockets. The local WebSocket bridge is an interface contract only; no bridge service is included yet.
- The Output workspace is explicitly a simulation. It must not be represented as transmitting until a local transport is connected and verified.
- Browser show autosave is origin-specific. Use Export to make a portable `.lumen.json` backup.

## Engineering principles

1. Keep the approved console interface stable.
2. Keep fixture data, programmer data, playback state and output frames separate.
3. Treat fixture personalities as authoritative data, never infer a manufacturer's channel map.
4. Keep output disabled until transport, universe mapping and safety checks are verified.
5. Add regression tests for core logic before wiring new UI controls.
