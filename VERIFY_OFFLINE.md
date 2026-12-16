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
5. Check the edit and preview cases below before exporting.
6. Export and save representative MP3 and WAV files; reopen them and confirm duration/audio.
7. If the browser reports AAC support, try M4A. Reopen any successful file and check its duration and audio against the WAV export. If a packet reports an oversized frame duration, confirm no M4A download is offered, the MP3/WAV guidance follows the active language, and changing formats clears the warning. When AAC is unsupported, confirm M4A is unavailable. In both failure cases, MP3/WAV must remain usable.
8. Confirm no unexpected request appears in DevTools Network during all user operations.
9. In both languages, check the picker focus ring, desktop drop zone and phone-only tab layout. At 720px and below there should be no drop instructions, badge or footer. With a clip focused, Space should select it without starting playback.
10. Open Help, tab through its scrollable body to About and press Space. Check the version and UTC time against the embedded build manifest, open both license texts and verify no playback or seeking occurs behind the dialog. Test the close button, Escape and a backdrop click.
11. Repeat with `dist/index.self-extract.html` and `audio-cutter-joiner.html`. The desktop GitHub link is optional navigation to the repository and requires a connection; it is never loaded automatically.

## Editing and preview checks

- Import two known-duration WAV files at once. Without selecting the second clip or playing anything, check the clip lengths and total. Switch tabs or remove a clip while metadata is pending: no tab switch, stale count or clip resurrection should follow. Check an unreadable file separately.
- Trim both ends. Enter a split point, move it back and forward by 0.1 s, and compare the playhead and field. Split, then enter a time relative to the new fragment and split again. Check an invalid time, the kept boundaries, Reset trim and Undo. Moving the playhead alone must not invalidate a completed export.
- Drag the body of a clip past another clip, then Undo. On touch, compare a tap, a quick swipe and a press-and-hold followed by a drag. Check scrolling, cancellation, first/last placement, Up/Down, Remove and keyboard navigation. An unchanged or cancelled order must preserve Undo and any export. A changed order must invalidate the old export.
- Use distinctive audio just outside the kept ranges. With adjacent kept lengths of 1.1 and 0.9 seconds at 44.1 kHz, listen to each range, the junction and the whole sequence. The two-clip WAV should have 88,200 stereo frames, with the cut at frame 48,510. Compare the prepared preview with the exported audio. Try a longer pair to confirm a junction includes at most two seconds from each side.
- Stop while preparing, change clips, then restart. Neither a late decode nor an old playback event should resume the previous sound. Check pause, resume, seeking and failure recovery as well as the end of a split fragment.

## User data boundary

Audio files are selected from the local device. Temporary Blob URLs are used for playback and saved-result download. The browser checks durations and decodes audio locally for waveform analysis, prepared previews and export. User audio bytes are not sent to the build-time dependency URL or any other external server.
