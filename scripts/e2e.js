#!/usr/bin/env node
'use strict';
// Headless Chromium E2E verification for Sketch Studio (HTTP + Standalone file://).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let chromium;
try { ({ chromium } = require('playwright-core')); }
catch { ({ chromium } = require('playwright')); }

const root = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
};

function startServer() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(root, rel);
      if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        return res.end('Not found');
      }
      const ext = path.extname(full);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function waitIdle(page) {
  await page.waitForFunction(
    () => document.querySelector('.board-area')?.getAttribute('aria-busy') !== 'true',
    { timeout: 30000 }
  );
  await page.waitForTimeout(150);
}

async function checkNoOverflow(page, label) {
  const info = await page.evaluate(() => ({
    vw: window.innerWidth,
    sw: document.documentElement.scrollWidth,
  }));
  assert(info.sw <= info.vw + 1, `${label}: horizontal overflow ${info.sw} > ${info.vw}`);
}

(async () => {
  const { server, baseUrl } = await startServer();
  const chromeBin = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
  const browser = await chromium.launch(chromeBin ? { executablePath: chromeBin } : {});
  const errors = [];
  const warnings = [];
  const failed = [];
  try {
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => {
      if (m.type() === 'error') errors.push('console: ' + m.text());
      if (m.type() === 'warning') warnings.push('warning: ' + m.text());
    });
    page.on('requestfailed', r => failed.push(r.url()));

    // 1. Desktop 1440x900: all 6 lessons + new interactions
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(baseUrl + '/');
    await waitIdle(page);

    for (const id of ['pepper', 'face', 'still-life', 'cone-cross', 'geo-combo', 'cut-circle']) {
      await page.click(`[data-lesson="${id}"]`);
      await waitIdle(page);
      await checkNoOverflow(page, 'desktop:' + id);
    }

    // Test plaster monochrome toggle on pepper
    await page.click('[data-lesson="pepper"]');
    await waitIdle(page);
    await page.locator('#step-list .step-item').nth(10).click();
    await page.waitForTimeout(120);
    const beforePlaster = await page.evaluate(() => document.getElementById('sketch-canvas').toDataURL());
    await page.check('#plaster-mode');
    await page.waitForTimeout(120);
    const afterPlaster = await page.evaluate(() => document.getElementById('sketch-canvas').toDataURL());
    assert.notEqual(beforePlaster, afterPlaster, 'plaster toggle should re-render canvas');
    await page.uncheck('#plaster-mode');

    // Test reference grid cycling + Ctrl+wheel zoom
    await page.click('#grid-toggle');
    assert.equal(await page.textContent('#grid-toggle'), '九宫格');
    assert.equal(await page.evaluate(() => document.getElementById('paper-grid').hidden), false);
    await page.click('#grid-toggle');
    assert.equal(await page.textContent('#grid-toggle'), '十字线');
    await page.click('#grid-toggle');
    assert.equal(await page.textContent('#grid-toggle'), '网格');
    assert.equal(await page.evaluate(() => document.getElementById('paper-grid').hidden), true);

    await page.evaluate(() => {
      const c = document.getElementById('sketch-canvas');
      c.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, ctrlKey: true, cancelable: true }));
    });
    const zoomText = await page.textContent('#zoom-reset');
    assert(parseInt(zoomText, 10) > 100, 'Ctrl+wheel should zoom in, got ' + zoomText);
    await page.click('#zoom-reset');
    assert.equal(await page.textContent('#zoom-reset'), '100%');

    // Test deep link reload stability + PNG/SVG exports
    await page.goto(baseUrl + '/#lesson=cone-cross&step=10&dist=12');
    await waitIdle(page);
    assert.equal(await page.textContent('#step-readout'), '步骤 10 / 23');
    assert.equal(await page.textContent('#val-dist'), '12.0');
    await page.reload();
    await waitIdle(page);
    assert.equal(await page.textContent('#step-readout'), '步骤 10 / 23');

    await page.click('#btn-export');
    const [dlPng] = await Promise.all([page.waitForEvent('download'), page.click('#btn-export-png')]);
    assert(dlPng.suggestedFilename().endsWith('.png'));
    await page.click('#btn-export');
    const [dlSvg] = await Promise.all([page.waitForEvent('download'), page.click('#btn-export-svg')]);
    assert(dlSvg.suggestedFilename().endsWith('.svg'));

    // 2. Mobile 390x844 overflow check across lessons
    await page.setViewportSize({ width: 390, height: 844 });
    for (const id of ['pepper', 'still-life', 'cone-cross', 'cut-circle']) {
      await page.click(`[data-lesson="${id}"]`);
      await waitIdle(page);
      await checkNoOverflow(page, 'mobile390:' + id);
    }

    // 3. Standalone single-file offline HTML check
    const standalone = path.join(root, 'dist', 'Sketch-Studio-Standalone.html');
    if (fs.existsSync(standalone)) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(pathToFileURL(standalone).href + '#lesson=cone-cross&step=10&dist=12');
      await waitIdle(page);
      assert.equal(await page.textContent('#step-readout'), '步骤 10 / 23');
      assert.equal(await page.textContent('#val-dist'), '12.0');
      assert.equal(await page.evaluate(() => document.getElementById('ellipse-guide').hidden), false);
    }

    assert.deepEqual(errors, [], 'Unexpected console/page errors: ' + errors.join('; '));
    assert.deepEqual(warnings, [], 'Unexpected console warnings: ' + warnings.join('; '));
    assert.deepEqual(failed, [], 'Failed network requests: ' + failed.join('; '));
    console.log('E2E checks passed: 6 lessons, plaster mode, grid overlay, wheel zoom, exports, mobile & standalone HTML');
  } finally {
    await browser.close();
    server.close();
  }
})();
