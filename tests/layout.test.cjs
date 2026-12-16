const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./helpers/app-harness.cjs');

// Structural CSS contracts complement the native wheel/Tab checks; this harness
// does not implement browser layout or prove on-screen focus visibility.
const style = () => loadApp().html.match(/<style>([\s\S]*?)<\/style>/)[1];
function declarations(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.replace(/\/\*[\s\S]*?\*\//g, '').match(new RegExp(`(?:^|[{}])\\s*${escaped}\\s*\\{([^{}]*)\\}`));
  assert.ok(match, `Missing CSS rule: ${selector}`);
  return Object.fromEntries(match[1].split(';').filter(value => value.trim()).map(value => {
    const colon = value.indexOf(':');
    return [value.slice(0, colon).trim(), value.slice(colon + 1).trim()];
  }));
}
function media(css, condition) {
  const marker = `@media (${condition})`;
  const start = css.indexOf(marker);
  assert.notEqual(start, -1, `Missing media query: ${condition}`);
  const open = css.indexOf('{', start);
  let depth = 1, end = open + 1;
  while (depth && end < css.length) { if (css[end] === '{') depth++; if (css[end] === '}') depth--; end++; }
  assert.equal(depth, 0, 'Media query is balanced');
  return css.slice(open + 1, end - 1);
}

test('only a modal dialog locks root and body background scrolling', () => {
  const css = style();
  assert.equal(declarations(css, 'html:has(dialog:modal), body:has(dialog:modal)').overflow, 'hidden');
  assert.notEqual(declarations(css, 'html').overflow, 'hidden');
  assert.notEqual(declarations(css, 'body').overflow, 'hidden');
});

test('Help shares its safe-area viewport height between fixed header and scrollable body', () => {
  const css = style();
  const dialog = declarations(css, '#helpDialog');
  assert.equal(dialog['max-height'], 'min(760px, calc(100dvh - 28px - env(safe-area-inset-top) - env(safe-area-inset-bottom)))');
  const open = declarations(css, '#helpDialog[open]');
  assert.equal(open.display, 'flex');
  assert.equal(open['flex-direction'], 'column');
  assert.equal(declarations(css, '#helpDialog > .dialog-header').flex, '0 0 auto');
  assert.equal(declarations(css, '#helpClose').flex, '0 0 auto');
  const body = declarations(css, '#helpDialog > .dialog-body');
  assert.equal(body.flex, '1 1 auto');
  assert.equal(body['min-height'], '0');
  assert.equal(body['max-height'], 'none');
  assert.equal(body.overflow, 'auto');
  assert.equal(body['overscroll-behavior'], 'contain');
  assert.doesNotMatch(css, /#helpDialog\s*\{[^}]*display\s*:\s*flex/, 'Closed Help must retain native hidden behavior');
});

test('narrow header wraps the title while utility actions stay unshrunk', () => {
  const narrow = media(style(), 'max-width: 420px');
  const title = declarations(narrow, '.brand-name');
  assert.equal(title.display, 'flex');
  assert.equal(title['flex-wrap'], 'wrap');
  assert.equal(title['white-space'], 'normal');
  assert.equal(title.overflow, 'visible');
  assert.equal(declarations(narrow, '.brand-name > [data-i18n="appName"]')['overflow-wrap'], 'anywhere');
  assert.equal(declarations(narrow, '.header-actions').flex, '0 0 auto');
});

test('mobile root reserves focus-scrolling room for sticky header and fixed tabs', () => {
  const css = style();
  const root = declarations(media(css, 'max-width: 720px'), 'html');
  assert.equal(root['scroll-padding-top'], 'calc(var(--header-height) + 12px)');
  assert.equal(root['scroll-padding-bottom'], 'calc(88px + env(safe-area-inset-bottom))');
  assert.equal(declarations(css, 'html')['scroll-padding-bottom'], undefined, 'Desktop scroll geometry stays unchanged');
});

test('local-processing badge uses a decorative shield without changing its bilingual claim', () => {
  const h = loadApp();
  const badge = h.html.match(/<div class="local-badge">([\s\S]*?)<\/div>/)[1];
  assert.match(badge, /<svg\b[^>]*aria-hidden="true"[^>]*focusable="false"[^>]*><use href="#i-shield"\s*\/>/);
  const shield = h.html.match(/<symbol id="i-shield" viewBox="0 0 24 24">([\s\S]*?)<\/symbol>/)?.[1];
  assert.equal(shield, '<path d="M12 3 5 6v5c0 4.6 2.8 8 7 10 4.2-2 7-5.4 7-10V6z"/><path d="m9 12 2 2 4-5"/>', 'Use the canonical PDF Fill & Sign local-processing shield');
  assert.doesNotMatch(badge, /#i-lock/);
  assert.equal(h.app.I18N.ja.local, '完全ローカル処理');
  assert.equal(h.app.I18N.en.local, 'Fully local processing');
});

test('phone hides the informational local-processing badge while desktop retains it', () => {
  const css = style();
  assert.equal(declarations(css, '.local-badge').display, 'inline-flex');
  assert.equal(declarations(media(css, 'max-width: 720px'), '.local-badge').display, 'none');
});

test('phone shows only intro description before import and hides intro while clips exist', async () => {
  const css = style(), phone = media(css, 'max-width: 720px');
  assert.doesNotMatch(loadApp().html, /id="heroTitle"/);
  assert.equal(declarations(phone, '.page-intro.has-clips').display, 'none');
  assert.equal(declarations(css, '.page-intro').display, 'flex', 'desktop introduction stays visible');

  const h = loadApp({ width: 320 });
  assert.equal(h.app.els.pageIntro.classList.contains('has-clips'), false);
  await h.app.addFiles([h.file('test.wav')]);
  assert.equal(h.app.els.pageIntro.classList.contains('has-clips'), true);
  const [clip] = h.app.state.clips;
  h.app.removeClip(clip.id);
  assert.equal(h.app.els.pageIntro.classList.contains('has-clips'), false, 'last file removal restores intro');
  await h.app.undoLast();
  assert.equal(h.app.els.pageIntro.classList.contains('has-clips'), true, 'Undo restores loaded state');
});

test('phone uses one content panel and separates secondary tools without nested cards', () => {
  const phone = media(style(), 'max-width: 720px');
  const workspace = declarations(phone, '.workspace');
  assert.ok(!['border', 'box-shadow', 'background', 'padding'].some(key => key in workspace));
  assert.doesNotMatch(style().split('@media')[0], /\.workspace\s*\{/, 'do not add an outer desktop card');
  assert.doesNotMatch(loadApp().html, /class="workspace-head"/);
  const sequence = declarations(phone, '.sequence-panel');
  assert.equal(sequence.border, '0');
  assert.equal(sequence['border-top'], '1px solid var(--line)');
  assert.equal(sequence.background, 'transparent');
  const trim = declarations(phone, '.trim-panel');
  assert.equal(trim.border, '0');
  assert.equal(trim['border-top'], '1px solid var(--line)');
  assert.equal(declarations(phone, '.info-cell').background, 'transparent');
  assert.ok(declarations(style(), '.app-pane').border, 'The remaining main panel provides a boundary');
  assert.ok(declarations(style(), '.clip-item.is-selected').background, 'Selected clip remains clear');
});

test('phone editor header has an accessible upward-scroll reveal rule', () => {
  const css = style(), phone = media(css, 'max-width: 720px');
  assert.equal(declarations(css, '.app-header').position, 'sticky');
  assert.equal(declarations(phone, '.app-header.is-scroll-hidden').transform, 'translateY(calc(-100% - 1px))');
  assert.equal(declarations(phone, '.app-header.is-scroll-hidden')['pointer-events'], 'none');
  const html = loadApp().html;
  assert.match(html, /id="appHeader"/);
  assert.match(html, /window\.addEventListener\('scroll',trackMobileHeader,\{passive:true\}\)/);
  assert.match(html, /els\.appHeader\.addEventListener\('focusin',showMobileHeader\)/);
});

test('canonical repository check includes layout regressions for every shipped representation', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const check = fs.readFileSync(path.join(__dirname, '../scripts/check-repository.ps1'), 'utf8');
  const loop = check.match(/foreach \(\$testPath in \$testPaths\) \{([\s\S]*?)\n  \}/)[1];
  assert.ok(loop.includes('$env:AUDIO_APP_HTML = $testPath'));
  assert.ok(loop.includes('tests\\layout.test.cjs'), 'New layout checks must execute for each representation');
  assert.ok(check.includes('src\\index.template.html'));
  assert.ok(check.includes('$rootHtml, $dist'));
  assert.ok(check.includes('$config.build.selfExtract.output'));
});

test('phone layouts hide only the informational footer and preserve editing tabs', () => {
  const css = style(), phone = media(css, 'max-width: 720px');
  assert.equal(declarations(phone, 'footer').display, 'none');
  assert.notEqual(declarations(css.slice(0, css.indexOf('@media')), 'footer').display, 'none');
  assert.equal(declarations(phone, '.mobile-tabs').display, 'grid');
  assert.equal(declarations(phone, '.mobile-tabs').position, 'fixed');
  assert.equal(declarations(phone, '.main').padding, '18px 12px calc(88px + env(safe-area-inset-bottom))');
  assert.doesNotMatch(loadApp().html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)[0], /<(?:button|input|select)\b/);
});

test('picker has visible keyboard focus, a desktop down arrow, and no phone drop instructions', () => {
  const css = style(), phone = media(css, 'max-width: 720px');
  assert.match(declarations(css, '.drop-zone:has(input:focus-visible)').outline, /solid/);
  assert.equal(declarations(phone, '.drop-icon, .drop-copy, .desktop-only').display, 'none');
  assert.equal(declarations(css, '.button.drop-action')['min-height'], '44px');
  assert.match(loadApp().html, /<span class="drop-icon"[^>]*><svg[^>]*><use href="#i-drop"/);
});

test('a keyboard-focused Undo remains visible after the toast timer', () => {
  const active = declarations(style(), '.app-toast.show, .app-toast:focus-within');
  assert.equal(active.opacity, '1');
  assert.equal(active.transform, 'translateY(0)');
});

test('clip reorder instructions follow language and only appear with multiple clips', async () => {
  const h = loadApp({ width: 320, language: 'ja' });
  const hint = h.elements.get('clipReorderHint');
  h.seed(1);
  assert.equal(hint.hidden, true);
  h.seed(2);
  assert.equal(hint.hidden, false);
  assert.equal(hint.querySelector('.phone-only').textContent, '長押しして並べ替え');
  h.app.applyLanguage('en');
  assert.equal(hint.querySelector('.desktop-only').textContent, 'Drag to reorder');
  h.app.removeClip('clip-0');
  assert.equal(hint.hidden, true);
  await h.app.undoLast();
  assert.equal(hint.hidden, false);
});

test('the keyboard grip reorders duplicate names without selecting or resetting trim', async () => {
  const h = loadApp();
  const clips = h.seed(3);
  clips.forEach(clip => { clip.file.name = 'same.wav'; });
  h.app.setTrimRange(clips[1], .2, .8);
  const pressGrip = async key => {
    const control = h.app.els.clipList.children.find(row => row.dataset.id === 'clip-1').querySelector('.clip-grip');
    control.focus();
    await h.press(control, key);
    assert.equal(h.document.activeElement.dataset.clipAction, 'grip');
    assert.equal(h.document.activeElement.closest('.clip-item').dataset.id, 'clip-1');
  };
  await pressGrip('ArrowUp');
  assert.equal(h.app.state.clips[0].id, 'clip-1');
  assert.equal(h.app.state.selectedId, 'clip-0');
  const action = h.app.state.undo;
  await pressGrip('ArrowUp');
  assert.equal(h.app.state.undo, action, 'boundary movement is not another edit');
  await h.app.undoLast();
  assert.equal(h.app.state.clips[1].id, 'clip-1');
  assert.equal(h.app.state.clips[1].trimStart, .2);
  assert.equal(h.app.state.clips[1].trimEnd, .8);
  await pressGrip('ArrowDown');
  assert.equal(h.app.state.clips[2].id, 'clip-1');
});
