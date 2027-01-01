# Changelog

## Unreleased

- Accept a delayed duration for the selected clip so the total, trim fields and split controls work even if waveform analysis fails.
- Skip WAV files with no samples and clips whose duration rounds to zero milliseconds. Keep the other files in order and preserve the previous export when nothing is added.
- Show localized retry guidance on export failure and keep technical details in the console.

## 1.1.1 - 2026-12-26

- Skip zero-byte audio files before waveform analysis. Keep valid clips from the same selection and explain how to retry.
- Include the source address in offline Help and add a version information copy action with a manual fallback when clipboard access is denied.

## 1.1.0 - 2026-12-16

- Keep trimmed playback and junction previews within the same audio frames as WAV export. Previously a delayed playback event could let a short piece of discarded audio play at a cut.
- Type a split time or move it by 0.1 seconds in either direction. Keep the time controls together and make the start and end actions less prominent.
- Read clip durations after import so the total can appear without playing the sequence or selecting each clip.
- Reorder by dragging the clip itself, or by pressing and holding on a touch screen. Keep the Up and Down buttons and one-step Undo. Number split parts by their position in the original file so they remain identifiable when moved.

- Stop M4A export if an AAC encoder reports oversized frame durations. Offer MP3/WAV instead of saving a file with an invalid timeline.
- Remove the duplicate hero and header version. Move version, UTC build time, and offline app and encoder license texts to About in Help. Keep a compact footer on desktop.
- Simplify the phone file picker and editing labels, expose keyboard focus on the picker, and keep Space and arrow keys in Help or clip selection from triggering playback.

## 1.0.5 - 2026-11-19

- Prevent stale asynchronous clip selection and sequence playback operations from updating the active UI.
- Reduce export decoding memory duplication, include waveform tail samples, and enforce the classic WAV size limit.
- Simplify the Japanese/English hero and Help copy; hide the local-processing badge on phones.
- Align HTML and Japanese/English README license notices with GPL-3.0 for the application and LGPL-3.0 for embedded lamejs.
- Automate versioned Git tag and GitHub Release creation after PR merge.

- Hide the informational footer at phone widths while preserving action controls and the wider-screen footer.

## 1.0.4 - 2026-10-10

- Return focus after successful Reset trim to the visible Start field or current mobile tab, preserving newer focus/modal ownership and existing navigation.
- Round sequence-summary input to millisecond display precision before whole-second formatting, so a one-sample shortfall does not undercount a displayed second or minute.
- Lock background page scrolling while Help is modal and size its independently scrolling text around the fixed header and safe-area viewport.
- Keep the title/version and header actions visible on narrow screens, and reserve mobile focus-scrolling room above the fixed bottom tabs.
- Replace the local-processing badge’s padlock with a decorative shield, preserving the app icon, favicon, and privacy wording.
- Preserve native Enter/Space activation on clip action buttons and logical focus across list re-rendering, reorder, Remove, and Undo, with visible mobile fallback and newer-focus/modal protection.
- Add bilingual clip-keyboard guidance and source-level DOM/focus regression checks.
- Add bilingual Help guidance and layout regression contracts to every shipped representation’s canonical checks. Native keyboard/layout and full audio/save-flow verification remain separate checks.

## 1.0.3 - 2026-10-09

- Normalize the app icon background to `#16624f` with 25% corner radii, and keep the asset, header and favicon consistent without changing the artwork.

## 1.0.2 - 2026-10-09

- Refresh the app icon and favicon with the supplied SVG artwork, preserving the original viewBox and standalone/offline behavior.
- Add icon consistency coverage for the canonical asset, header, and favicon.

## 1.0.1 - 2026-10-07

- Standardized header language targets and localized their accessible labels/tooltips, Help controls, and audio-control labels.
- Bound the visible `vX.Y.Z` header badge to the canonical app version without changing layout or local-processing copy.
- Added header regression coverage across source, readable, self-extract, and root public builds.

- Added Reset trim / 範囲をリセット for the selected clip, with exact split-fragment boundaries and one-step Undo.
- Fixed stale downloadable output after adding more audio, and invalidated cached exports after successful Undo.
- Cancelled in-flight exports when clips change, including waveform dragging, so obsolete results cannot reappear.
- Added dependency-free synthetic-audio regression tests for source and generated HTML, including PCM16 WAV byte checks.

## 1.0.0 - 2026-09-04

- Promoted Audio Cutter & Joiner to the first stable release.
- Finalized local MP3, M4A/AAC (when supported by WebCodecs), and WAV export.
- Confirmed trim, split, delete, reorder, one-step Undo, sequence preview, and junction preview behavior.
- Finalized Japanese/English desktop and smartphone UI, including the mobile Clips / Edit / Export navigation.
- Reworked README documentation for release use, offline operation, privacy boundaries, format support, build layout, and limitations.
- Refreshed release screenshots using representative non-uniform audio so the waveform view is clear.
- Re-ran standalone, self-extract, runtime-network, and export regression checks for the stable build.

## 0.4.0 - 2026-09-04

- Added real sequence export as MP3, M4A/AAC, or WAV.
- Added editable output filename and 128 / 192 / 256 / 320 kbps quality choices for compressed formats.
- Added export preparing, progress, cancel, failure, completion, and save states.
- Added a pinned, SHA-256-verified lamejs build-time dependency that is embedded in standalone HTML for offline MP3 export.
- Added browser-feature-detected AAC encoding via WebCodecs and a local M4A/ISO BMFF muxer.
- Added clip-by-clip decode/resample export to avoid holding one giant final decoded sequence in memory.
- Added the smartphone Export tab and updated JA/EN copy and documentation.


## 0.3.0 - 2026-09-03

- Added desktop drag-and-drop clip reordering with a dedicated drag handle.
- Added explicit Up / Down reordering controls for touch and keyboard-friendly operation.
- Added one-step Undo for clip reordering.
- Added full sequence preview that respects the current clip order and trim ranges.
- Added junction preview for the final ~2 seconds of the selected clip plus the first ~2 seconds of the next clip.
- Added sequence duration/status UI and playback conflict handling.

## 0.2.1 - 2026-09-03

- Fixed the empty dependency array build failure under Windows PowerShell StrictMode.
- Replaced PowerShell 7-only / newer hash and constructor usage in the build path for Windows PowerShell 5.1 compatibility.
- Realigned the header, page intro, workspace surface, buttons, toast, help dialog, spacing, and mobile layout with htmlapps-template v1.2.2.
- Removed development-only status copy from the user-facing workspace.

## 0.2.0 - 2026-09-03

- Added non-destructive Start / End trim ranges.
- Added draggable waveform trim handles and precise time fields.
- Added Set Start / Set End from the current playhead.
- Added kept-range preview with playback clamped to the selected range.
- Added split-at-playhead with shared source files and waveform peak reuse.
- Extended one-step Undo to trim, split, and delete operations.
- Updated smartphone editing UI and JA/EN copy for the Cutter stage.

## 0.1.0 - 2026-09-03

- Added the initial template-based repository structure.
- Added multi-file audio import and desktop Drag & Drop.
- Added clip selection and removal with Undo.
- Added local waveform analysis using Web Audio and reduced peak caching.
- Added native audio preview, seek, stop, and keyboard controls.
- Added responsive desktop/smartphone layouts and JA/EN UI.
- Added strict runtime CSP with `connect-src 'none'`.
- Added standalone and self-extract build/check scripts.
