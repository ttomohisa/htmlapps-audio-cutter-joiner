# APP_SPEC.md

## Product

- Name: Audio Cutter & Joiner
- Japanese name: 音声カット・結合
- Repository: `ttomohisa/htmlapps-audio-cutter-joiner`
- Current version: `v1.1.1`

## Goal

Provide a small browser app for trimming, splitting, arranging, joining, previewing, and exporting audio without uploading user files.

The final product should feel like one continuous clip workflow rather than separate "cutter" and "joiner" modes:

1. Add one or more audio files.
2. Select a clip and inspect its waveform.
3. Trim or split clips.
4. Remove and reorder clips.
5. Preview the sequence and clip boundaries.
6. Export one audio file.

## Product boundaries

This is not a DAW. Do not turn it into a multitrack editor.

Out of scope unless explicitly reconsidered:

- multitrack mixing
- recording
- EQ / compressor / reverb
- pitch or speed effects
- noise reduction
- AI processing
- beat detection
- full metadata/tag editing

## Privacy

User audio must remain in the browser.

- No runtime CDN.
- No analytics or telemetry.
- No user-file upload.
- No runtime `fetch`, XHR, WebSocket, or EventSource.
- CSP must keep `connect-src 'none'`.
- Third-party code/WASM added later must be pinned and embedded at build time.

The UI may state `完全ローカル処理 / Fully local processing` only while these conditions remain true.

## v1.1.0 acceptance criteria

### Import

- File picker supports multiple audio files.
- Drag & Drop works on desktop.
- Common audio extensions can be selected.
- Unsupported/non-audio selections show a plain-language message.
- Files are kept as `File` objects; the app does not create permanent full-file duplicate buffers.

### Clip list

- Multiple files appear as clips in added order. Look up durations in the background, including for files that are not selected. Show the total as soon as every kept duration is known.
- Late metadata must not change selection, reorder clips, reopen a deleted clip, switch mobile tabs or replace a more accurate duration obtained by decoding.
- Long filenames truncate without horizontal scrolling.
- Selecting a clip updates the preview.
- Removing a clip offers Undo.
- Deleting the selected clip safely selects an adjacent clip when available.
- Enter / Space on a clip row selects that row; descendant buttons retain native activation.
- Re-rendering and reordering preserve the logical clip action when enabled, with the same row as a boundary fallback. Remove and Undo use a surviving/restored clip or visible empty-state/current-tab target.
- Focus restoration preserves existing mobile navigation and does not reclaim focus from a newer user action, modal, edit, or selection during asynchronous Undo.

### Waveform

- Inspecting a waveform decodes the selected source, not every imported file. Preview and export may decode their own inputs separately.
- Waveform peak data is cached; the decoded AudioBuffer is not kept after analysis.
- Waveform is Canvas-based and responsive.
- Click/tap seeks the audio.
- If waveform decoding fails, playback can remain available when the browser can still play the file.

### Playback

- Play / pause and stop are available.
- Seek slider is available.
- Space toggles play/pause outside interactive controls, dialogs and already-handled clip selection events.
- Left/right arrow keys seek 5 seconds.

### Cutter

- Trim start/end are non-destructive edit metadata.
- Waveform handles adjust Start and End.
- Precise time fields accept `mm:ss.mmm`, `h:mm:ss.mmm`, or seconds.
- Start / End can be set from the playhead.
- Playback is constrained to the kept range.
- The split position follows the playhead. Direct time entry and ±0.1 second adjustments use the current fragment’s local timeline, without changing trim boundaries.
- Moving the split point alone does not change the sequence, replace Undo or invalidate a saved result. A successful split creates two clips referencing the same source `File`.
- Split fragments reuse cached source waveform peak data. Prefix their names with part numbers in source order, independent of playback order, so even equally long fragments with truncated file names remain distinguishable when reordered.
- Delete, split, and trim changes provide one-step Undo.
- Reset trim restores the selected clip's exact base boundaries, with one-step Undo. Split fragments restore only their own range. Unknown ranges and already-reset clips disable the action without replacing Undo.
- Reset stops preview and preserves clip/source identity, order, source File objects and cached peaks.
- Successful Reset returns focus from its now-disabled button to the visible Start field or current mobile tab without changing pages. Unrelated or newer focus and modal ownership are preserved; no-op Reset does not move focus.


