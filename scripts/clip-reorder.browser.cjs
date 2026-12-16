'use strict';
// Exercise the real pointer/touch path and verify the downloaded samples, not only DOM order.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const frames = 11025;
function clip(index) {
  const buffer = Buffer.alloc(44 + frames * 2);
  buffer.write('RIFF'); buffer.writeUInt32LE(36 + frames * 2, 4);
  buffer.write('WAVEfmt ', 8); buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(44100, 24); buffer.writeUInt32LE(88200, 28);
  buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i++) buffer.writeInt16LE((index + 1) * 1000, 44 + 2 * i);
  return { name: 'same-name.wav', mimeType: 'audio/wav', buffer };
}

async function checkClipReorder(browser, file = 'dist/index.html') {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 320, height: 568 } : { width: 1360, height: 960 },
      hasTouch: touch, isMobile: touch, locale: touch ? 'ja' : 'en', acceptDownloads: true
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
    const list = page.locator('#clipList');
    const rows = list.locator('.clip-item');
    const ids = () => rows.evaluateAll(nodes => nodes.map(node => node.dataset.id));
    const point = async (index, fraction = .5) => {
      const rect = await rows.nth(index).boundingBox();
      return { x: rect.x + 68, y: rect.y + rect.height * fraction };
    };
    try {
      const load = async count => {
        await page.goto(pathToFileURL(path.resolve(file)).href);
        await page.locator('#fileInput').setInputFiles(Array.from({ length: count }, (_, i) => clip(i)));
        await page.waitForFunction(() => document.querySelector('#clipList .is-selected') && document.querySelector('#waveOverlay').hidden);
        await page.waitForFunction(() => !document.querySelector('#clipList [data-duration="pending"]'));
        assert.equal(await list.locator('[data-duration="unknown"]').count(), 0, 'synthetic clips have known durations');
        if (touch) await page.locator('[data-page-target="clips"]').click();
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        return ids();
      };
      const [a, b, c] = await load(3);
      if (!touch) {
        const from = await point(2), to = await point(0, .15);
        async function drag() {
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(to.x, to.y, { steps: 5 });
          assert.equal(await page.locator('.clip-drag-preview').count(), 1, 'whole row lifts');
          const preview = await page.locator('.clip-drag-preview').boundingBox();
          assert.ok(Math.abs(preview.y + preview.height / 2 - to.y) < 3, 'lifted row tracks pointer');
          await page.waitForFunction(y => document.querySelector('#clipList .clip-item').getBoundingClientRect().top > y + 25, to.y);
          assert.deepEqual(await ids(), [a, b, c], 'neighbors slide before any order change');
        }
        const remove = await rows.nth(2).locator('.remove').boundingBox();
        await page.mouse.move(remove.x + remove.width / 2, remove.y + remove.height / 2);
        await page.mouse.down();
        await page.mouse.move(from.x, from.y, { steps: 3 });
        await page.mouse.up();
        assert.equal(await list.locator('.is-selected').getAttribute('data-id'), a, 'a drag from Remove never selects the row');
        await drag();
        await page.keyboard.press('Escape');
        await page.mouse.up();
        assert.equal(await page.locator('.clip-drag-preview').count(), 0);
        assert.deepEqual(await ids(), [a, b, c], 'Escape cancels');
        await drag();
        await page.mouse.up();
        assert.deepEqual(await ids(), [c, a, b]);
        assert.equal(await list.locator('.is-selected').getAttribute('data-id'), a, 'selection did not move');
        assert.equal(await page.evaluate(() => document.activeElement.closest('.clip-item')?.dataset.id), c);
        await page.locator('#toastAction').click();
        assert.deepEqual(await ids(), [a, b, c], 'one Undo restores every position');
        await drag();
        await page.mouse.up();
        await page.locator('#outputFormatSelect').selectOption('wav');
        await page.locator('#exportButton').click();
        const download = page.waitForEvent('download');
        await page.locator('#downloadButton').click();
        const wav = fs.readFileSync(await (await download).path());
        for (const [index, expected] of [3000,1000,2000].entries()) {
          const actual = wav.readInt16LE(44 + 4 * (index * frames + 1024));
          assert.ok(Math.abs(actual - expected) < 10, 'saved PCM follows committed order');
        }
        const long = await load(18);
        const start = await point(0), bounds = await list.boundingBox();
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await page.mouse.move(start.x, bounds.y + bounds.height - 8);
        await page.waitForFunction(() => {
          const list = document.querySelector('#clipList');
          return list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
        });
        await page.mouse.up();
        assert.deepEqual(await ids(), [...long.slice(1), long[0]], 'nested list scrolls under a held card');
      } else {
        const cdp = await page.context().newCDPSession(page);
        const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        const from = await point(0), to = await point(2, .8);
        const hold = async () => {
          await send('touchStart', { ...from, id: 0 });
          await page.locator('.clip-drag-preview').waitFor({ timeout: 2000 });
          await send('touchMove', { ...to, id: 0 });
        };
        await hold();
        await send('touchCancel');
        assert.deepEqual(await ids(), [a, b, c]);
        await hold();
        await send('touchStart', { ...to, id: 0 }, { x: to.x + 32, y: to.y, id: 1 });
        await send('touchEnd');
        assert.deepEqual(await ids(), [a, b, c], 'a second touch cancels the held card');
        await hold();
        await send('touchEnd');
        assert.deepEqual(await ids(), [b, c, a]);
        assert.equal(await list.isVisible(), true, 'release does not enter the editor');
        assert.equal(await list.locator('.is-selected').getAttribute('data-id'), a);
        const long = await load(18);
        await send('touchStart', from);
        await send('touchMove', { x: from.x, y: from.y - 90 });
        await send('touchEnd');
        await page.waitForFunction(() => scrollY > 5);
        assert.deepEqual(await ids(), long, 'normal swipe scrolls instead of lifting');
        await load(18);
        await send('touchStart', from);
        await page.locator('.clip-drag-preview').waitFor({ timeout: 2000 });
        const edge = (await page.locator('#mobileTabs').boundingBox()).y - 12;
        await send('touchMove', {x: from.x, y: edge});
        await page.waitForFunction(y => document.querySelector('#clipList').getBoundingClientRect().bottom <= y + 18, edge);
        const beforeDrop = await ids();
        await send('touchEnd');
        assert.deepEqual(await ids(), [...beforeDrop.slice(1), beforeDrop[0]], 'held touch scrolls to the end');
      }
      assert.deepEqual(errors, []);
      console.log('Clip reorder passed: ' + (touch ? 'phone touch' : 'desktop pointer and WAV'));
    } finally {
      await page.close();
    }
  }
}

module.exports = checkClipReorder;
