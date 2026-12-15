# Offline / Local Processing Verification

## Automated guardrails

Run on Windows:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check-repository.ps1
```

The checks verify the generated standalone HTML has no external script/stylesheet resources, no runtime network API calls used by the app source, and a CSP containing:

```text
connect-src 'none'
```

The MP3 encoder may be downloaded during **build** when it is not present in `.cache/`. Its SHA-256 must match `dependencies.lock.json` before it is embedded. This build-time download is not part of application runtime.

## Manual verification

Before a release:

1. Build `dist/index.html` while online if the pinned MP3 encoder is not cached yet.
2. Disconnect the network or use DevTools Network blocking.
3. Open `dist/index.html` directly with `file://`.
4. Add representative audio files.
5. Confirm waveform, trim, split, reorder, full preview, junction preview, remove, and Undo.
6. Export and save representative MP3 and WAV files; reopen them and confirm duration/audio.
7. If the browser reports AAC support, try M4A. Reopen any successful file and check its duration and audio against the WAV export. If a packet reports an oversized frame duration, confirm no M4A download is offered, the MP3/WAV guidance follows the active language, and changing formats clears the warning. When AAC is unsupported, confirm M4A is unavailable. In both failure cases, MP3/WAV must remain usable.
8. Confirm no unexpected request appears in DevTools Network during all user operations.
9. In both languages, check the picker focus ring, desktop drop zone and phone-only tab layout. At 720px and below there should be no drop instructions, badge or footer. With a clip focused, Space should select it without starting playback.
10. Open Help, tab through its scrollable body to About and press Space. Check the version and UTC time against the embedded build manifest, open both license texts and verify no playback or seeking occurs behind the dialog. Test the close button, Escape and a backdrop click.
11. Repeat with `dist/index.self-extract.html` and `audio-cutter-joiner.html`. The desktop GitHub link is optional navigation to the repository and requires a connection; it is never loaded automatically.

## User data boundary

Audio files are selected from the local device. Temporary Blob URLs are used for playback and saved-result download. Web Audio decodes selected audio locally for waveform analysis and export. User audio bytes are not sent to the build-time dependency URL or any other external server.
