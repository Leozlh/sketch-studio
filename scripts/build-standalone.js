#!/usr/bin/env node
'use strict';
// Zero-dependency builder that bundles Sketch Studio into a single standalone
// HTML file (dist/Sketch-Studio-Standalone.html) for offline sharing.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'dist');
const outFile = path.join(outDir, 'Sketch-Studio-Standalone.html');

function dataUri(relPath, mime) {
  const buf = fs.readFileSync(path.join(root, relPath));
  return `data:${mime};base64,${buf.toString('base64')}`;
}

const assetUris = new Map();
for (const name of fs.readdirSync(path.join(root, 'assets'))) {
  if (!name.endsWith('.webp')) continue;
  assetUris.set(`assets/${name}`, dataUri(`assets/${name}`, 'image/webp'));
}
const pencilUri = dataUri('pencil.svg', 'image/svg+xml');

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Inline favicon & brand SVG
html = html.replace(/href="pencil\.svg"/g, `href="${pencilUri}"`);
html = html.replace(/src="pencil\.svg"/g, `src="${pencilUri}"`);

// Inline stylesheets and their asset URLs
html = html.replace(/<link rel="stylesheet" href="([^"]+)"\s*\/>/g, (_, href) => {
  let css = fs.readFileSync(path.join(root, href), 'utf8');
  for (const [rel, uri] of assetUris) {
    css = css.replaceAll(`url(${rel})`, `url("${uri}")`);
  }
  return `<style>\n${css}\n</style>`;
});

// Inline runtime scripts in exact load order, disabling external Worker fetch
let firstScript = true;
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  let js = fs.readFileSync(path.join(root, src), 'utf8');
  for (const [rel, uri] of assetUris) {
    js = js.replaceAll(`'${rel}'`, `'${uri}'`);
  }
  js = js.replace(/<\/script/gi, '<\\/script');
  const prefix = firstScript ? '<script>window.SKETCH_STANDALONE = true;</script>\n  ' : '';
  firstScript = false;
  return `${prefix}<script>\n${js}\n</script>`;
});

assert(!html.includes('href="styles.css"'), 'Uninlined stylesheet remained');
assert(!html.includes('src="app.js"'), 'Uninlined script remained');
assert(!/url\(assets\//.test(html), 'Uninlined asset URL remained');

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${path.relative(root, outFile)} (${kb} KB)`);