### Joiner

- Clip order defines the final playback order.
- Drag a clip card to change its position. On touch, press and hold before dragging; normal taps select, and a swipe before the hold scrolls. Buttons must not initiate dragging.
- Show the prospective position before committing on release. Cancelled moves and unchanged positions do not alter order, Undo or the current export.
- Up / Down buttons provide an explicit reorder fallback on touch devices and for keyboard users.
- Reordering is non-destructive and supports one-step Undo.
- Sequence preview plays every clip in the current list order. Prepared playback uses the WAV export frame boundaries, so no audio outside the kept range is played while waiting for an event or the next source.
- Junction preview plays approximately the final 2 seconds of the selected clip followed by the first 2 seconds of the next clip.
- Starting another edit or preview stops sequence playback so two audio elements do not play at once. A late decode must not restart a cancelled preview.
- If the selected ranges cannot be prepared, stop and explain the failure rather than reverting to unbounded playback.
- Total sequence duration is shown when duration metadata is available for all clips. Its whole-second summary rounds the total to millisecond display precision before truncating seconds, avoiding one-sample boundary undercounts without changing exact ranges, playback timing, or export.

### File information

Show when available:

- duration
- file size
- sample rate
- channel count
- extension/type summary

### Responsive UI

Desktop:

- One compact introduction, then the clip, waveform and export panels without a duplicate hero or outer card.
- The footer shows the configured version, GPL-3.0 and a link to the GitHub repository.
- left clip list
- right waveform/preview

Smartphone:

- At 720px and below, hide the brand tagline, local processing badge and desktop-only drop / drag instructions. Keep a prominent multiple-file picker and hide the introduction after importing clips.
- fixed bottom tabs for Clips, Edit, and Export
- no horizontal scroll
- no fixed UI covering the active content, including keyboard-focused export controls
- the narrow header wraps the app title as needed while keeping language and Help actions visible
- selecting a clip opens Edit; a pending load must not redirect a user who switches tabs
- controls remain large enough for touch

### Help dialog

- Opening modal Help locks background page scrolling only while the modal remains open.
- The dialog fits the safe-area viewport; its header and Close button stay visible while only the text body scrolls.
- Wheel and keyboard scrolling can reach the final About disclosure on narrow and short screens. Space and arrow keys in Help never trigger audio shortcuts.
- About shows the configured version, GPL-3.0, UTC build time and the embedded lamejs version/license. Both license texts are available offline.
- Close, Escape, and backdrop dismissal retain native dialog focus behavior.
- The local-processing claim has a decorative shield; the app artwork and favicon stay unchanged.

### Language

- Japanese and English are both included.
- Language can be switched from the header: `EN` in Japanese and `JA` in English, with localized target-language labels and tooltips.
- The version is in About and the desktop footer, never the header. Help and audio-control accessible labels follow the active language.

### Export

- Current clip order and trim boundaries define the exported sequence.
- Valid imports and successful Undo invalidate previous exports. Rejected imports and no-op edits preserve valid results.
- Sequence mutations during an asynchronous export cancel that attempt so obsolete output cannot reappear. The user can export the edited sequence again.
- Output filename is editable and sanitized before download.
- MP3 export is available at 128 / 192 / 256 / 320 kbps using a pinned encoder embedded at build time.
- WAV export is PCM 16-bit, 44.1 kHz stereo.
- M4A/AAC export uses WebCodecs when `mp4a.40.2` encoding is supported by the current browser; unsupported browsers must show a plain-language fallback to MP3/WAV. If any encoded packet reports more than 1024 samples for the configured AAC-LC frame, stop before muxing and offer MP3/WAV without exposing a stale result.
- Export has preparing/encoding/finalizing, cancel, failure, success, and save states.
- Runtime export must make no external network request.
- Export decodes/resamples clip-by-clip instead of keeping one giant final decoded sequence in memory.

## Stable-release scope

v1.0.0 establishes the current cutter/joiner workflow as the stable baseline. Future additions should preserve the simple single-track workflow and remain optional. Candidates such as fade in/out, crossfade, or per-clip volume require a separate product decision and are not part of the current contract.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.1 — Interaction requirements

Skip empty audio files before waveform analysis. Keep valid clips from the same selection and explain how to retry.
