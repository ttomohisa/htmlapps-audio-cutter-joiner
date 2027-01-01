const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/app-harness.cjs');
const reset = h => { assert.ok(h.app.els.resetTrimButton, 'Reset trim control exists'); return h.app.els.resetTrimButton.click(); };
const range = clip => [clip.trimStart, clip.trimEnd];
const samplesUnchanged = h => h.channels.forEach((c, i) => assert.equal(Buffer.from(c.buffer).toString('hex'), h.originalSamples[i]));
async function exported(h) { await h.app.startExport(); assert.ok(h.app.state.exportResult, 'export succeeded'); return h.app.state.exportResult; }
function cleared(h, result) { assert.equal(h.app.state.exportResult, null); assert.equal(h.app.els.exportResult.hidden, true); assert.ok(h.revoked.includes(result.url)); h.app.downloadExport(); assert.equal(h.downloads.length, 0); }

// These execute production handlers and WAV writing. DOM, media playback and decoding are doubles.
test('reset restores only selected clip exact base bounds and can be undone once', async () => {
  const h = loadApp(), clips = h.seed(2), clip = clips[0]; h.app.setTrimRange(clip, .25, .75);
  const file = clip.file, peaks = clip.peaks, ids = clips.map(c => c.id), sourceId = clip.sourceId;
  const before = await exported(h); h.app.state.sequencePlaying = true; h.app.els.sequenceAudio.paused = false; h.app.els.audio.paused = false;
  reset(h); assert.deepEqual(range(clip), [0, 1]); assert.equal(h.app.state.sequencePlaying, false); assert.equal(h.app.els.sequenceAudio.paused, true); assert.equal(h.app.els.audio.paused, true);
  assert.equal(h.app.state.selectedId, clip.id); assert.equal(clip.sourceId, sourceId); assert.equal(clip.file, file); assert.equal(clip.peaks, peaks); assert.deepEqual(clips.map(c => c.id), ids); assert.deepEqual(range(clips[1]), [0, 1]); cleared(h, before);
  assert.equal(h.app.els.toastAction.hidden, false); await h.app.undoLast(); assert.deepEqual(range(clip), [.25, .75]); assert.equal(h.app.state.undo, null); samplesUnchanged(h);
});
test('reset split fragment never expands to the whole source', async () => {
  const h = loadApp(); const [source] = h.seed(); h.app.els.audio.currentTime = .5; await h.app.splitAtPlayhead();
  const right = h.app.state.clips[1]; h.app.setTrimRange(right, .6, .9); reset(h);
  assert.deepEqual(range(right), [.5, 1]); assert.equal(right.file, source.file); assert.equal(right.peaks, source.peaks); assert.deepEqual(range(h.app.state.clips[0]), [0, .5]);
  await h.app.undoLast(); assert.deepEqual(range(right), [.6, .9]);
});
test('reset restores submillisecond source bounds without trim tolerance', () => {
  const h = loadApp(), [clip] = h.seed(); clip.baseStart = .10001; clip.baseEnd = .90009; clip.trimStart = .10002; clip.trimEnd = .90008; h.app.renderSelectedMeta(); reset(h); assert.deepEqual(range(clip), [.10001, .90009]);
});
test('repeated and untrimmed reset retain Undo and valid output', async () => {
  const h = loadApp(), [clip] = h.seed(); h.app.setTrimRange(clip, .25, .75); reset(h); const undo = h.app.state.undo; const result = await exported(h);
  assert.equal(h.app.els.resetTrimButton.disabled, true); reset(h); h.app.resetTrim(); assert.equal(h.app.state.undo, undo); assert.equal(h.app.state.exportResult, result); assert.equal(h.revoked.includes(result.url), false);
});
test('missing selection or unknown bounds disable reset without changing Undo', () => {
  const h = loadApp(); assert.ok(h.app.els.resetTrimButton); assert.equal(h.app.els.resetTrimButton.disabled, true);
  const [clip] = h.seed(); clip.sourceDuration = NaN; clip.baseEnd = NaN; clip.trimEnd = NaN; const undo = { sentinel: true }; h.app.state.undo = undo; h.app.renderSelectedMeta(); assert.equal(h.app.els.resetTrimButton.disabled, true); h.app.resetTrim(); assert.equal(h.app.state.undo, undo); assert.ok(Number.isNaN(clip.baseEnd));
});
test('reset labels and fragment guidance are present in both languages', () => {
  const h = loadApp(); for (const [lang, label, fragment] of [['en', 'Reset trim', 'fragment'], ['ja', '範囲をリセット', '分割']]) { h.app.applyLanguage(lang); assert.equal(h.app.I18N[lang].resetTrim, label); assert.ok(h.app.I18N[lang].resetTrimHelp.includes(fragment)); assert.ok(h.i18nElements.some(el => el.dataset.i18n === 'resetTrimHelp' && el.textContent === h.app.I18N[lang].resetTrimHelp)); }
});
// The focus double drops focus when a control disables itself, as observed in
// the native Reset audit. Handler tests cover ownership; browser checks cover visibility.
async function focusedReset(width = 1024) {
  const h = loadApp({ width }), [clip] = h.seed(); await h.app.selectClip(clip.id);
  h.app.setTrimRange(clip, .25, .75); h.app.els.resetTrimButton.focus();
  assert.ok(h.document.activeElement === h.app.els.resetTrimButton, 'expected focus owner is retained or restored'); return { h, clip };
}
for (const width of [1024, 320]) for (const activation of ['click', 'Enter', ' ']) test(`focused Reset at ${width}px restores visible Start after ${JSON.stringify(activation)}`, async () => {
  const { h, clip } = await focusedReset(width), page = h.app.state.mobilePage;
  if (activation === 'click') await reset(h); else await h.press(h.app.els.resetTrimButton, activation);
  assert.equal(h.app.els.resetTrimButton.disabled, true); assert.deepEqual(range(clip), [0, 1]);
  assert.ok(h.document.activeElement === h.app.els.trimStartInput, 'expected focus owner is retained or restored'); assert.ok(h.document.activeElement.isConnected); assert.ok(h.document.activeElement.getClientRects().length); assert.equal(h.document.activeElement.disabled, false);
  assert.equal(h.app.state.mobilePage, page); assert.equal(h.app.state.undo.type, 'trim'); assert.equal(h.app.state.selectedId, clip.id);
});
for (const reason of ['hidden', 'disabled', 'detached']) test(`focused Reset uses the current mobile tab when Start is ${reason}`, async () => {
  const { h, clip } = await focusedReset(320);
  if (reason === 'hidden') h.app.els.trimStartInput.hidden = true;
  if (reason === 'disabled') h.app.els.trimStartInput.disabled = true;
  if (reason === 'detached') h.app.els.trimStartInput.remove();
  await reset(h); assert.deepEqual(range(clip), [0, 1]); assert.equal(h.app.state.mobilePage, 'editor');
  assert.ok(h.document.activeElement === h.document.querySelector('.mobile-tab.is-active'), 'expected focus owner is retained or restored'); assert.ok(h.document.activeElement.getClientRects().length);
});
test('focused Reset follows a newly visible mobile tab without navigating back to hidden Edit', async () => {
  const { h, clip } = await focusedReset(320), pause = h.app.els.sequenceAudio.pause;
  h.app.els.sequenceAudio.pause = function () { pause.call(this); h.app.setMobilePage('export'); };
  await reset(h); assert.deepEqual(range(clip), [0, 1]); assert.equal(h.app.state.mobilePage, 'export');
  assert.equal(h.document.activeElement.dataset.pageTarget, 'export'); assert.ok(h.document.activeElement.getClientRects().length);
});
test('focused Reset does not attempt to focus an invisible fallback', async () => {
  const { h } = await focusedReset(320); h.app.els.trimStartInput.hidden = true; h.document.querySelector('.mobile-tab.is-active').hidden = true;
  await reset(h); assert.ok(h.document.activeElement === h.document.body, 'expected focus owner is retained or restored'); assert.equal(h.app.state.mobilePage, 'editor');
});
test('no-op Reset retains its existing owner, Undo, and export', async () => {
  const { h, clip } = await focusedReset(); clip.trimStart = clip.baseStart; clip.trimEnd = clip.baseEnd;
  const undo = h.app.state.undo, result = await exported(h); await reset(h);
  assert.ok(h.document.activeElement === h.app.els.resetTrimButton, 'expected focus owner is retained or restored'); assert.equal(h.app.state.undo, undo); assert.equal(h.app.state.exportResult, result); assert.equal(h.revoked.includes(result.url), false);
});
test('Reset invoked while another field owns focus does not steal it', async () => {
  const { h, clip } = await focusedReset(); h.app.els.outputNameInput.focus(); await reset(h);
  assert.deepEqual(range(clip), [0, 1]); assert.ok(h.document.activeElement === h.app.els.outputNameInput, 'expected focus owner is retained or restored');
});
for (const newerOwner of ['field', 'blurred-field', 'modal', 'closed-modal']) test(`Reset preserves a newer ${newerOwner} during its handler`, async () => {
  const { h, clip } = await focusedReset(), pause = h.app.els.sequenceAudio.pause;
  h.app.els.sequenceAudio.pause = function () {
    pause.call(this);
    if (newerOwner === 'field' || newerOwner === 'blurred-field') { h.app.els.outputNameInput.focus(); if (newerOwner === 'blurred-field') h.app.els.outputNameInput.blur(); }
    else { h.app.els.helpDialog.showModal(); if (newerOwner === 'closed-modal') h.app.els.helpDialog.close(); }
  };
  await reset(h); assert.deepEqual(range(clip), [0, 1]);
  const expected = newerOwner === 'field' ? h.app.els.outputNameInput : newerOwner === 'modal' ? h.app.els.helpClose : h.document.body;
  assert.ok(h.document.activeElement === expected, 'expected focus owner is retained or restored'); if (newerOwner === 'modal') assert.equal(h.app.els.helpDialog.open, true);
});

