const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/app-harness.cjs');

async function previewBytes(h) {
  const { audio, sequenceAudio } = h.app.els;
  assert.equal(audio.paused, true, 'the original audio cannot leak into a preview');
  assert.equal(sequenceAudio.paused, false);
  const blob = h.urls.get(sequenceAudio.src);
  assert.ok(blob instanceof Blob, 'the player receives rendered audio, not the original file');
  assert.equal(blob.type, 'audio/wav');
  const wav = Buffer.from(await blob.arrayBuffer());
  assert.equal(wav.readUInt32LE(40), wav.length - 44);
  return wav;
}

test('short selection contains just the retained PCM, bounded without a single timeupdate', async () => {
  const h = loadApp(), [clip] = h.seed(), { els } = h.app;
  h.app.setTrimRange(clip, .4, .5);
  await els.previewSelectionButton.click();
  const wav = await previewBytes(h);
  assert.equal(wav.length, 44 + 4410 * 4);
  for (let offset = 44; offset < wav.length; offset += 4) {
    assert.equal(wav.readInt16LE(offset), 8192);
    assert.equal(wav.readInt16LE(offset + 2), -8192);
  }
  els.sequenceAudio.ended = true;
  els.sequenceAudio.dispatch('ended');
  assert.equal(els.audio.currentTime, .5);
  assert.equal(h.urls.size, 0);
  assert.equal(h.app.state.sequencePlaying, false);
});

test('a reordered sequence has one continuous WAV, byte-identical to the export', async () => {
  const h = loadApp(), [a, b] = h.seed(2), { els } = h.app;
  h.app.setTrimRange(a, .1, .2);
  h.app.setTrimRange(b, .7, .8);
  h.app.moveClip(b.id, -1);
  await h.app.startExport();
  const saved = h.app.state.exportResult;
  await els.previewAllButton.click();
  const wav = await previewBytes(h);
  assert.equal(wav.length, 44 + 8820 * 4);
  assert.equal(wav.readInt16LE(44 + 4409 * 4), 16384);
  assert.equal(wav.readInt16LE(44 + 4410 * 4), 8192);
  assert.ok(wav.equals(Buffer.from(await saved.blob.arrayBuffer())));
  const url = els.sequenceAudio.src;
  els.sequenceAudio.currentTime = .125;
  els.sequenceAudio.dispatch('timeupdate');
  assert.equal(els.sequenceAudio.src, url, 'crossing a boundary must not reload the media');
  assert.equal(h.app.state.sequenceIndex, 1);
  await els.previewAllButton.click();
  assert.deepEqual([...h.urls.keys()], [saved.url], 'only the temporary URL is released');
});

test('junction takes precisely the last/first 88200 rendered frames, including fractional cuts', async () => {
  const h = loadApp(), [a, b] = h.seed(2), { els } = h.app;
  const samples = Float32Array.from({length: 48000 * 8}, (_, i) => Math.sin(i / 5) * .9);
  const decoded = { duration: 8, length: samples.length, sampleRate: 48000, numberOfChannels: 1, getChannelData: () => samples };
  Object.assign(a, {sourceDuration: 8, baseEnd: 4, trimStart: .007, trimEnd: 3.142});
  Object.assign(b, {sourceDuration: 8, baseStart: 4, baseEnd: 8, trimStart: 4.331, trimEnd: 7.879, sourceId:a.sourceId, file:a.file});
  async function render(action) {
    const wait = h.delayDecode(), pending = action();
    await wait.begun;
    wait.resolve(decoded);
    await pending;
  }
  await render(() => h.app.startExport());
  const pcm = Buffer.from(await h.app.state.exportResult.blob.arrayBuffer()).subarray(44);
  const seam = 138254 * 4; // 3.135s at 44.1 kHz rounded to the nearest frame
  assert.equal(pcm.length, (138254 + 156467) * 4);
  await render(() => els.previewJunctionButton.click());
  const preview = (await previewBytes(h)).subarray(44);
  assert.equal(preview.length, 176400 * 4);
  assert.ok(preview.equals(pcm.subarray(seam - 88200 * 4, seam + 88200 * 4)));
});

test('edited Play starts on the requested frame, can pause/resume and stops on seek', async () => {
  const h = loadApp(), [clip] = h.seed(), { els } = h.app;
  h.app.setTrimRange(clip, .25, .75);
  els.seekRange.value = 400;
  els.seekRange.dispatch('input');
  await els.playButton.click();
  const wav = await previewBytes(h);
  assert.equal(wav.length, 44 + 15435 * 4);
  const url = els.sequenceAudio.src;
  els.sequenceAudio.currentTime = .15;
  await els.playButton.click();
  assert.equal(els.sequenceAudio.paused, true);
  await els.playButton.click();
  assert.equal(els.sequenceAudio.paused, false);
  assert.equal(els.sequenceAudio.src, url);
  els.seekRange.value = 50;
  els.seekRange.dispatch('input');
  assert.equal(els.audio.currentTime, .05);
  assert.equal(els.audio.paused, true);
  assert.equal(els.sequenceAudio.paused, true);
  assert.equal(h.urls.size, 0);
});

test('ordinary playback stays native, but accepting a trim stops the original', async () => {
  const h = loadApp(), [clip] = h.seed(), { els } = h.app;
  await els.playButton.click();
  assert.equal(els.audio.paused, false);
  h.app.setTrimRange(clip, .2, .4);
  assert.equal(els.audio.paused, true);
  assert.equal(h.urls.size, 0);
});

