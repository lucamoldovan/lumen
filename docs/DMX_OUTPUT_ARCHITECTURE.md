# LUMEN local DMX output agent

**Status:** implementation in progress; Art-Net and sACN packet paths are implemented, automated UDP integration tests exist, and physical hardware commissioning is still outstanding.

## Decision summary

LUMEN remains one application. The local Node.js process is an internal output agent owned by LUMEN, not a second user-facing application.

The browser remains responsible for show operation and frame composition: fixture personalities, patch validation, programmer/playback resolution, Grand Master, and the final 512-slot universe values. The local agent is responsible for the machine-facing work: authenticated local transport, output arming, protocol packet scheduling, UDP transmission, watchdogs, blackout, and shutdown.

The initial supported physical-output path is:

`LUMEN UI → DMX universe composer → authenticated loopback WebSocket → local output agent → Art-Net / sACN UDP → Ethernet DMX node → DMX512-A cable → fixtures`

This deliberately targets Ethernet DMX nodes first. A computer does not gain a DMX512 electrical output merely by having an Ethernet or USB port. An Art-Net/sACN-to-DMX node is the hardware bridge to the RS-485 DMX line.

## Why this architecture

1. **Keep the console responsive.** The UI already owns the programmer and playback model. Moving the first network transport into a local agent avoids putting UDP permissions, socket lifetimes, or operating-system networking inside the browser.
2. **Keep hardware access local.** A Vercel-hosted page cannot itself transmit UDP from the user's computer. The local LUMEN process can.
3. **Use open lighting protocols before vendor-specific drivers.** Art-Net and sACN work with a broad range of Ethernet nodes and do not require a particular USB chipset.
4. **Separate composition from transport.** The same composed 512-slot universe frame can be sent over Art-Net or sACN. Protocol encoders do not decide what a fixture should do.
5. **Make output opt-in and fail-safe.** No packets are sent until the operator explicitly arms a validated route. Disconnect, disarm, blackout, and stale-frame conditions must not leave the agent replaying an old look indefinitely.

## Responsibilities

### Browser / console

- Own fixture profiles and the patch.
- Compose each universe into 512 channel slots.
- Apply programmer, playback, effects, and Grand Master before output.
- Validate that all output-bearing fixtures have an explicit, confirmed personality.
- Validate universe routing before arming.
- Stream the latest frame for each enabled output universe to the local agent.
- Present connection, armed, blackout, watchdog, and transport errors to the operator.

The browser must never assume a visual fixture has a valid physical channel map. Unknown personalities, unconfirmed profiles, address overlaps, unsupported multi-break fixtures, or missing output routes block physical arming.

### Local output agent

- Bind its control WebSocket to loopback only (`127.0.0.1`).
- Require a cryptographically random per-run token, injected only into the local Vite-served console so the operator does not copy credentials manually.
- Accept only validated protocol frames for universes that were explicitly armed.
- Cache the most recent frame for each armed universe.
- Own the network output clock and transmit one current frame per universe per scheduler tick.
- Send a zeroed 512-slot frame for blackout, disarm, disconnect, or stale frame timeout.
- Permit only one armed browser controller at a time.
- Bind Art-Net and sACN UDP sockets to the host's network interfaces.
- Expose a local health endpoint for diagnostics, not remote control.

The agent is not a second console and does not store show state. It is the trusted local I/O boundary for the LUMEN application. The local WebSocket controller is pinged periodically; a controller that stops answering is closed, which invokes the same blackout/disarm cleanup path as an ordinary disconnect.

## Protocol decisions

### Art-Net first

- Use Art-Net 4 ArtDmx for DMX data.
- UDP destination port: **6454**.
- LUMEN's displayed Art-Net universe maps directly to the Art-Net Port-Address (universe 1 → Port-Address 1). The current Art-Net 4 specification marks Port-Address 0 as deprecated, so LUMEN rejects zero and limits Art-Net to 1–32767.
- Support unicast and directed subnet broadcast routing initially. Art-Net's limited broadcast address `255.255.255.255` is rejected. Broadcast destinations are checked against active local IPv4 interface subnet masks, so non-/24 networks are supported without assuming every broadcast ends in `.255`.
- ArtPoll node discovery is implemented using a subnet-directed broadcast calculated against the host's active IPv4 interface/netmask; ArtPollReply responses are parsed and shown in the Output workspace. The Art-Net 4 spec requires ArtPollReply responses to be unicast.
- Art-Net RDM Table-of-Devices discovery is implemented as a separate read-only operation; receiving ArtTodData does not mean full RDM GET/SET support exists.

Art-Net is the first commissioning target because it is widely implemented by Ethernet DMX nodes and straightforward to verify with a network monitor.

### sACN / E1.31

- Use E1.31 data packets.
- UDP destination port: **5568**.
- Support unicast and standard per-universe multicast.
- IPv4 multicast mapping follows `239.255.<universe high byte>.<universe low byte>`.
- sACN source identity (CID) is generated by the local agent; the agent emits the source name `LUMEN`.
- Priority defaults to 100 in the current packet encoder. Per-universe priority and synchronization-address controls are not yet exposed in the output UI.