for (const [total, expected] of [[5 - 1 / 44100, '0:05'], [4.9994, '0:04'], [4.75, '0:04'], [5 + 1 / 44100, '0:05'], [60 - 1 / 44100, '1:00'], [59.9994, '0:59'], [60.25, '1:00'], [120 - 1 / 44100, '2:00']]) test(`sequence summary rounds ${total} to millisecond precision before showing ${expected}`, () => {
  const h = loadApp(), [clip] = h.seed(); clip.sourceDuration = total; clip.baseEnd = total; clip.trimEnd = total;
  const before = range(clip); h.app.renderClips();
  assert.equal(h.app.els.sequenceSummary.textContent, `1 clip · ${expected} total`); assert.equal(h.app.totalKeptDuration(), total); assert.deepEqual(range(clip), before);
  h.app.applyLanguage('ja'); assert.equal(h.app.els.sequenceSummary.textContent, `1件 · 合計 ${expected}`); assert.equal(h.app.totalKeptDuration(), total);
});
test('clip list, export count and pending duration agree on singular and plural labels', () => {
  const h = loadApp();
  for (const count of [1, 2]) {
    const [clip] = h.seed(count);
    clip.sourceDuration = clip.baseEnd = clip.trimEnd = NaN;
    for (const lang of ['en', 'ja']) {
      h.app.applyLanguage(lang);
      const expected = lang === 'ja' ? count + '件' : (count === 1 ? '1 clip' : '2 clips');
      assert.equal(h.app.els.clipCount.textContent, expected);
      assert.equal(h.app.els.exportSummaryMain.textContent, expected);
      assert.ok(h.app.els.sequenceSummary.textContent.startsWith(expected + ' · '));
    }
  }
});
test('one-sample sequence correction leaves playback floor, exact ranges, and export precision unchanged', () => {
  const h = loadApp(), clips = h.seed(5), last = clips.at(-1); last.trimEnd = 1 - 1 / 44100;
  h.app.renderClips(); assert.equal(h.app.els.sequenceSummary.textContent, '5 clips · 0:05 total'); assert.equal(h.app.els.exportSummaryTime.textContent, '0:05.000 total');
  assert.equal(h.app.totalKeptDuration(), 5 - 1 / 44100); assert.equal(last.trimEnd, 1 - 1 / 44100);
  h.app.els.audio.currentTime = 1 - 1 / 44100; h.app.els.audio.dispatch('timeupdate'); assert.equal(h.app.els.currentTime.textContent, '0:00');
});
test('valid import revokes old WAV and fresh output includes both clips', async () => {
  const h = loadApp(); h.seed(); const old = await exported(h); assert.equal(old.blob.size, 176444);
  await h.app.addFiles([h.file('added.wav')]); await h.app.selectClip(h.app.state.clips[1].id); cleared(h, old);
  const fresh = await exported(h); assert.equal(fresh.duration, 2); assert.equal(fresh.blob.size, 352844); const view = new DataView(await fresh.blob.arrayBuffer()); assert.equal(view.getUint32(40, true), 352800); samplesUnchanged(h);
});
test('rejected import, empty import, selection, language and no-op edits preserve export', async () => {
  const h = loadApp(); h.seed(2); const old = await exported(h); await h.app.addFiles([{ name: 'no.txt', type: 'text/plain' }]); await h.app.addFiles([]); await h.app.selectClip('clip-1'); h.app.applyLanguage('ja'); h.app.setTrimRange(h.app.state.clips[1], 0, 1); h.app.moveClip('clip-0', -1); h.app.reorderClip('clip-0', 'clip-1', false); await h.app.undoLast(); assert.equal(h.app.state.exportResult, old); assert.equal(h.revoked.includes(old.url), false);
});

