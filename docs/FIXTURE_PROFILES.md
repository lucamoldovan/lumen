# Custom fixture profile format

LUMEN can import a JSON fixture personality from the Patch tab's **Import Fixture Profile JSON** action or author one in the built-in **Profile JSON Editor**. The editor validates the profile before saving it into the show; **Export Profile JSON** writes the selected personality to a portable file. A profile describes one exact operating mode and maps each attribute to an absolute, zero-based channel offset inside its footprint.

Example (generic development personality only):

```json
{
  "id": "custom-example-rgbw",
  "manufacturer": "Example",
  "name": "Example RGBW",
  "mode": "4-channel",
  "channels": 4,
  "verified": false,
  "attributes": {
    "red": { "offset": 0 },
    "green": { "offset": 1 },
    "blue": { "offset": 2 },
    "white": { "offset": 3 }
  }
}
```

Supported attributes include dim, pan, tilt, RGBW, amber, UV, shutter, strobe, zoom, focus, gobo and prism. Each mapping uses a zero-based `offset`. A 16-bit attribute must specify both coarse `offset` and `fineOffset`, with `resolution: 16`; offsets must be unique and remain within the declared channel footprint. Eight-bit mappings default to `resolution: 8`.

Profiles are imported into the current show and included in its portable show file. Imported personalities are unverified by default. LUMEN does not certify channel maps: compare every channel and mode with the manufacturer's official personality before using a profile on real fixtures. Never assign a manufacturer/model profile based on guesswork.
