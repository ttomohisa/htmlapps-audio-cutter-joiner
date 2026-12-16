# Architecture

## v1.1.0 runtime

```text
Local File(s)
   |
   +--> File objects kept in clip state
   |
   +--> temporary Blob URL --> HTMLAudioElement --> duration / original playback
   |
   +--> kept ranges --> local PCM16 WAV Blob --> HTMLAudioElement --> prepared preview
   |
   +--> temporary ArrayBuffer --> Web Audio decode --> reduced peak array --> Canvas waveform
   |
   +--> export: clip-by-clip decode/resample to 44.1 kHz stereo
             |--> WAV: PCM 16-bit writer
             |--> MP3: embedded lamejs encoder
             `--> M4A: WebCodecs AAC --> local ISO BMFF/M4A muxer

External server: not used at runtime
Runtime network: blocked by CSP (`connect-src 'none'`)
```

Trim and split operations are non-destructive. Each clip stores source-time boundaries while continuing to reference the original `File`. Split fragments share source metadata and the reduced waveform peak array, so splitting does not duplicate the audio bytes.

Export processes one clip at a time rather than constructing one large decoded sequence AudioBuffer. The current clip is decoded, trimmed and resampled, passed to the selected encoder/writer, then allowed to become collectible before the next clip is processed.

M4A output is feature-detected. If WebCodecs cannot encode `mp4a.40.2`, M4A is disabled and MP3/WAV remain available. The muxer declares 1024-sample AAC-LC frames. Even after a successful capability check, if an output packet reports more than 1024 samples, the export is rejected rather than writing a stretched timeline.

## Build

```text
src/index.template.html
+ app.config.json
+ dependencies.json / dependencies.lock.json
+ pinned lamejs source (verified build cache)
+ LICENSE and licenses/LGPL-3.0.txt (HTML-escaped for offline reading)
        |
        v
build-standalone.ps1
        |
        +--> dist/index.html
        +--> dist/index.self-extract.html
        +--> manifests / size report
        +--> audio-cutter-joiner.html
```

The MP3 encoder is a **build-time** dependency. The generated HTML contains it inline and needs no runtime CDN or network request.

The generated HTML is not an editable source file.

## Duration and preview

The clip list can show the total without decoding every waveform or starting playback. Background metadata results belong to their original sources; a later result must not change the selected clip, restore a removed clip, or replace a known decoded length.

Untrimmed source playback uses the original file. For a trimmed or split clip, the selected range, a junction or the sequence, prepare the sound in advance. Clip boundaries are measured on each source timeline. Editing and splitting a fragment use times relative to its own start.

The preview renderer decodes sources sequentially and uses the WAV export frame boundaries. It writes 44.1 kHz stereo PCM16 to a temporary local WAV Blob, which `sequenceAudio` plays via an object URL. A junction includes at most two seconds from each side. The sound outside each range is absent from the prepared audio: media events update progress, not cut timing. A cancelled preparation must not start playback later. Release the temporary URL when no longer needed.

Prepared previews require approximately 10.6 MB per minute of playback in addition to decoding memory. They share the classic RIFF size limit with WAV export. If preparation fails, do not substitute playback beyond the selected boundaries.