function wavFile(h, frames, { name = 'test.wav', junk = 0, trailing = 0 } = {}) {
  const header = Buffer.from(h.app.wavHeader(frames * 4));
  const extra = Buffer.alloc(junk ? 8 + junk + (junk % 2) : 0);
  if (junk) { extra.write('JUNK'); extra.writeUInt32LE(junk, 4); }
  header.writeUInt32LE(36 + extra.length + frames * 4 + trailing, 4);
  return Object.assign(new Blob([header.subarray(0, 36), extra, header.subarray(36), Buffer.alloc(frames * 4 + trailing)], { type: 'audio/wav' }), { name });
}
for (const language of ['en', 'ja']) {
  test('zero-byte audio is skipped with retry guidance and preserves a saved export (' + language + ')', async () => {
    const h = loadApp({ language }), { els, state } = h.app;
    const empty = { ...h.file(), size: 0 };
    await h.app.addFiles([empty]);
    assert.equal(state.clips.length, 0);
    assert.equal(h.urls.size, 0);
    assert.ok(els.toast.classList.contains('show'));
    assert.match(els.toastMessage.textContent, language === 'ja' ? /空.*除外.*別のファイル/ : /Skipped empty.*[Cc]hoose another file/);
    assert.doesNotMatch(els.toastMessage.textContent, /追加しました|added/i);
    h.seed();
    const old = await exported(h);
    await h.app.addFiles([empty]);
    assert.equal(state.exportResult, old);
    assert.ok(h.urls.has(old.url));
    assert.equal(els.exportResult.hidden, false);
  });
  test('mixed import keeps valid WAVs in order and explains both outcomes (' + language + ')', async () => {
    const h = loadApp({ language }), { els, state } = h.app;
    const first = wavFile(h, 44100, { name: 'first.wav' }), second = wavFile(h, 44100, { name: 'second.wav', junk: 5 });
    await h.app.addFiles([{ ...h.file(), size: 0 }, first, wavFile(h, 0, { trailing: 4 }), second]);
    assert.deepEqual(Array.from(state.clips, clip => clip.file), [first, second]);
    assert.equal(state.selectedId, state.clips[0].id);
    assert.equal(h.app.totalKeptDuration(), 2);
    assert.match(els.toastMessage.textContent, language === 'ja' ? /空.*除外.*有効.*追加しました.*別のファイル/ : /Skipped empty.*added.*valid.*[Cc]hoose another file/i);
  });
}
test('header-only WAVs, empty data chunks and sub-millisecond zero displays are rejected before analysis', async () => {
  const h = loadApp(), { state, els } = h.app;
  const files = [wavFile(h, 0), wavFile(h, 0, { trailing: 4 }), wavFile(h, 0, { junk: 65537 }), wavFile(h, 22)];
  for (const file of files) file.arrayBuffer = () => assert.fail('must not read the full file for waveform analysis');
  await h.app.addFiles(files);
  assert.equal(state.clips.length, 0);
  assert.equal(state.currentUrl, null);
  assert.equal(els.exportButton.disabled, true);
  assert.deepEqual(h.errors, []);
  h.seed();
  const old = await exported(h);
  await h.app.addFiles(files);
  assert.equal(state.clips.length, 1);
  assert.equal(state.exportResult, old);
  assert.equal(h.revoked.includes(old.url), false);
});
test('a short WAV that displays as one millisecond is still audio, even when silent', async () => {
  const h = loadApp(), short = wavFile(h, 23, { junk: 1 });
  h.seed();
  const old = await exported(h);
  await h.app.addFiles([wavFile(h, 0), short]);
  assert.equal(h.app.state.clips.length, 2);
  assert.equal(h.app.state.clips[1].file, short);
  cleared(h, old);
});
test('a sub-millisecond container duration is rejected before analysis or export invalidation', async () => {
  const h = durationHarness([2 / 44100, 2 / 44100]), { state, els } = h.app;
  const file = { name: 'short.flac', type: 'audio/flac', size: 8301, arrayBuffer() { assert.fail('unexpected decode'); } };
  els.audio.duration = 2 / 44100;
  await h.app.addFiles([file]);
  assert.equal(state.clips.length, 0);
  assert.equal(h.urls.size, 0);
  assert.deepEqual(h.errors, []);
  h.seed();
  const old = await exported(h);
  await h.app.addFiles([file, file]);
  assert.equal(state.clips.length, 1);
  assert.equal(state.exportResult, old);
  assert.equal(h.urls.size, 1);
  assert.ok(h.urls.has(old.url));
  assert.equal(els.toastMessage.textContent, h.app.I18N.en.emptyAudio);
});
test('a background empty clip does not replace Undo or change the selected clip', async () => {
  const h = durationHarness([2 / 44100, 1]), { state, els } = h.app, [first] = h.seed();
  await h.app.selectClip(first.id);
  const gate = h.delayMetadata();
  const file = { name: 'short.flac', type: 'audio/flac', size: 8301 };
  await h.app.addFiles([file, h.file()]); await gate.begun;
  h.app.setTrimRange(first, .1, .8);
  const undo = state.undo;
  els.trimStartInput.focus(); els.trimStartInput.value = '0.12';
  gate.resolve(); await flush();
  assert.equal(state.clips.length, 2);
  assert.equal(state.selectedId, first.id);
  assert.equal(state.undo, undo);
  assert.equal(els.toastAction.hidden, false);
  assert.equal(els.trimStartInput.value, '0.12');
  assert.equal(els.toastMessage.textContent, h.app.I18N.en.emptyAudioMixed);
  assert.deepEqual([...h.urls.keys()], [state.currentUrl]);
});
test('a decoder reporting no frames cannot produce a waveform or a saved WAV', async () => {
  const h = loadApp(), { state, els } = h.app;
  const empty = { length: 0, duration: 0, getChannelData() { assert.fail('no samples'); } };
  const analysis = h.delayDecode(), adding = h.app.addFiles([h.file()]);
  await analysis.begun;
  analysis.resolve(empty); await adding;
  assert.equal(state.clips.length, 0);
  assert.equal(els.editorShell.hidden, true);
  assert.equal(h.urls.size, 0);
  h.seed();
  const rendering = h.delayDecode(), pending = h.app.startExport();
  await rendering.begun;
  rendering.resolve(empty); await pending;
  assert.equal(state.exportResult, null);
  assert.equal(els.exportError.textContent, h.app.I18N.en.exportFailed);
});
test('delayed WAV checks preserve import order and a newer mobile tab', async () => {
  const h = loadApp({ width: 320 }), { state } = h.app;
  const first = h.file('first.wav'), second = h.file('second.wav');
  const slice = first.slice;
  let resume;
  const wait = new Promise(resolve => { resume = resolve; });
  first.slice = (...args) => ({ arrayBuffer: async () => { await wait; return slice(...args).arrayBuffer(); } });
  const adding = h.app.addFiles([first]);
  const next = h.app.addFiles([second]);
  h.app.setMobilePage('export');
  resume(); await Promise.all([adding, next]);
  assert.deepEqual(Array.from(state.clips, clip => clip.file), [first, second]);
  assert.equal(state.mobilePage, 'export');
});
for (const action of ['trim', 'split', 'delete', 'reorder']) test(`successful ${action} Undo invalidates output (source-level history case)`, async () => {
  const h = loadApp(); h.seed(action === 'trim' || action === 'split' ? 1 : 2);
  if (action === 'trim') h.app.setTrimRange(h.app.state.clips[0], .25, .75);
  if (action === 'split') { h.app.els.audio.currentTime = .5; await h.app.splitAtPlayhead(); }
  if (action === 'delete') h.app.removeClip('clip-1');
  if (action === 'reorder') h.app.moveClip('clip-1', -1);
  const old = await exported(h); await h.app.undoLast(); cleared(h, old); assert.equal(h.app.state.undo, null);
});
for (const action of ['import', 'trim', 'reset', 'delete', 'reorder', 'undo', 'drag']) test(`mutation during pending export discards obsolete ${action} result and permits retry`, async () => {
  const h = loadApp(); const [clip] = h.seed(2); h.app.setTrimRange(clip, .25, .75);
  const gate = h.delayDecode(), pending = h.app.startExport(); await gate.begun;
  if (action === 'import') await h.app.addFiles([h.file('extra.wav')]);
  if (action === 'trim') h.app.setTrimRange(clip, .1, .9);
  if (action === 'reset') reset(h);
  if (action === 'delete') h.app.removeClip('clip-1');
  if (action === 'reorder') h.app.moveClip('clip-1', -1);
  if (action === 'undo') await h.app.undoLast();
  if (action === 'drag') { h.app.state.dragHandle = 'start'; h.app.els.waveCanvas.getBoundingClientRect = () => ({ width: 100, height: 0, left: 0 }); h.app.els.waveCanvas.dispatch('pointermove', { clientX: 10 }); }
  gate.resolve(); await pending; assert.equal(h.app.state.exportResult, null); assert.equal(h.app.state.exporting, false); assert.equal(h.app.els.exportProgress.hidden, true); assert.equal(h.app.els.exportError.hidden, true); assert.equal(h.errors.length, 0); await exported(h); samplesUnchanged(h);
});
test('rejected import during pending export does not cancel valid output', async () => {
  const h = loadApp(); h.seed(); const gate = h.delayDecode(), pending = h.app.startExport(); await gate.begun;
  await h.app.addFiles([]);
  await h.app.addFiles([{ ...h.file(), size: 0 }, wavFile(h, 0, { trailing: 4 })]);
  gate.resolve(); await pending; assert.ok(h.app.state.exportResult);
});
test('cancelled export stays discarded when decoder finishes; retry succeeds', async () => {
  const h = loadApp(); h.seed(); const gate = h.delayDecode(), pending = h.app.startExport(); await gate.begun; h.app.cancelExport(); gate.resolve(); await pending; assert.equal(h.app.state.exportResult, null); assert.equal(h.app.state.exporting, false); assert.equal(h.app.els.exportError.hidden, true); await exported(h);
});
for (const language of ['ja', 'en']) test('export errors show localized guidance and allow retry (' + language + ')', async () => {
  const h = loadApp({ language }), { els, state, I18N } = h.app;
  h.seed();
  const gate = h.delayDecode(), pending = h.app.startExport();
  await gate.begun;
  const error = new Error('synthetic decode failure');
  gate.reject(error); await pending;
  assert.equal(state.exportResult, null);
  assert.equal(els.exportError.hidden, false);
  assert.equal(els.exportError.textContent, I18N[language].exportFailed);
  assert.deepEqual(h.errors, [error], 'technical details remain in the console');
  const other = language === 'ja' ? 'en' : 'ja';
  h.app.applyLanguage(other);
  assert.equal(els.exportError.textContent, I18N[other].exportFailed);
  await exported(h);
  assert.equal(els.exportError.hidden, true);
});
test('real WAV bytes reflect trim and reset while original channel samples stay untouched', async () => {
  const h = loadApp(), [clip] = h.seed(); h.app.setTrimRange(clip, .25, .75); const trimmed = await exported(h); assert.equal(trimmed.blob.size, 88244);
  reset(h); const full = await exported(h); const b = Buffer.from(await full.blob.arrayBuffer()); assert.equal(b.toString('ascii', 0, 4), 'RIFF'); assert.equal(b.toString('ascii', 8, 12), 'WAVE'); assert.equal(b.readUInt16LE(22), 2); assert.equal(b.readUInt32LE(24), 44100); assert.equal(b.readUInt16LE(34), 16); assert.equal(b.readInt16LE(44), 8192); assert.equal(b.readInt16LE(46), -8192); assert.equal(b.readInt16LE(44 + 22050 * 4), 16384); assert.equal(b.readInt16LE(46 + 22050 * 4), -16384); samplesUnchanged(h);
});
test('sequence and junction preview boundaries continue to respect kept ranges', async () => {
  const h = loadApp(); const [a, b] = h.seed(2); h.app.setTrimRange(a, .1, .7); h.app.setTrimRange(b, .2, .9);
  const segments = h.app.buildJunctionSegments(); assert.equal(segments.length, 2); assert.deepEqual({ ...h.app.segmentBounds(segments[0], a) }, { start: .1, offset: 0, frames: 26460 }); assert.deepEqual({ ...h.app.segmentBounds(segments[1], b) }, { start: .2, offset: 0, frames: 30870 });
  await h.app.startSequence(h.app.buildAllSegments(), 'all'); assert.equal(h.app.state.sequencePlaying, true); assert.equal(h.app.els.sequenceAudio.currentTime, 0); reset(h); assert.equal(h.app.state.sequencePlaying, false);
});
test('M4A remains disabled without WebCodecs and WAV remains available', () => {
  const h = loadApp(); h.seed(); h.app.els.outputFormatSelect.value = 'm4a'; h.app.els.outputFormatSelect.dispatch('change'); assert.equal(h.app.state.m4aSupported, false); assert.equal(h.app.els.exportButton.disabled, true); h.app.els.outputFormatSelect.value = 'wav'; h.app.els.outputFormatSelect.dispatch('change'); assert.equal(h.app.els.exportButton.disabled, false);
});
test('reset during export keeps its Undo action available after cancellation', async () => {
  const h = loadApp(), [clip] = h.seed(); h.app.setTrimRange(clip, .25, .75); const gate = h.delayDecode(), pending = h.app.startExport(); await gate.begun; reset(h); gate.resolve(); await pending;
  assert.equal(h.app.els.toastAction.hidden, false); await h.app.els.toastAction.click(); assert.deepEqual(range(clip), [.25, .75]);
});