for (const edit of ['stop', 'reorder', 'delete', 'trim', 'seek', 'add', 'switch']) {
  test('delayed preview cannot reappear after ' + edit, async () => {
    const h = loadApp(), [a, b] = h.seed(2), { els } = h.app;
    const gate = h.delayDecode(), pending = els.previewAllButton.click();
    assert.equal(await Promise.race([gate.begun.then(() => true), pending.then(() => false)]), true, 'preview must decode');
    if (edit === 'stop') await els.previewAllButton.click();
    if (edit === 'reorder') h.app.moveClip(a.id, 1);
    if (edit === 'delete') h.app.removeClip(b.id);
    if (edit === 'trim') h.app.setTrimRange(a, .1, .2);
    if (edit === 'seek') await h.press(els.waveCanvas, 'ArrowRight');
    if (edit === 'add') await h.app.addFiles([h.file('new.wav')]);
    if (edit === 'switch') await h.app.selectClip(b.id);
    const message = els.toastMessage.textContent;
    gate.reject(new Error('obsolete decode'));
    await pending;
    assert.equal(els.toastMessage.textContent, message);
    assert.equal(h.app.state.sequencePlaying, false);
    assert.equal(els.sequenceAudio.paused, true);
    assert.equal(els.audio.paused, true);
    assert.equal([...h.urls.values()].filter(v => v instanceof Blob).length, 0);
  });
}

test('decode rejection cannot play removed audio; a retry can start normally', async () => {
  const h = loadApp(), [clip] = h.seed(), { els } = h.app;
  h.app.setTrimRange(clip, .25, .55);
  const gate = h.delayDecode(), pending = els.playButton.click();
  assert.equal(await Promise.race([gate.begun.then(() => true), pending.then(() => false)]), true, 'preview must decode');
  gate.reject(new Error('unreadable audio'));
  await pending;
  assert.equal(els.audio.paused, true);
  assert.equal(els.sequenceAudio.paused, true);
  assert.equal(h.app.state.sequencePlaying, false);
  assert.equal(h.urls.size, 0);
  assert.match(els.toastMessage.textContent, /preview/i);
  await els.playButton.click();
  assert.equal((await previewBytes(h)).length, 44 + 13230 * 4);
});

test('a browser requiring a second tap plays the prepared audio without re-decoding', async () => {
  const h = loadApp(), [clip] = h.seed(), { els } = h.app;
  h.app.setTrimRange(clip, .25, .55);
  const play = els.sequenceAudio.play;
  els.sequenceAudio.play = () => Promise.reject(new DOMException('gesture required', 'NotAllowedError'));
  await els.previewSelectionButton.click();
  const url = els.sequenceAudio.src;
  assert.ok(h.urls.get(url) instanceof Blob);
  assert.equal(els.audio.paused, true);
  assert.equal(els.sequenceAudio.paused, true);
  els.sequenceAudio.play = play;
  await els.previewSelectionButton.click();
  assert.equal(els.sequenceAudio.src, url);
  assert.equal(els.sequenceAudio.paused, false);
  await els.stopButton.click();
  assert.equal(h.urls.size, 0);
});

test('a quick pause of native playback ignores its interrupted play promise', async () => {
  const h = loadApp(); h.seed();
  const { audio, playButton, toastMessage } = h.app.els;
  const before = toastMessage.textContent;
  let rejectPlay;
  audio.play = function () {
    this.paused = false;
    return new Promise((_, reject) => { rejectPlay = reject; });
  };
  const pending = playButton.click();
  await playButton.click();
  rejectPlay(new DOMException('interrupted', 'AbortError'));
  await pending;
  assert.equal(audio.paused, true);
  assert.equal(toastMessage.textContent, before);
});

test('media-level pause and resume update transport without replacing the prepared URL', async () => {
  const h = loadApp(); h.seed();
  const { sequenceAudio, previewAllButton, playUse } = h.app.els;
  await previewAllButton.click();
  const url = sequenceAudio.src;
  sequenceAudio.pause(); sequenceAudio.dispatch('pause');
  assert.equal(playUse.getAttribute('href'), '#i-play');
  await sequenceAudio.play(); sequenceAudio.dispatch('play');
  assert.equal(playUse.getAttribute('href'), '#i-pause');
  assert.equal(sequenceAudio.src, url);
  sequenceAudio.error = new Error('media read failed'); sequenceAudio.dispatch('error');
  assert.equal(sequenceAudio.paused, true);
  assert.equal(h.urls.size, 0);
});

test('a late successful decode from the old edit cannot replace a newer preview', async () => {
  const h = loadApp(), [clip] = h.seed(), { els } = h.app;
  const gate = h.delayDecode(), stale = els.previewAllButton.click();
  await gate.begun;
  h.app.setTrimRange(clip, .7, .8);
  const fresh = els.previewSelectionButton.click();
  gate.resolve();
  await Promise.all([stale, fresh]);
  const wav = await previewBytes(h);
  assert.equal(wav.length, 44 + 4410 * 4);
  assert.equal(wav.readInt16LE(44), 16384);
  assert.equal(h.urls.size, 1);
  assert.equal(h.revoked.length, 0, 'the old decode must never produce a URL');
});

test('a preview exceeding RIFF capacity fails before allocating or reading samples', async () => {
  const h = loadApp(), [clip] = h.seed(), { els } = h.app;
  const duration = 25000;
  Object.assign(clip, {sourceDuration: duration, baseEnd: duration, trimEnd: duration});
  const gate = h.delayDecode(), pending = els.previewAllButton.click();
  await gate.begun;
  let read = false;
  gate.resolve({duration, sampleRate: 44100, numberOfChannels: 1, length: duration * 44100, getChannelData() { read = true; throw new Error('unexpected read'); }});
  await pending;
  assert.equal(read, false);
  assert.equal(h.app.state.sequencePlaying, false);
  assert.equal(h.urls.size, 0);
  assert.match(els.toastMessage.textContent, /preview/i);
});
