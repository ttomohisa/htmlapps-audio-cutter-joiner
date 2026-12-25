const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/app-harness.cjs');
const expected = {
  ja: { target: 'EN', action: '英語に切り替え', privacy: '完全ローカル処理', help: '使い方と注意事項', close: '閉じる', waveform: '波形', play: '再生 / 一時停止', seek: '再生位置', stop: '停止' },
  en: { target: 'JA', action: 'Switch to Japanese', privacy: 'Fully local processing', help: 'How to use & notes', close: 'Close', waveform: 'Waveform', play: 'Play / pause', seek: 'Playback position', stop: 'Stop' }
};
function assertHeader(h, language) {
  const copy = expected[language], els = h.app.els;
  assert.equal(h.app.state.lang, language);
  assert.equal(els.languageLabel.textContent, copy.target);
  assert.equal(els.languageButton['aria-label'], copy.action);
  assert.equal(els.languageButton.title, copy.action);
  assert.ok(h.i18nElements.some(el => el.dataset.i18n === 'local' && el.textContent === copy.privacy));
}
for (const language of ['ja', 'en']) test(`header target and privacy on fresh ${language} load and repeated toggles`, () => {
  const h = loadApp({ language });
  assertHeader(h, language);
  for (let n = 0; n < 4; n++) { h.app.els.languageButton.click(); assertHeader(h, n % 2 ? language : language === 'ja' ? 'en' : 'ja'); }
});
test('header honors saved language and tolerates unavailable storage', () => {
  assertHeader(loadApp({ language: 'en', savedLanguage: 'ja' }), 'ja');
  assertHeader(loadApp({ language: 'ja', storageThrows: true }), 'ja');
});
test('version and UTC date come from the build, with no header badge or duplicate hero', () => {
  const h = loadApp();
  assert.match(h.canonicalConfig.version, /^\d+\.\d+\.\d+$/);
  assert.equal(h.config.version, h.canonicalConfig.version);
  assert.doesNotMatch(h.html, /version-badge|versionBadge|heroTitle|introTitle|workspaceTitle/);
  const header = h.html.match(/<header\b[\s\S]*?<\/header>/)[0];
  assert.match(header, /<h1 class="brand-name">/);
  assert.doesNotMatch(header, /v?\d+\.\d+\.\d+/);
  const builtAt = new Date(h.manifest.generatedAtUtc).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  for (const language of ['ja', 'en', 'ja']) {
    h.app.applyLanguage(language);
    assert.equal(h.elements.get('buildVersion').textContent, h.canonicalConfig.version);
    assert.equal(h.elements.get('footerVersion').textContent, 'v' + h.canonicalConfig.version);
    assert.equal(h.elements.get('builtAt').textContent, builtAt);
    assert.equal(h.elements.get('helpTitle').textContent, language === 'ja' ? '使い方と注意事項' : 'How to use & notes');
    assert.equal(h.document.querySelector('[data-i18n="buildInfo"]').textContent, language === 'ja' ? 'アプリ情報' : 'About this app');
    for (const el of h.i18nElements) assert.ok(h.app.I18N[language][el.dataset.i18n], el.dataset.i18n + ' is translated');
  }
});