// Production handlers run against a tree/focus/event-path double. Native browser
// Tab, rendered visibility, scrolling, media decoding and playback remain manual checks.
const rows = h => h.app.els.clipList.children;
const row = (h, id) => rows(h).find(item => item.dataset.id === id);
const action = (h, id, name) => name === 'row' ? row(h, id) : row(h, id).querySelectorAll('button')[{ grip: 0, up: 1, down: 2, remove: 3 }[name]];
const order = h => Array.from(h.app.state.clips, clip => clip.id);
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
function assertFocus(h, id, name) { assert.ok(h.document.activeElement === action(h, id, name), `${id} ${name} owns focus`); assert.ok(h.document.activeElement.isConnected); assert.ok(h.document.activeElement.getClientRects().length); assert.equal(h.document.activeElement.disabled, false); }
function activate(h, id, name) { const button = action(h, id, name); button.focus(); return button.click(); }

for (const key of ['Enter', ' ']) test(`nested Move up keeps native ${JSON.stringify(key)} activation instead of selecting the row`, async () => {
  const h = loadApp(); h.seed(3); const button = action(h, 'clip-2', 'up'); button.focus();
  await h.press(button, key); assert.deepEqual(order(h), ['clip-0', 'clip-2', 'clip-1']); assert.equal(h.app.state.selectedId, 'clip-0'); assertFocus(h, 'clip-2', 'up');
});
test('row Enter still selects its own clip and retains the row across asynchronous rendering', async () => {
  const h = loadApp(); h.seed(2); const item = row(h, 'clip-1'); item.focus(); await h.press(item, 'Enter'); await flush();
  assert.equal(h.app.state.selectedId, 'clip-1'); assertFocus(h, 'clip-1', 'row');
});
test('pointer Move down retains the logical action on the moved clip', () => {
  const h = loadApp(); const clips = h.seed(3), files = clips.map(c => c.file), peaks = clips.map(c => c.peaks);
  activate(h, 'clip-0', 'down'); assert.deepEqual(order(h), ['clip-1', 'clip-0', 'clip-2']); assertFocus(h, 'clip-0', 'down');
  for (const clip of h.app.state.clips) { const index = Number(clip.id.slice(-1)); assert.equal(clip.file, files[index]); assert.equal(clip.peaks, peaks[index]); }
});
for (const [id, name] of [['clip-1', 'up'], ['clip-1', 'down']]) test(`moving ${name} to a boundary uses a focusable same-row fallback`, () => {
  const h = loadApp(); h.seed(3); activate(h, id, name); assertFocus(h, id, 'row');
});
test('drag reorder preserves its focused grip by clip identity', () => {
  const h = loadApp(); h.seed(3); action(h, 'clip-2', 'grip').focus(); h.app.reorderClip('clip-2', 'clip-0', false); assertFocus(h, 'clip-2', 'grip');
});
test('ordinary rerenders retain the logical action without moving an unrelated focus owner', () => {
  const h = loadApp(); h.seed(3); action(h, 'clip-1', 'remove').focus(); h.app.applyLanguage('ja'); assertFocus(h, 'clip-1', 'remove');
  h.app.els.outputNameInput.focus(); h.app.renderClips(); assert.equal(h.document.activeElement, h.app.els.outputNameInput);
});
test('Remove moves focus to the next surviving logical row action', async () => {
  const h = loadApp(); h.seed(3); activate(h, 'clip-1', 'remove'); await flush(); assert.deepEqual(order(h), ['clip-0', 'clip-2']); assertFocus(h, 'clip-2', 'remove');
});
test('removing the selected last row retains its previous neighbor through async selection', async () => {
  const h = loadApp(); h.seed(2); await h.app.selectClip('clip-1'); activate(h, 'clip-1', 'remove'); await flush();
  assert.equal(h.app.state.selectedId, 'clip-0'); assertFocus(h, 'clip-0', 'remove');
});
test('removing the only clip focuses the visible empty-state picker', async () => {
  const h = loadApp(); h.seed(); activate(h, 'clip-0', 'remove'); await flush(); assert.ok(h.document.activeElement === h.app.els.fileInput, 'empty-state picker owns focus'); assert.ok(h.document.activeElement.getClientRects().length);
});
test('Undo from its toast restores the deleted clip action after asynchronous selection', async () => {
  const h = loadApp(); h.seed(2); activate(h, 'clip-1', 'remove'); h.app.els.toastAction.focus(); await h.app.els.toastAction.click();
  assert.deepEqual(order(h), ['clip-0', 'clip-1']); assertFocus(h, 'clip-1', 'remove'); assert.equal(h.app.state.undo, null);
});
test('reorder Undo restores the original logical action even after a disabled boundary fallback', async () => {
  const h = loadApp(); h.seed(2); activate(h, 'clip-1', 'up'); h.app.els.toastAction.focus(); await h.app.els.toastAction.click();
  assert.deepEqual(order(h), ['clip-0', 'clip-1']); assertFocus(h, 'clip-1', 'up');
});
test('no-op reorder leaves focus, Undo and export ownership unchanged', async () => {
  const h = loadApp(); h.seed(2); action(h, 'clip-0', 'remove').focus(); const before = h.document.activeElement; const undo = { sentinel: true }; h.app.state.undo = undo;
  await h.app.startExport(); const result = h.app.state.exportResult; h.app.moveClip('clip-0', -1); h.app.reorderClip('clip-0', 'clip-1', false);
  assert.equal(h.document.activeElement, before); assert.equal(h.app.state.undo, undo); assert.equal(h.app.state.exportResult, result);
});
test('mobile reorder stays in Clips and retains its action', () => {
  const h = loadApp({ width: 320 }); h.seed(3); activate(h, 'clip-0', 'down'); assert.equal(h.app.state.mobilePage, 'clips'); assertFocus(h, 'clip-0', 'down');
});
test('mobile removal preserves existing Edit navigation and uses the visible current tab', async () => {
  const h = loadApp({ width: 320 }); h.seed(2); activate(h, 'clip-0', 'remove'); await flush();
  assert.equal(h.app.state.mobilePage, 'editor'); assert.equal(h.document.activeElement.dataset.pageTarget, 'editor'); assert.ok(h.document.activeElement.getClientRects().length);
});
test('mobile Undo keeps its existing Edit navigation without focusing hidden Clips', async () => {
  const h = loadApp({ width: 320 }); h.seed(2); activate(h, 'clip-1', 'remove'); h.app.els.toastAction.focus(); await h.app.els.toastAction.click();
  assert.equal(h.app.state.mobilePage, 'editor'); assert.equal(h.document.activeElement.dataset.pageTarget, 'editor'); assert.ok(h.document.activeElement.getClientRects().length);
});
for (const newerOwner of ['field', 'modal', 'closed-modal', 'operation', 'selection', 'import']) test(`pending Undo does not reclaim focus from a newer ${newerOwner}`, async () => {
  const h = loadApp(); h.seed(3); activate(h, 'clip-1', 'remove'); const gate = h.delayMetadata(); h.app.els.toastAction.focus(); const pending = h.app.els.toastAction.click(); await gate.begun;
  let expected;
  if (newerOwner === 'field') { h.app.els.outputNameInput.focus(); expected = h.app.els.outputNameInput; }
  if (newerOwner === 'modal' || newerOwner === 'closed-modal') { h.app.els.helpDialog.showModal(); expected = h.app.els.helpClose; if (newerOwner === 'closed-modal') { h.app.els.helpDialog.close(); expected = h.document.body; } }
  if (newerOwner === 'operation') { h.app.moveClip('clip-2', -1); expected = h.document.body; }
  if (newerOwner === 'import') { await h.app.addFiles([h.file('newer.wav')]); expected = h.document.body; }
  if (newerOwner === 'selection') { await h.app.selectClip('clip-2'); expected = h.document.body; }
  gate.resolve(); await pending; assert.ok(h.document.activeElement === expected, 'newer owner keeps focus'); if (newerOwner === 'modal') assert.equal(h.app.els.helpDialog.open, true);
});
test('Undo called without toast or clip focus does not steal an unrelated owner', async () => {
  const h = loadApp(); h.seed(2); h.app.removeClip('clip-1'); h.app.els.outputNameInput.focus(); await h.app.undoLast(); assert.equal(h.document.activeElement, h.app.els.outputNameInput);
});
test('Help keyboard guidance is present and synchronized in both languages', () => {
  const guidance = {
    ja: ['Enter', 'Space', 'Tab', '上下・削除ボタン'],
    en: ['Enter', 'Space', 'Tab', 'Up, Down, or Remove']
  };
  const h = loadApp(); for (const language of ['ja', 'en']) { h.app.applyLanguage(language); const text = h.app.I18N[language].clipKeyboardHelp; assert.ok(text); assert.equal(h.i18nElements.find(el => el.dataset.i18n === 'clipKeyboardHelp')?.textContent, text); for (const phrase of guidance[language]) assert.ok(text.includes(phrase), `${language} Help explains ${phrase}`); }
});


