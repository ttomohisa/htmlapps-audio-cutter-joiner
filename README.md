# Audio Cutter & Joiner

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-audio-cutter-joiner/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-audio-cutter-joiner/actions/workflows/deploy-pages.yml)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-audio-cutter-joiner/)

[日本語版 README](README.ja.md)

Cut audio on the waveform, arrange the clips and save them as one file. Your audio stays on your device.

## 🚀 Live demo

### [Open Audio Cutter & Joiner on GitHub Pages](https://ttomohisa.github.io/htmlapps-audio-cutter-joiner/)

GitHub Pages delivers the initial HTML. After it loads, waveform analysis, editing, preview, and export are processed locally on your device. The audio files you select are not uploaded by the app.

[![Audio Cutter & Joiner screenshot](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-audio-cutter-joiner/)

## Features

- **Trim and split.** Drag the waveform handles, type a time or set a boundary at the playhead. Adjust the split point in 0.1-second steps.
- **Arrange.** Drag a clip into place, press and hold on a touch screen or use the Up and Down buttons. Undo the last trim, split, deletion or reorder.
- **Listen.** Play a selection, check a cut between two clips or hear the sequence from the start.
- **Save.** Export MP3 or WAV locally. M4A is available in browsers with a compatible AAC encoder.
- **Work offline.** A single HTML file includes the Japanese and English interface and the MP3 encoder.

## Quick start

### Use the web demo

Just [open the demo](https://ttomohisa.github.io/htmlapps-audio-cutter-joiner/). No installation or account is required.

### Download one file

Download `audio-cutter-joiner.html` from the [latest release](https://github.com/ttomohisa/htmlapps-audio-cutter-joiner/releases/latest) and open it in your browser. Alternatively, download the smaller `index.self-extract.html`, which unpacks the same app in a browser with `DecompressionStream`. You only need one of these files.

### Use it fully offline (advanced)

1. Download or clone this repository.
2. Double-click `build-standalone.bat` on Windows.
3. The first build downloads the exact `lamejs` source pinned in `dependencies.json` / `dependencies.lock.json`.
4. The SHA-256 is verified before the encoder is embedded.
5. Copy the generated `dist/index.html` wherever you need it and open that single file later without an internet connection.

Python, Node.js, and a local web server are not required for the Windows build.

## Usage

1. Select **Choose audio** to add one or more files. On desktop, you can also drop them onto the picker. The total appears once the app knows all the clip lengths.
2. Select a clip. Drag the handles on the waveform or type **Start** and **End** to choose what to keep. Use **Reset trim** to restore this clip’s original range. For a split clip, this restores only its own fragment.
3. To split, click or tap the waveform, or type a time such as `1.25` or `00:01.250`. Adjust by 0.1 seconds if needed and select **Split here**. Each fragment has its own timeline starting at zero. Part numbers follow the original recording, even after reordering.
4. Drag a clip to its new position. On a touch screen, press and hold the clip before moving it. You can also use the Up and Down buttons. Remove unwanted clips.
5. Use **Preview from start** to hear the sequence. **Preview junction** plays up to two seconds from the end of the selected clip and up to two seconds from the start of the next.
6. In **Export**, choose a format, file name and quality (if applicable). Select **Export audio**, then **Save audio**.

On phones, use the **Clips**, **Edit** and **Export** tabs. Open **How to use & notes** with the question mark in the header. **About this app** shows the version, UTC build time and both licenses, even offline.

### Keyboard shortcuts

These shortcuts work with focus on the waveform. They do not control playback while Help is open.

| Shortcut | Action |
| --- | --- |
| `Space` | Play / pause the selected clip |
| `←` | Seek back 5 seconds |
| `→` | Seek forward 5 seconds |

Use Tab to reach a clip or its controls. Enter or Space selects the clip or activates the focused button. After a reorder, focus stays with the same action where possible, or with the clip if the action is no longer available. After removal, focus moves to a neighbor or the picker. Undo restores the previous clip action when possible. On phones, focus can move to the current tab if the list is hidden.

## Format support

### Input

Input decoding uses the browser's media support. Common files such as MP3, M4A/AAC, WAV, OGG, Opus, and WebM may work, but exact support varies by browser and operating system.

The app skips zero-byte files, WAV files with no samples and audio that rounds to 0 milliseconds. Other files in the same selection stay in order. If nothing is added, you can still save your previous export.

### Output

| Format | Output | Notes |
| --- | --- | --- |
| MP3 | 44.1 kHz stereo, 128 / 192 / 256 / 320 kbps | Encoded locally with the embedded `lamejs` encoder |
| WAV | 44.1 kHz stereo, PCM 16-bit | Written directly in the browser |
| M4A/AAC | 44.1 kHz stereo, 128 / 192 / 256 / 320 kbps | Enabled only when WebCodecs reports AAC (`mp4a.40.2`) encoder support |

M4A export is disabled if the browser reports no AAC support. A positive support check does not guarantee a valid encode: if the reported frame duration exceeds the AAC-LC frame size, the app stops before saving a file with an incorrect timeline. Select MP3 or WAV instead.

## Publishing

[Deploy GitHub Pages](.github/workflows/deploy-pages.yml) verifies the app and publishes `dist/` on a push to `main` or a manual run. For Pages, select **Settings → Pages → Build and deployment → Source → GitHub Actions**.

[Validate standalone HTML](.github/workflows/build-standalone.yml) also runs on pull requests. Only a push to `main` after a successful build runs its release job. With an unused version in `app.config.json`, it creates the corresponding `vX.Y.Z` tag and a GitHub Release with the two verified HTML files. An existing release is left unchanged. See the [changelog](CHANGELOG.md).

## Development and build layout

```text
.
├─ src/index.template.html       # Editable application source
├─ app.config.json               # Application metadata and version
├─ dependencies.json             # Pinned build-time dependency metadata
├─ dependencies.lock.json        # Reviewed SHA-256 lock
├─ build-standalone.bat          # Windows build entry point
├─ build-standalone.ps1          # Standalone HTML builder
├─ audio-cutter-joiner.html      # Generated single-HTML distribution
├─ dist/index.html               # Generated Pages/offline artifact
└─ .github/workflows/
   ├─ build-standalone.yml       # Build validation and versioned releases
   ├─ validate.yml               # Repository validation
   └─ deploy-pages.yml           # GitHub Pages deployment
```

### Update the MP3 encoder dependency

`lamejs` is intentionally pinned to an immutable upstream commit. When updating it, review the new source first, then update the version/URL and SHA-256 together in `dependencies.json` and `dependencies.lock.json`.

To discard the local build cache and download the pinned source again:

```bat
build-standalone.bat -ForceDownload
```

The build process automatically:

- Downloads the pinned MP3 encoder only when it is not already cached
- Verifies the source SHA-256 before embedding it
- Embeds the encoder into the generated HTML
- Rejects unresolved build placeholders
- Verifies the CSP and blocks runtime network APIs
- Generates dependency, self-extract, and size-report manifests
- Generates a self-extracting HTML and verifies that its restored payload matches `dist/index.html` byte-for-byte

## Privacy and runtime network protection

The generated HTML includes a Content Security Policy containing `connect-src 'none'`. The application source does not use runtime `fetch`, XMLHttpRequest, WebSocket, or EventSource. There is no runtime CDN, analytics, telemetry, or remote font dependency.

Selected audio stays in local `File` objects. The app caches reduced waveform peaks, not decoded audio for every clip. To keep the cut points accurate, it prepares temporary audio from the kept ranges for trimmed playback and previews. Preparation uses the same frame boundaries as WAV export and does not change the original files.

The build step may access the pinned `lamejs` URL when the local cache is empty. That build-time download is separate from application runtime.

See [VERIFY_OFFLINE.md](VERIFY_OFFLINE.md) for the release verification procedure.

## Limitations

- Input codec support depends on the browser and operating system.
- M4A/AAC export is unavailable when the browser does not expose a compatible WebCodecs AAC encoder.
- Export currently renders to 44.1 kHz stereo, even when the source uses a different sample rate or channel layout.
- Decoding long recordings can use substantial memory. A prepared preview also needs about 10.6 MB per minute of playback. Preview and WAV output use classic RIFF (under 4 GiB of audio); a browser may run out of resources earlier. Check a junction or try a shorter selection if a whole sequence will not play.
- Undo restores one edit. Changing the sequence clears a previous export or cancels an export in progress. Export again to save the edited version. Moving the playhead alone does not invalidate an export.
- This is a single-sequence cutter and joiner. It does not mix tracks, record audio, apply effects or edit metadata.

## Dependencies

| Library | Version | License | Purpose |
| --- | ---: | --- | --- |
| lamejs | 1.2.1 | LGPL-3.0 | Local MP3 encoding |

The application code is GPL-3.0-licensed. The embedded `lamejs` component remains under LGPL-3.0; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `licenses/LGPL-3.0.txt`.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. Please keep proposals aligned with the focused single-sequence cutter/joiner scope described in [APP_SPEC.md](APP_SPEC.md).

## License

Copyright © 2026 ttomohisa

Application code is licensed under the [GNU General Public License v3](LICENSE). Third-party components retain their own licenses as described in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Verification

Run `scripts/check-repository.ps1` with Node.js 18+ available. It builds the app, checks runtime network restrictions and tests the source, root HTML, standalone HTML and decompressed self-extracting version. Synthetic tests cover editing, preview, WAV samples, export, keyboard focus, layout and Help. Run `node --test tests/icon-brand.test.cjs` after building to check the artwork.

With Playwright and Chromium installed, run `node scripts/mobile-layout.browser.cjs` for rendered layout and interaction checks. See [VERIFY_OFFLINE.md](VERIFY_OFFLINE.md) for native playback, device, offline and saved-file checks.

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.