test('About follows the keyboard guide, with the information icon separate from Help and offline license texts', () => {
  const h = loadApp();
  const help = h.app.els.helpDialog;
  assert.ok(help.querySelector('.dialog-body').children.at(-1).classList.contains('build-details'));
  assert.match(h.html, /class="about-icon"[^>]+aria-hidden="true"><circle cx="12" cy="12" r="9"\/><path d="M12 11v5"\/><circle cx="12" cy="8" r="\.8" fill="currentColor" stroke="none"\/>/);
  assert.match(h.html, /id="helpButton"[^>]*data-bk-action="help"[^>]*aria-controls="helpDialog"[^>]*>\s*<svg[^>]*aria-hidden="true"><circle cx="12" cy="12" r="9"\/><path d="M9\.8 9a2\.35.*?\/><path d="M12 17h\.01"\/><\/svg>/);
  assert.match(h.html, /<footer data-bk-footer>[\s\S]*?GPL-3\.0[\s\S]*?href="https:\/\/github.com\/ttomohisa\/htmlapps-audio-cutter-joiner" target="_blank" rel="noopener noreferrer"/);
  assert.match(h.html, /<dt data-i18n="appLicense">[^<]+<\/dt><dd>GPL-3\.0<\/dd>/);
  assert.equal(h.elements.get('libraryInfo').textContent, 'lamejs 1.2.1 · LGPL-3.0');
  const fs = require('node:fs'), path = require('node:path');
  for (const [id, file, token] of [
    ['appLicenseText', 'LICENSE', '__GPL_TEXT__'], ['lameLicenseText', 'licenses/LGPL-3.0.txt', '__LGPL_TEXT__']
  ]) {
    const pre = h.html.match(new RegExp('<pre[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</pre>'))[1];
    if (h.html.includes('__APP_CONFIG_JSON__')) assert.equal(pre, token);
    else {
      const original = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
      assert.equal(pre, original.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'));
    }
  }
});

test('Help, footer links and clip selection keep Space and arrows out of playback shortcuts', async () => {
  const h = loadApp();
  const [clip] = h.seed();
  await h.app.selectClip(clip.id);
  const { audio, helpButton, helpClose, helpDialog } = h.app.els;
  await h.press(h.document.querySelector('.clip-item'), ' ');
  assert.equal(audio.paused, true, 'selecting a row must not play it');
  helpButton.click();
  for (const key of ['ArrowRight', ' ']) await h.press(helpDialog.querySelector('.dialog-body'), key);
  assert.equal(audio.currentTime, 0);
  assert.equal(audio.paused, true);
  helpClose.click();
  await h.press(h.document.querySelector('.footer-link'), ' ');
  assert.equal(audio.paused, true);
  await h.press(h.app.els.waveCanvas, ' ');
  assert.equal(audio.paused, false, 'shortcuts still work on the waveform');
});

test('help and audio control accessible labels follow the active language', () => {
  const h = loadApp();
  for (const language of ['ja', 'en', 'ja']) {
    h.app.applyLanguage(language); const copy = expected[language], els = h.app.els;
    assert.equal(els.helpButton.title, copy.help);
    assert.equal(els.helpClose.title, copy.close);
    assert.equal(els.helpClose['aria-label'], copy.close);
    for (const [id, key] of [['waveCanvas', 'waveform'], ['playButton', 'play'], ['seekRange', 'seek'], ['stopButton', 'stop']]) assert.equal(els[id]['aria-label'], copy[key], id);
  }
});
test('language toggles preserve selected clip, trim, output filename and valid WAV result', async () => {
  const h = loadApp(); const [clip] = h.seed(); h.app.setTrimRange(clip, .2, .8); await h.app.startExport();
  const result = h.app.state.exportResult, filename = h.app.els.outputNameInput.value;
  for (let n = 0; n < 4; n++) { h.app.els.languageButton.click(); assertHeader(h, n % 2 ? 'en' : 'ja'); }
  assert.equal(h.app.state.selectedId, clip.id); assert.equal(clip.trimStart, .2); assert.equal(clip.trimEnd, .8);
  assert.equal(h.app.state.exportResult, result); assert.equal(h.app.els.outputNameInput.value, filename);
  assert.equal(h.revoked.includes(result.url), false);
});

// Keep the supplied artwork, favicon, and header in sync across shipped representations.
test('app icon preserves the supplied SVG and canonical header/favicon artwork', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const crypto = require('node:crypto');
  const icon = fs.readFileSync(path.join(__dirname, '../assets/favicon.svg'));
  assert.equal(crypto.createHash('sha256').update(icon).digest('hex'), 'f288519aaaa24a64ba22e11b3cae6d82514d4c32b1ec294a35dab8a52fa7f85d');
  const html = loadApp().html;
  const favicon = html.match(/<link\b[^>]*rel="icon"[^>]*href="([^"]+)"/)[1];
  const expectedUri = 'data:image/svg+xml;base64,' + icon.toString('base64');
  assert.equal(favicon, expectedUri);
  const header = html.match(/<div class="brand-mark"[^>]*>\s*(<svg[\s\S]*?<\/svg>)/)[1];
  assert.equal(header, icon.toString('utf8').trim());
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Inline SVG IDs must not collide with page IDs');
  for (const match of header.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(ids.includes(match[1]), `Missing inline SVG reference: ${match[1]}`);
  }
  assert.match(html, /\.brand-mark svg \{ width: 100%; height: 100%; display: block; \}/);
});

test('current release metadata agrees with the canonical patch version', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const version = loadApp().canonicalConfig.version;
  const spec = fs.readFileSync(path.join(__dirname, '../APP_SPEC.md'), 'utf8');
  const changelog = fs.readFileSync(path.join(__dirname, '../CHANGELOG.md'), 'utf8');
  assert.equal(spec.match(/Current version: `v([^`]+)`/)[1], version);
  assert.equal(changelog.match(/^## ([\d.]+) - /m)[1], version);
});