test('reselecting a clip while metadata is pending keeps the original load alive', async () => {
  const h = loadApp(), [clip] = h.seed();
  clip.sourceDuration = NaN; clip.baseEnd = NaN; clip.trimEnd = NaN;
  const pending = h.delayMetadata();
  const initial = h.app.selectClip(clip.id);
  await pending.begun;
  await h.app.selectClip(clip.id);
  pending.resolve();
  await initial;
  assert.equal(h.app.state.selectedId, clip.id);
  assert.notEqual(h.app.els.infoDuration.textContent, '—', 'metadata must refresh the visible selection');
});

test('an older clip metadata response cannot overwrite another clip', async () => {
  const h = loadApp(), [oldClip, selectedClip] = h.seed(2);
  const pending = h.delayMetadata();
  const oldSelection = h.app.selectClip(oldClip.id);
  await pending.begun;
  await h.app.selectClip(selectedClip.id);
  const oldDuration = oldClip.sourceDuration;
  h.app.els.audio.duration = 7;
  pending.resolve();
  await oldSelection;
  assert.equal(oldClip.sourceDuration, oldDuration);
  assert.equal(h.app.state.selectedId, selectedClip.id);
});

test('outdated waveform errors are ignored after selecting a cached clip', async () => {
  const h = loadApp(), [oldClip, selectedClip] = h.seed(2);
  oldClip.peaks = null;
  const pending = h.delayDecode();
  const oldSelection = h.app.selectClip(oldClip.id);
  await pending.begun;
  await h.app.selectClip(selectedClip.id);
  pending.reject(new Error('stale decoder result'));
  await oldSelection;
  assert.equal(h.app.state.selectedId, selectedClip.id);
  assert.equal(h.app.els.waveError.hidden, true);
  assert.equal(h.app.els.analysisState.hidden, true);
  assert.equal(h.errors.length, 0, 'an obsolete decoder error should not surface');
});