sACN is implemented in the same transport layer, but Art-Net is the recommended first hardware test so we can commission one protocol and one node before expanding the matrix of possible configurations.

### Native USB-DMX is not the first target

USB-DMX devices are not one universal protocol. Some expose a serial interface, some use a proprietary USB protocol, and some require the host to maintain precise RS-485 timing. We must identify the exact interface model and chipset before selecting a driver.

Open Lighting Architecture (OLA) is a possible adapter layer for supported systems and hardware. Its published platform matrix and USB plugin list vary by operating system and device; it is not safe to promise generic Windows USB-DMX support. Do not write a generic serial driver and assume it will work with every USB dongle.

## Frame timing and ownership

The browser currently offers the agent a fresh frame every 25 ms (nominally 40 Hz). The local agent now owns the actual UDP cadence and retransmits the newest cached frame at 25 ms intervals. This is intentional: a receiver should continue to see a stable stream when the look has not changed, while the browser is not allowed to create a second competing UDP clock.

A per-universe watchdog currently trips after 1000 ms without a fresh browser frame. On expiry, the agent replaces the cached look with a 512-slot zero frame and keeps transmitting zero at the normal 40 Hz cadence until fresh frames arrive. This keeps nodes receiving a continuous stream rather than leaving them holding an old look. This is a conservative initial fail-safe, not a claim that one second is an ideal value for every venue. The timeout should become a documented setting only after testing on real fixtures and nodes.

**Important timing invariant:** there must be exactly one owner of network packet scheduling. The browser produces frames; the local agent schedules and transmits them. Do not reintroduce immediate UDP forwarding alongside the periodic agent scheduler, or the output rate will become duplicated and unpredictable.

## Safety model

1. Output starts disarmed.
2. The operator must explicitly confirm arming.
3. The agent validates the protocol and all enabled routes again; browser-side validation is not trusted as the only gate.
4. On arm, the agent transmits a zero frame to each enabled universe before accepting the first live look.
5. Only one connected LUMEN controller may own physical output at a time.
6. Blackout sends zeroed frames and clears the agent's cached look.
7. Resume does not restore the pre-blackout look. It waits for fresh frames from the console.
8. Disarm sends zeroed frames and stops normal output.
9. WebSocket disconnect and LUMEN shutdown send zeroed frames to enabled routes.
10. If a universe stops receiving fresh frames for the watchdog interval, the agent sends zero and drops the stale frame.
11. If the UDP transport reports an error, the UI must show a transport fault and stop normal output rather than claim that the fixtures are receiving data. A successful UDP send callback confirms only that the operating system accepted the datagram; it does not prove that a node received it or that a fixture emitted light.

A software blackout is not a replacement for venue emergency procedures, fixture local controls, a physical DMX splitter/node fail-safe, or a hardware power cut where required.

## Network and hardware commissioning

Start with one computer, one isolated wired Ethernet lighting network, one Art-Net node, one DMX output, and one non-critical fixture or a DMX monitor.

- Avoid Wi-Fi for the first commissioning test.
- Put the computer's wired NIC and node on the same subnet.
- Configure the node to receive the same Art-Net universe that LUMEN is transmitting.
- Prefer unicast to the node's exact IP address for the first test.
- Confirm the node reports incoming DMX and that the DMX monitor sees the expected channel values.
- Select the wired NIC explicitly in LUMEN and verify the displayed local IPv4 address before arming.
- Arm one unicast universe and verify the node's input/status indicators and the DMX monitor's 512-slot data.
- Test blackout, resume (which must wait for a fresh frame), disarm, closing LUMEN, unplugging the network cable, and stopping the browser tab.
- Confirm the node's own loss-of-source behavior when the cable is removed. UDP send callbacks cannot reliably detect a disconnected Ethernet cable, so a local "send succeeded" status must never be treated as proof of link or DMX output.
- Only then add additional universes or test sACN multicast.
- Do not connect a large rig or high-risk fixtures until the route, patch, and blackout behavior are verified.

The Output workspace enumerates active, non-internal IPv4 interfaces from the local machine. The operator can leave the interface on **Automatic OS route** or select a specific interface/address. When selected, the bridge binds a dedicated UDP output socket to that local IPv4 address before it acknowledges arming; if the address disappears or binding fails, arming is rejected. The selected interface is locked while output is armed. Automatic mode binds a wildcard local address and leaves route selection to the operating system.

The output agent reports the selected source address and structured transport-health events. A successful UDP send callback means only that the operating system accepted the datagram; it does not prove that the node received it or that a fixture emitted light. A socket/send error transitions the session to a transport fault, clears cached looks, stops normal output and reports the failure to the console. The operator must explicitly re-arm after correcting the network fault.

## USB adapter discovery and current driver boundary

The bridge inventories Windows USB serial devices through Plug and Play metadata. It reports the friendly device name, VID/PID, serial identity, and internal serial-port path. The Output workspace selects a detected adapter by stable USB identity; the COM port is an internal transport detail and is not entered by the operator. A single FTDI VID/PID 0403:6001 device can be preselected as an **Open TX candidate**, and the chosen identity is remembered locally. Inventory refreshes automatically while USB output is selected. Before arming, the bridge re-enumerates devices and resolves the selected identity to the currently assigned COM port, so a COM-number change does not change the device identity. A missing device is rejected and output is never auto-armed.

