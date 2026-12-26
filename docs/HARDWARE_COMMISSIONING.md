# LUMEN hardware commissioning checklist

This procedure is for a controlled bench test. It is not a substitute for venue electrical/safety procedures. Do not start with the full rig.

## 0. Preconditions

- [ ] Use a dedicated, wired lighting network for the first Art-Net test; disable Wi-Fi routing ambiguity if practical.
- [ ] Have a known-good Art-Net-to-DMX node, one DMX cable, and a DMX monitor or one non-critical fixture.
- [ ] Confirm the fixture's exact make/model, selected DMX mode, channel count, and channel table from its own manual.
- [ ] Confirm the fixture's display address and the node's Art-Net Port-Address.
- [ ] Confirm LUMEN's patch universe and start address. The current imported starter patch assumes Universe 1; this is not confirmed by the original transcription.
- [ ] Save and export a copy of the show before changing the patch.
- [ ] Keep fixture intensity at zero while checking routing and channel values.

## 1. Software-only checks

- [ ] Pull the latest `main` branch.
- [ ] Run `npm ci`.
- [ ] Run `npm run lint`.
- [ ] Run `npm test`.
- [ ] Run `npm run build`.
- [ ] Start LUMEN locally with `npm run lumen`.
- [ ] Open the local console URL printed by the launcher.
- [ ] Confirm the local bridge reports connected.
- [ ] Confirm output starts disarmed.
- [ ] Confirm every fixture selected for physical output has an explicitly reviewed profile and operator confirmation.
- [ ] Confirm there are no DMX composition warnings and no address conflicts.
- [ ] Confirm all output-bearing universes have enabled routes.

## 2. First Art-Net node test

1. Connect the PC's wired NIC and the Art-Net node to the same isolated subnet.
2. Configure the node to receive the Port-Address corresponding to the LUMEN output universe. LUMEN currently maps displayed Art-Net universe 1 to Port-Address 0 (the Art-Net Port-Address is zero-based; LUMEN's displayed universe is one-based).
3. Prefer unicast to the node's exact IP address. Avoid broadcast for the first test.
4. Connect a DMX monitor to one node output. Do not connect the full lighting rig yet.
5. In LUMEN, choose Art-Net, configure the one route, connect the local bridge, and explicitly arm output.
6. Confirm the node indicates incoming Art-Net data and the monitor shows a continuous DMX stream.
7. Set one known dimmer channel to a low value and confirm the exact slot and value on the monitor.
8. Change that value, then return it to zero. Confirm the monitor follows.
9. Test Grand Master scaling and verify that only dimmer channels are scaled.
10. Trigger blackout. Confirm all 512 slots are zero.
11. Resume. Confirm the previous look does not return until a fresh console frame is sent.
12. Disarm output and confirm the stream stops or returns to zero according to the receiving node's behavior.

Record the node model, firmware, NIC address, subnet, destination IP, Port-Address, output port, and DMX monitor results.

## 3. One-fixture test

Only after the DMX monitor test passes:

- [ ] Connect one non-critical fixture to the node output.
- [ ] Confirm the fixture address and mode match the LUMEN patch exactly.
- [ ] Confirm intensity remains zero on arm.
- [ ] Test dimmer at a low level.
- [ ] Test each color channel independently and record actual color order.
- [ ] Test shutter/strobe only after confirming the channel map; begin with shutter closed or safe values.
- [ ] Test pan/tilt at conservative values and verify direction, coarse/fine order, and mechanical limits.
- [ ] Test any reset, macro, lamp, or function channels only after reading the fixture manual. Never sweep unknown function channels.
- [ ] Test blackout, disarm, bridge shutdown, browser-tab close, and network cable removal.
- [ ] Verify the fixture does not remain in an unsafe state after each loss condition.

Do not confirm an unverified profile merely because the fixture lights up. Confirm every used attribute and channel against the fixture's actual mode table.

## 4. USB adapter test — separate from Art-Net

The FT232R / `AL00DG31` identification and COM-port visibility do not prove Open DMX compatibility. Do this only as a separate experiment with a DMX monitor and one non-critical fixture.

- [ ] Identify the exact adapter manufacturer/model and obtain its driver/protocol documentation.
- [ ] Confirm whether it is an FTDI VCP serial device intended for Open DMX timing, rather than a proprietary or FTDI bit-bang interface.
- [ ] Confirm the COM port in Windows Device Manager.
- [ ] Close QLC+ and every other application that could own the COM port.
- [ ] Start LUMEN locally on Windows, not from Codespaces or Vercel.
- [ ] Select DMX-USB, scan ports, and choose the exact adapter port.
- [ ] Arm only after confirming the monitor is connected and the fixture is safe.
- [ ] Treat the UI's **USB SERIAL OPEN · DMX SIGNAL UNVERIFIED** message as a serial-port status only.
- [ ] Use the DMX monitor to verify break, mark-after-break, start code, all 512 slots, and stable refresh.
- [ ] Verify channel values change correctly and the output remains stable over at least 10 minutes.
- [ ] Test blackout, disarm, worker error, USB removal, and LUMEN shutdown.
- [ ] Record measured timing and whether the fixture/monitor accepts the signal.

If the adapter does not produce a valid DMX waveform, stop. Do not try random baud rates or channel settings. Identify the correct driver/protocol first.

## 5. Loss and safety tests

Run each with the single test fixture only:

- [ ] Blackout while output is active.
- [ ] Resume after blackout; confirm fresh frames are required.
- [ ] Disarm while output is active.
- [ ] Close the browser tab while output is active.
- [ ] Stop the local LUMEN process with Ctrl+C.
- [ ] Stop/restart the bridge.
- [ ] Disconnect the network cable.
- [ ] Suspend or throttle the browser tab and observe watchdog behavior.
- [ ] Disconnect the USB adapter (only during the separate USB test).
- [ ] Confirm no second LUMEN client can arm concurrently.
- [ ] Confirm output status never claims physical receipt based only on a local socket write or COM-port open.

Document the receiving device's behavior after loss. Some nodes and fixtures hold their last look; software zero output cannot guarantee the receiving hardware's configured loss behavior.

## 6. Expansion gate

Only proceed to additional fixtures/universes after the single-fixture test passes and the results are recorded.

- [ ] Verify every fixture personality and operating mode.
- [ ] Verify every start address and footprint for overlap.
- [ ] Confirm all universe mappings and node output-port assignments.
- [ ] Add one fixture at a time and test each profile.
- [ ] Add additional universes only after the first universe is stable.
- [ ] Repeat blackout and loss tests after any output-path change.
- [ ] Keep a known-good exported show backup.

## Test record

Record date, operator, LUMEN commit SHA, OS, Node version, bridge version, interface model/serial, driver, node model/firmware, network settings, fixture model/mode/address, monitor results, timing, and pass/fail for every step.