test('removing the last clip prevents its pending waveform from restoring the editor', async () => {
  const h = loadApp(), [clip] = h.seed();
  clip.peaks = null;
  const pending = h.delayDecode();
  const selection = h.app.selectClip(clip.id);
  await pending.begun;
  h.app.removeClip(clip.id);
  pending.reject(new Error('removed file decoder result'));
  await selection;
  assert.equal(h.app.state.selectedId, null);
  assert.equal(h.app.els.editorEmpty.hidden, false);
  assert.equal(h.app.els.waveError.hidden, true);
  assert.equal(h.app.els.analysisState.hidden, true);
});

test('interrupted playback from an older preview does not stop the replacement', async () => {
  const h = loadApp(); h.seed(2);
  let firstReject, attempts = 0;
  const audio = h.app.els.sequenceAudio, nativePlay = audio.play;
  audio.play = function () {
    attempts++;
    if (attempts === 1) return new Promise((resolve, reject) => { firstReject = reject; });
    return nativePlay.call(this);
  };
  const started = h.app.startSequence(h.app.buildAllSegments(), 'all');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(typeof firstReject, 'function');
  const old = audio.src;
  await h.app.els.previewJunctionButton.click();
  const replacement = audio.src;
  assert.notEqual(old, replacement);
  assert.ok(h.revoked.includes(old));
  audio.dispatch('ended'); // queued event, not the current player's ended state
  firstReject(new Error('old play interrupted'));
  await started;
  assert.equal(h.app.state.sequencePlaying, true);
  assert.equal(h.app.state.sequenceMode, 'junction');
  assert.equal(audio.src, replacement);
  assert.equal(audio.paused, false);
});

test('classic WAV header rejects lengths that overflow the RIFF size field', () => {
  const h = loadApp();
  const maximumData = 0xffffffff - 36;
  const header = h.app.wavHeader(maximumData);
  assert.equal(new DataView(header.buffer).getUint32(4, true), 0xffffffff);
  assert.throws(() => h.app.wavHeader(maximumData + 1), /WAV exceeds the 4 GiB RIFF limit/);
});

test('waveform buckets place sample peaks at their proportional positions', () => {
  const h = loadApp(), data = new Float32Array(11); data[2] = 1;
  const buffer = { length: data.length, numberOfChannels: 1, getChannelData: () => data };
  const peaks = h.app.extractPeaks(buffer, 4);
  assert.equal(peaks.length, 4);
  assert.deepEqual(Array.from(peaks), [0, 1, 0, 0]);
});

// WebCodecs test double: each chunk carries one AAC-LC access unit, not one
// AudioData input block. Some encoders repeat the whole input duration per unit.
async function aacExport(samples, language = 'en') {
  class AudioData { close() {} }
  class AudioEncoder {
    static async isConfigSupported() { return { supported: true }; }
    constructor({ output }) { this.output = output; }
    configure() {}
    encode() {}
    async flush() {
      for (const n of samples) this.output({
        byteLength: 2, duration: n == null ? null : Math.round(n * 1e6 / 44100),
        copyTo(dest) { dest.set([0x55, 0xaa]); }
      });
    }
    close() {}
  }
  const h = loadApp({ language, codecs: { AudioData, AudioEncoder } });
  const [clip] = h.seed();
  h.app.setTrimRange(clip, 0, 4096 / 44100);
  h.app.els.outputFormatSelect.value = 'm4a';
  await h.app.startExport();
  return h;
}
for (const language of ['en', 'ja']) test('invalid AAC block durations cannot be saved; WAV remains usable (' + language + ')', async () => {
  const h = await aacExport([4096, 4096, 4096, 4096], language);
  assert.equal(h.app.state.exportResult, null);
  assert.ok(h.app.els.exportResult.hidden);
  assert.match(h.app.els.exportError.textContent, /MP3.*WAV/);
  assert.equal(h.app.els.exportError.textContent, h.app.I18N[language].exportM4aTiming);
  const other = language === 'en' ? 'ja' : 'en';
  h.app.applyLanguage(other);
  assert.equal(h.app.els.exportError.textContent, h.app.I18N[other].exportM4aTiming);
  assert.equal(h.app.els.exportResult.hidden, true);
  h.app.downloadExport();
  assert.equal(h.downloads.length, 0);
  h.app.els.outputFormatSelect.value = 'wav';
  h.app.els.outputFormatSelect.dispatch('change');
  assert.ok(h.app.els.exportError.hidden);
  const result = await exported(h);
  assert.equal(result.blob.size, 44 + 4096 * 4);
});
for (const [label, frames] of [
  ['normal', [1024, 1024, 1024, 1024]],
  ['missing duration', [null, null, null, null]],
  ['encoder padding', [1024, 1024, 1024, 1024, 1024, 1024]],
  ['partial final frame', [1024, 1024, 1024, 1024, 512]]
]) test('AAC timing validation preserves ' + label + ' packets', async () => {
  const h = await aacExport(frames);
  assert.ok(h.app.state.exportResult);
  const bytes = Buffer.from(await h.app.state.exportResult.blob.arrayBuffer());
  assert.deepEqual(bytes.subarray(bytes.indexOf('mdat') + 4), Buffer.from(frames.flatMap(() => [0x55, 0xaa])));
  const timing = bytes.indexOf('stts');
  let samples = 0;
  for (let i = 0; i < bytes.readUInt32BE(timing + 8); i++) samples += bytes.readUInt32BE(timing + 12 + 8 * i) * bytes.readUInt32BE(timing + 16 + 8 * i);
  assert.equal(samples, frames.reduce((a, n) => a + (n ?? 1024), 0));
});