VID/PID 0403:6001 identifies an FT232R-family USB serial interface, not proof that the attached adapter is a compatible DMX interface. LUMEN therefore labels it as an Open TX candidate and requires the operator to choose the Open TX driver mode and confirm real output. The current Open TX worker uses the FTDI Virtual COM Port (VCP) driver and 250000 baud, 8N2 serial framing with generated break/mark timing. It does not yet provide the direct FTDI D2XX backend used by some QLC+ configurations. If a device is configured for D2XX and does not expose a COM port, it will not appear in this serial inventory. D2XX support requires a separate backend and driver availability check; no proprietary FTDI DLL is bundled by this implementation.

The software inventory and fake-device tests prove metadata matching and identity resolution only. They do not prove Open TX timing, DMX waveform quality, adapter compatibility, or fixture response. Commission the exact adapter with a DMX monitor before connecting fixtures. Unplugging a selected device must result in worker failure/disarm; reconnecting only refreshes discovery and never auto-arms output.

## Current implementation state

- ArtDmx and sACN packet encoders exist in `src/core/protocols.js`.
- Fixture-to-universe composition and Grand Master scaling exist in `src/core/dmxEngine.js`.
- Output safety and route validation exist in `src/core/outputSafety.js`.
- The local agent is `bridge/server.mjs`; the one-process LUMEN launcher is `local/server.mjs`.
- The browser connects to the local agent using `LocalDmxBridge`.
- Automated tests exercise packet structure, authenticated WebSocket control, UDP forwarding, blackout, resume, sACN, OSC, and Art-Net RDM table parsing.
- The agent owns the only UDP scheduler, keeps zero frames streaming after a watchdog trip, clears cached looks on blackout/disarm, and prevents a second controller from arming concurrently.
- Art-Net ArtPoll node discovery and ArtPollReply parsing are available in the Output workspace.
- Art-Net universe numbers map directly to nonzero Port-Addresses per the current Art-Net 4 specification.

## Known gaps before calling this production-ready

- No physical DMX hardware has been commissioned from this repository's automated tests.
- USB serial discovery and a Windows FT232R/Open TX candidate path are implemented, but no physical USB-DMX adapter has been commissioned. The current backend uses the Windows FTDI Virtual COM Port (VCP) interface; FTDI D2XX-only devices that do not expose a COM port are not supported by this backend.
- Automatic OS routing remains available; explicit IPv4 interface binding is implemented for Art-Net and sACN output. Interface failover while armed is intentionally not automatic.
- Art-Net node discovery is read-only and currently shows basic node names, IPs, port counts and Port-Addresses; node configuration and a full persistent output-node inventory are not implemented.
- sACN per-universe priority, synchronization, source termination, and source-loss behavior need a dedicated review.
- Art-Net and sACN packet parsing should be hardened against malformed or hostile local network traffic.
- WebSocket heartbeat eviction and controller-loss cleanup have automated integration coverage; a formal bounded input/backpressure strategy remains outstanding.
- UDP send callback and output-socket errors are surfaced as structured transport-health events; physical delivery still requires node/DMX monitor verification.
- The 1-second watchdog is an initial safety policy and must be tested with actual network conditions and fixtures.
- A production build should package the local agent and dashboard as one installable LUMEN application, with a clear startup/stop flow and no manually copied token.

## Research and source basis

### Project manuals supplied with LUMEN

- Avolites Titan 15.1 manual: DMX output properties describe output enable, DMX break and mark-after-break timing, extra stop bit, sACN priority, synchronization address, Ethernet adapter selection, Art-Net continuous output, broadcast behavior, and Art-Net overrun behavior.
- grandMA3 User Guide: identifies Art-Net and sACN as Ethernet DMX transports, describes output enable and network interface selection, and lists ANSI E1.11, ANSI E1.31, ANSI E1.20, and Art-Net 4 as relevant standards.
- Daslight 5 manual is included in the project source set; its exact hardware/output details still need a focused review before implementing a device-specific adapter.

### External protocol and adapter references

- Art-Net 4 protocol specification: https://art-net.org.uk/downloads/art-net.pdf
- Art-Net introduction: https://art-net.org.uk/art-net-introduction-and-terminology/
- ESTA ANSI E1.31-2018: https://tsp.esta.org/tsp/documents/docs/ANSI_E1-31-2018.pdf
- Open Lighting Architecture documentation: https://docs.openlighting.org/ola/doc/latest/
- OLA USB DMX plugin device list: https://github.com/OpenLightingProject/ola/blob/master/plugins/usbdmx/README.md
- OLA USB plugin distinctions and platform caveats: https://www.openlighting.org/ola/get-help/ola-faq/

These references support the transport direction; they do not prove compatibility with a specific node or USB interface. Hardware compatibility must be established from the exact manufacturer's documentation and a real test.