// Native media metadata, never playback or a full decode, supplies unselected lengths.
function durationHarness(durations) {
  const h = loadApp(), create = h.document.createElement, probes = [];
  h.document.createElement = tag => {
    const el = create(tag);
    if (tag.toLowerCase() === 'audio') {
      el.duration = durations[probes.length];
      probes.push(el);
    }
    return el;
  };
  return { ...h, probes };
}
test('import populates all durations before preview or export without decoding the other clips', async () => {
  const h = durationHarness([1.25, 2.75, 4, 5]), files = Array.from({ length: 5 }, (_, i) => h.file(i + '.wav'));
  let reads = 0;
  for (const f of files.slice(1)) f.arrayBuffer = () => { reads++; throw new Error('Unexpected decode'); };
  const pending = h.app.addFiles(files);
  assert.ok(h.probes.length <= 2);
  await pending; await flush();
  assert.equal(h.app.totalKeptDuration(), 14);
  assert.equal(h.app.els.sequenceSummary.textContent, '5 clips · 0:14 total');
  assert.equal(h.app.els.exportSummaryTime.textContent, '0:14.000 total');
  assert.equal(h.probes.length, 4);
  assert.ok(h.probes.every(probe => probe.preload === 'metadata' && probe.muted && probe.paused));
  assert.equal(reads, 0);
  assert.equal(h.urls.size, 1, 'only the selected file URL remains');
  assert.ok(h.app.els.audio.paused && h.app.els.sequenceAudio.paused);
  assert.ok(h.app.state.clips.slice(1).every(clip => clip.peaks === null));
  assert.deepEqual(h.errors, []);
});
test('a probe updates only its duration, not the selected row, focus, draft or existing trim', async () => {
  const h = durationHarness([2]), [first] = h.seed();
  const gate = h.delayMetadata();
  await h.app.addFiles([h.file()]);
  assert.equal(h.probes.length, 1); await gate.begun;
  h.app.setTrimRange(first, .15, .9);
  const remaining = h.app.state.clips[1], button = action(h, remaining.id, 'up'), undo = h.app.state.undo;
  button.focus(); h.app.els.trimStartInput.value = '00:00.2';
  gate.resolve(); await flush();
  assert.equal(h.app.totalKeptDuration(), 2.75);
  assert.equal(h.app.els.exportSummaryTime.textContent, '0:02.750 total');
  assert.equal(row(h, remaining.id).querySelector('[data-duration]').textContent, '0:02.000');
  assert.ok(h.document.activeElement === button);
  assert.equal(h.app.els.trimStartInput.value, '00:00.2');
  assert.ok(h.app.state.undo === undo);
});
test('removal cancels an active probe; an old event cannot change the restored clip after Undo', async () => {
  const h = durationHarness([12]); h.seed();
  const gate = h.delayMetadata();
  await h.app.addFiles([h.file()]);
  assert.equal(h.probes.length, 1);
  const removed = h.app.state.clips[1];
  h.app.removeClip(removed.id);
  assert.equal(h.urls.size, 0);
  assert.equal(h.app.totalKeptDuration(), 1);
  await h.app.undoLast();
  assert.equal(h.app.totalKeptDuration(), 2);
  gate.resolve(); await flush();
  assert.equal(h.app.totalKeptDuration(), 2);
  assert.equal(removed.sourceDuration, 1);
  assert.equal(h.urls.size, 1);
});
test('zero, infinite or failed metadata never masquerade as a known or partial total', async () => {
  const h = durationHarness([0, Infinity, NaN]); h.seed();
  await h.app.addFiles([h.file(), h.file(), h.file()]); await flush();
  for (let i = 0; i < 3; i++) {
    h.probes[i].dispatch('error'); await flush();
  }
  assert.equal(h.probes.length, 3);
  assert.equal(h.urls.size, 0);
  assert.ok(Number.isNaN(h.app.totalKeptDuration()));
  assert.match(h.app.els.sequenceSummary.textContent, /unknown/i);
  assert.match(h.app.els.exportSummaryTime.textContent, /unknown/i);
  const bad = h.app.state.clips[1];
  assert.match(row(h, bad.id).querySelector('[data-duration]').textContent, /unknown/i);
  h.app.applyLanguage('ja');
  assert.match(h.app.els.sequenceSummary.textContent, /不明/);
  assert.match(row(h, bad.id).querySelector('[data-duration]').textContent, /不明/);
  for (const clip of h.app.state.clips.slice(1)) h.app.removeClip(clip.id);
  assert.equal(h.app.totalKeptDuration(), 1);
});
test('switching away mid-load still discovers the previous clip duration without moving tabs back', async () => {
  const h = loadApp({ width: 320 }), gate = h.delayMetadata();
  const initial = h.app.addFiles([h.file('A.wav'), h.file('B.wav')]);
  await gate.begun;
  const changing = h.app.selectClip(h.app.state.clips[1].id);
  h.app.setMobilePage('clips');
  await changing;
  gate.resolve(); await initial; await flush();
  assert.equal(h.app.state.mobilePage, 'clips');
  assert.equal(h.app.totalKeptDuration(), 2);
  assert.equal(h.urls.size, 1);
});
test('a late waveform must not reset a user seek or force navigation back to Edit', async () => {
  const h = loadApp({ width: 320 }), gate = h.delayDecode();
  const pending = h.app.addFiles([h.file()]);
  await gate.begun;
  h.app.els.seekRange.value = '420'; h.app.els.seekRange.dispatch('input');
  h.app.setMobilePage('export');
  gate.resolve(); await pending;
  assert.equal(h.app.state.mobilePage, 'export');
  assert.equal(h.app.els.audio.currentTime, .42);
});
test('the millisecond total carries correctly across a minute', () => {
  const h = loadApp(), [clip] = h.seed();
  clip.sourceDuration = clip.baseEnd = clip.trimEnd = 60 - 1 / 44100;
  h.app.renderClips();
  assert.equal(h.app.els.exportSummaryTime.textContent, '1:00.000 total');
  assert.equal(h.app.els.sequenceSummary.textContent, '1 clip · 1:00 total');
});

function editSplit(h, value) {
  const input = h.app.els.splitTimeInput;
  assert.ok(input, 'playhead must be editable');
  input.focus(); input.value = value; input.dispatch('input');
  return input;
}
test('typed split position and 0.1 second steps seek without consuming Undo or invalidating output', async () => {
  const h = loadApp(), [clip] = h.seed();
  h.app.setTrimRange(clip, .2234, .7781);
  const undo = h.app.state.undo, result = await exported(h);
  const input = editSplit(h, '0,625');
  await h.press(input, 'Enter');
  assert.equal(input.value, '00:00.625');
  assert.equal(h.app.els.audio.currentTime, .625);
  h.app.els.splitBackButton.click();
  assert.equal(input.value, '00:00.525');
  for (let i = 0; i < 4; i++) h.app.els.splitBackButton.click();
  assert.equal(h.app.els.audio.currentTime, .2234);
  for (let i = 0; i < 6; i++) h.app.els.splitForwardButton.click();
  assert.equal(h.app.els.audio.currentTime, .7781);
  editSplit(h, '7.3').dispatch('change');
  assert.equal(h.app.els.audio.currentTime, .7781);
  await h.app.els.splitButton.click();
  assert.equal(h.app.state.clips.length, 1);
  assert.ok(h.app.state.undo === undo && h.app.state.exportResult === result);
  assert.deepEqual(range(clip), [.2234, .7781]);
});
test('a split in a split fragment uses fragment-relative time and can be undone', async () => {
  const h = loadApp(), [original] = h.seed();
  editSplit(h, '00:00.350').dispatch('change');
  await h.app.els.splitButton.click();
  const right = h.app.state.clips[1];
  assert.deepEqual(range(right), [.35, 1]);
  h.app.setTrimRange(right, .4, .9);
  editSplit(h, '0:00:00.250').dispatch('change');
  await h.app.els.splitButton.click();
  assert.equal(h.app.state.clips.length, 3);
  const [a, b, c] = h.app.state.clips;
  assert.deepEqual(range(a), [0, .35]);
  assert.deepEqual(range(b), [.4, .6]);
  assert.deepEqual(range(c), [.6, .9]);
  assert.ok([a, b, c].every(clip => clip.file === original.file && clip.peaks === original.peaks));
  await h.app.undoLast();
  assert.ok(h.app.state.clips[1] === right);
  assert.deepEqual(range(right), [.4, .9]);
});
test('ambiguous timestamps cannot silently split at an earlier valid playhead; Escape cancels', async () => {
  const h = loadApp(); h.seed();
  h.app.els.audio.currentTime = .5;
  for (const bad of ['', '-0.1', '1.2:05', '1:60', '0:70:01', '1e-1', '0..1', '0:00:', 'abc']) {
    const input = editSplit(h, bad);
    input.dispatch('change');
    await h.app.els.splitButton.click();
    assert.equal(h.app.state.clips.length, 1, bad);
    assert.equal(h.app.els.audio.currentTime, .5);
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    await h.press(input, 'Escape');
    assert.equal(input.value, '00:00.500');
    assert.notEqual(input.getAttribute('aria-invalid'), 'true');
  }
});
test('composition, arrow shortcuts and time updates do not submit or overwrite a draft', async () => {
  const h = loadApp(), [clip] = h.seed(); await h.app.selectClip(clip.id);
  const field = editSplit(h, '０．４');
  field.dispatch('compositionstart');
  field.dispatch('keydown', { key: 'Enter', isComposing: true });
  h.app.els.audio.dispatch('timeupdate');
  assert.equal(field.value, '０．４');
  assert.equal(h.app.els.audio.currentTime, 0);
  assert.ok(h.document.activeElement === field);
  field.dispatch('compositionend');
  field.dispatch('keydown', { key: 'Enter', keyCode: 229 });
  await h.press(field, 'ArrowRight'); await h.press(field, ' ');
  assert.equal(h.app.els.audio.currentTime, 0);
  assert.ok(h.app.els.audio.paused);
  await h.press(field, 'Enter');
  assert.equal(h.app.els.audio.currentTime, .4);
  assert.equal(h.app.state.clips.length, 1);
});
test('exactly 50 ms is valid for both a trim and either side of a split', async () => {
  const h = loadApp(), [clip] = h.seed();
  assert.ok(h.app.setTrimRange(clip,.4,.45));
  assert.deepEqual(range(clip), [.4, .45]);
  h.app.setTrimRange(clip,.4,.5);
  editSplit(h,'0.45').dispatch('change');
  await h.app.els.splitButton.click();
  assert.equal(h.app.state.clips.length, 2);
  assert.deepEqual(range(h.app.state.clips[0]), [.4, .45]);
  assert.deepEqual(range(h.app.state.clips[1]), [.45, .5]);
});
test('unknown duration disables split operations, including the direct handler', async () => {
  const h = loadApp(), [clip] = h.seed();
  clip.sourceDuration = clip.baseEnd = clip.trimEnd = NaN;
  h.app.els.audio.currentTime = .4; h.app.renderSelectedMeta();
  await h.app.splitAtPlayhead();
  assert.equal(h.app.state.clips.length, 1);
  for (const id of ['splitTimeInput', 'splitButton', 'splitForwardButton', 'splitBackButton']) assert.ok(h.app.els[id]?.disabled, id);
});
test('a delayed durationchange can supply a valid duration after initially reporting zero', async () => {
  const h = durationHarness([0, Infinity]); h.seed();
  await h.app.addFiles([h.file(), h.file()]); await flush();
  assert.ok(Number.isNaN(h.app.totalKeptDuration()));
  for (const media of h.probes) { media.duration = 2.125; media.dispatch('durationchange'); }
  assert.equal(h.app.totalKeptDuration(), 5.25);
  assert.equal(h.urls.size, 0);
  assert.equal(h.app.els.exportSummaryTime.textContent, '0:05.250 total');
});
for (const initial of [0, Infinity]) test('selected clip accepts durationchange after ' + initial + ' before waveform decoding finishes', async () => {
  const h = loadApp(), { els, state } = h.app, metadata = h.delayMetadata(), gate = h.delayDecode();
  els.audio.duration = initial;
  const pending = h.app.addFiles([h.file()]);
  await metadata.begun;
  metadata.resolve(); await flush();
  const clip = state.clips[0], label = row(h, clip.id).querySelector('[data-duration]');
  assert.equal(label.dataset.duration, 'pending');
  assert.equal(els.splitButton.disabled, true);
  els.audio.duration = 2.5;
  els.audio.dispatch('durationchange');
  await gate.begun;
  assert.equal(clip.peaks, null);
  assert.equal(label.textContent, '0:02.500');
  assert.equal(els.trimEndInput.value, '00:02.500');
  assert.equal(els.exportSummaryTime.textContent, '0:02.500 total');
  assert.equal(els.sequenceSummary.textContent, '1 clip · 0:02 total');
  assert.equal(els.splitButton.disabled, false);
  gate.reject(new Error('waveform unavailable')); await pending;
  assert.equal(els.waveError.hidden, false);
  assert.equal(h.app.totalKeptDuration(), 2.5);
  editSplit(h, '1').dispatch('change');
  await els.splitButton.click();
  assert.deepEqual(Array.from(state.clips, range), [[0, 1], [1, 2.5]]);
});
test('switching clips detaches a pending durationchange and ignores its stale callback', async () => {
  const h = loadApp(), { els, state } = h.app, [first, second] = h.seed(2);
  first.sourceDuration = first.baseEnd = first.trimEnd = NaN;
  els.audio.duration = 0;
  const selection = h.app.selectClip(first.id);
  await flush();
  const [late] = els.audio._listeners.get('durationchange');
  const changing = h.app.selectClip(second.id);
  assert.equal(els.audio._listeners.get('durationchange').has(late), false);
  els.audio.duration = 7;
  late();
  els.audio.duration = 1;
  await Promise.all([selection, changing]);
  assert.equal(state.selectedId, second.id);
  assert.equal(h.app.totalKeptDuration(), 2);
  assert.equal(els.trimEndInput.value, '00:01.000');
  assert.equal(els.audio._listeners.get('durationchange').size, 0);
});
test('repeated unusable metadata shares one deadline and a later decode can recover', async () => {
  const h = loadApp(), { els } = h.app, metadata = h.delayMetadata(), decode = h.delayDecode();
  els.audio.duration = Infinity;
  const pending = h.app.addFiles([h.file()]);
  await metadata.begun;
  metadata.resolve(); await flush();
  const [[timeout, delay]] = h.timers;
  assert.equal(delay, 4500);
  for (const invalid of [NaN, 0, Infinity]) {
    els.audio.duration = invalid;
    els.audio.dispatch('durationchange');
    assert.deepEqual([...h.timers.keys()], [timeout]);
  }
  timeout(); await decode.begun;
  assert.equal(h.timers.size, 0);
  assert.match(els.exportSummaryTime.textContent, /unknown/i);
  els.audio.duration = 3;
  els.audio.dispatch('durationchange');
  assert.ok(Number.isNaN(h.app.totalKeptDuration()));
  decode.resolve(); await pending;
  assert.equal(h.app.totalKeptDuration(), 1);
});
test('an explicit slider seek supersedes an invalid typed position', () => {
  const h = loadApp(); h.seed();
  const input = editSplit(h, '1:60'); input.dispatch('change');
  h.app.els.seekRange.value = '625'; h.app.els.seekRange.dispatch('input');
  assert.equal(input.value, '00:00.625');
  assert.notEqual(input.getAttribute('aria-invalid'), 'true');
  assert.ok(h.app.els.splitError.hidden);
});
test('waveform completion preserves an in-progress Start field', async () => {
  const h = loadApp(), gate = h.delayDecode();
  const pending = h.app.addFiles([h.file()]); await gate.begun;
  const field = h.app.els.trimStartInput;
  field.focus(); field.value = '0.2'; field.dispatch('input');
  gate.resolve(); await pending;
  assert.ok(h.document.activeElement === field);
  assert.equal(field.value, '0.2');
  field.dispatch('change');
  assert.deepEqual(range(h.app.state.clips[0]), [.2, 1]);
});
test('unavailable durations do not display a fabricated zero endpoint', async () => {
  const h = loadApp(), [clip] = h.seed();
  clip.sourceDuration = clip.baseEnd = clip.trimEnd = NaN;
  h.app.renderSelectedMeta();
  assert.equal(h.app.els.trimEndInput.value, '');
  assert.ok(h.app.els.setEndButton.disabled);
});

test('equal-length fragments keep their original part numbers when reordered', async () => {
  const h = loadApp({ language: 'en' });
  h.seed();
  h.app.els.audio.currentTime = .5;
  await h.app.splitAtPlayhead();
  const { clips } = h.app.state;
  const [first, second] = clips;
  first.file.name = 'interview-'.repeat(12) + '.wav';
  h.app.renderClips();
  const labels = () => h.app.els.clipList.querySelectorAll('.clip-name').map(el => el.textContent);
  const name = first.file.name;
  assert.deepEqual(labels(), ['Part 1 · ' + name, 'Part 2 · ' + name]);
  h.app.reorderClip(second.id, first.id, false);
  assert.equal(h.app.state.clips[0].id, second.id);
  assert.deepEqual(labels(), ['Part 2 · ' + name, 'Part 1 · ' + name]);
  assert.equal(h.app.els.currentName.textContent, 'Part 2 · ' + name);
  h.app.applyLanguage('ja');
  assert.deepEqual(labels(), ['区間 2 · ' + name, '区間 1 · ' + name]);
  await h.app.undoLast();
  assert.deepEqual(labels(), ['区間 1 · ' + name, '区間 2 · ' + name]);
});
