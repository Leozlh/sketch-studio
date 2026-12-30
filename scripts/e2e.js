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

async function checkLabels(page) {
  await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = SketchEngine.LABEL_FONT;
    for (const id of ['cut-circle', 'geo-combo']) {
      for (const yawDeg of [15, 30, 45, 60, 75]) for (const eyeY of [1.35, 2.55, 4.4]) for (const dist of [7.2, 18]) {
        const ops = GeoLessons[id].build({ yawDeg, eyeY, dist });
        const boxes = [];
        if (id === 'cut-circle') {
          boxes.push(PerspectiveEngine.screenBounds(ops.filter(o => o.id.startsWith('cc-sq-')).flatMap(o => o.points)));
        }
        for (const label of ops.filter(o => o.type === 'label')) {
          const w = ctx.measureText(label.text).width;
          const minX = label.x - (label.align === 'center' ? w / 2 : label.align === 'right' ? w : 0);
          const maxX = minX + w, minY = label.y - 7, maxY = label.y + 7;
          if (minX < 30 || maxX > 1090 || minY < 24 || maxY > 665 ||
              boxes.some(b => minX < b.maxX && maxX > b.minX && minY < b.maxY && maxY > b.minY)) {
            throw Error('Label overlap or clipping ' + [label.id, yawDeg, eyeY, dist]);
          }
          boxes.push({ minX, maxX, minY, maxY });
        }
      }
    }
  });
}

async function checkPaper(page) {
  const state = await page.evaluate(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    const frame = rect('.easel'), paper = rect('#sketch-canvas'), grid = rect('#paper-grid');
    return {
      aligned: ['top','left','width','height'].every(k => Math.abs(paper[k] - grid[k]) < .1),
      covered: paper.left <= frame.left + .1 && paper.right >= frame.right - .1 &&
        paper.top <= frame.top + .1 && paper.bottom >= frame.bottom - .1,
      u: (frame.left + frame.width / 2 - paper.left) / paper.width,
      v: (frame.top + frame.height / 2 - paper.top) / paper.height
    };
  });
  assert(state.aligned && state.covered, JSON.stringify(state));
  return state;
}

async function checkMeasuredPoint(page,u,v,touch=false) {
  // A physical marker inherits the sheet transform, including the classroom
  // perspective. Its screen position is independent of the input conversion.
  const [x,y] = await page.locator('.easel').evaluate((easel,[u,v])=>{
    const pin = document.createElement('i');
    pin.style.cssText = 'position:absolute;width:0;height:0;left:'+u+'%;top:'+v+'%';
    easel.append(pin);
    pin.style.transformOrigin='0 0';
    const c = easel.querySelector('canvas');
    const m = new DOMMatrix(getComputedStyle(c).transform);
    const p = new DOMPoint((u/100-.5)*c.offsetWidth,(v/100-.5)*c.offsetHeight);
    const q = p.matrixTransform(m);
    pin.style.transform='translate('+(q.x-p.x)+'px,'+(q.y-p.y)+'px)';
    const bounds = pin.getBoundingClientRect();
    pin.remove();
    return [bounds.x,bounds.y];
  },[u,v]);
  if (touch) await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  const pos = await page.locator('#paper-grid .axis').evaluateAll(([v,h])=>[+v.getAttribute('x1'),+h.getAttribute('y1')]);
  assert(Math.hypot(pos[0]-u,pos[1]-v)<.35,'measuring on transformed sheet '+pos+' expected '+[u,v]);
  assert(await page.isVisible('#paper-position'));
}

async function checkPosition(page) {
  await page.click('#grid-toggle');
  const canvas = page.locator('#sketch-canvas');
  const start = await canvas.boundingBox();
  const x = Math.round(start.x + start.width * .72), y = Math.round(start.y + start.height * .27);
  await canvas.dispatchEvent('wheel', { clientX: x, clientY: y, deltaY: -120, ctrlKey: true, cancelable: true });
  const enlarged = await canvas.boundingBox();
  assert(enlarged.width > start.width);
  await page.click('#grid-toggle');
  await checkMeasuredPoint(page,55,38);
  const mark = await page.textContent('#paper-position');
  for (const [key, dimension, point] of [['x','width',x], ['y','height',y]]) {
    const fraction = (point - start[key]) / start[dimension];
    assert(Math.abs(enlarged[key] + fraction * enlarged[dimension] - point) < .1, 'wheel anchor drift');
  }
  const before = await checkPaper(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.click('.study-focus');
  const after = await checkPaper(page);
  assert(Math.hypot(before.u - after.u, before.v - after.v) < .001, 'resize changed paper center');
  const yaw = () => page.evaluate(() => SphereStudies.pose.yaw);
  const original = await yaw();
  const drag = async dx => {
    const r = await page.locator('.easel').boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width / 2 + dx, r.y + r.height / 2);
    await page.mouse.up();
  };
  await drag(600);
  assert.equal(await yaw(), original);
  const edge = await checkPaper(page);
  assert(edge.u < after.u);
  await page.click('#drag-mode');
  await drag(-45);
  assert.notEqual(await yaw(), original);
  assert.equal(await page.textContent('#paper-position'),mark,'drag moved the crosshair');
  await canvas.focus();
  await page.keyboard.press('Home');
  assert.equal(await page.textContent('#paper-position'),'左 50.0% · 上 50.0%');
  await page.keyboard.press('Shift+ArrowDown');
  assert.equal(await page.textContent('#paper-position'),'左 50.0% · 上 50.1%');
  assert.deepEqual(await checkPaper(page), edge);
  await page.click('#zoom-reset');
  assert.equal(await page.textContent('#zoom-reset'), '100%');
  assert.equal(await page.getAttribute('#drag-mode','aria-pressed'), 'false');
  await page.click('.study-focus');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.click('#grid-toggle');
  assert(!await page.isVisible('#paper-position'));
}

async function checkCarving(page, baseUrl) {
  await page.goto(baseUrl + '/#lesson=pepper&step=8');
  await waitIdle(page);
  await page.click('[data-method="subtract"]');
  await page.locator('.step-item').nth(3).click();
  assert.equal(await page.textContent('#step-readout'), '步骤 4 / 6');
  const canvas = page.locator('#sketch-canvas');
  const frame = () => canvas.evaluate(c => c.toDataURL());
  const initial = await frame();
  await page.click('[data-projection="perspective"]');
  assert.notEqual(await frame(), initial);
  await page.click('#plane-marks');
  await page.locator('#split-balls').fill('23');
  await page.click('#level-slice');
  const leveled = await frame();
  assert(await page.evaluate(() => {
    const p = SphereStudies.pose;
    return p.slice === .23 && p.marks && p.perspective &&
      Math.abs(Math.sin(p.pitch)*PepperCarving.distance-PepperCarving.sliceHeight(p.slice)) < 1e-8;
  }));
  await page.click('#btn-share');
  const link = await page.inputValue('#share-link');
  for (const param of ['method=subtract','marks=1','slice=0.23','projection=perspective']) assert(link.includes(param));
  await page.keyboard.press('Escape');
  await page.click('[data-method="add"]');
  assert.equal(await page.textContent('#step-readout'), '步骤 8 / 11');
  await page.click('[data-method="subtract"]');
  assert.equal(await frame(), leveled);
  await page.reload();
  await waitIdle(page);
  assert.equal(await frame(), leveled);
  const section = page.locator('.layer-toggle').filter({ hasText: '水平截面' }).locator('input');
  await section.uncheck();
  assert(await page.isDisabled('#split-balls'));
  await page.click('#btn-next');
  assert(!(await section.isChecked()));
  await section.check();
  await page.click('#comparison-preview');
  await page.locator('#comparison .model-switch button').filter({ hasText: '切肩部' }).click();
  await page.click('#open-flat');
  assert.equal(await page.textContent('#tip-title'), '第 2 步 · 切出两肩');
  await page.click('#btn-export');
  const [file] = await Promise.all([page.waitForEvent('download'),page.click('#btn-export-svg')]);
  assert.equal(file.suggestedFilename(),'pepper-subtract-step2.svg');
  const svg = fs.readFileSync(await file.path(),'utf8');
  // The base64 paper texture can contain the literal substring 'NaN'.
  assert(await page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text,'image/svg+xml');
    doc.querySelector('image')?.remove();
    return !doc.querySelector('parsererror') && doc.querySelector('path') !== null &&
      doc.documentElement.textContent.includes('肩部留白') && !/NaN|Infinity/.test(doc.documentElement.outerHTML);
  }, svg));
  await page.click('#switch-mode');
  assert.equal(await page.textContent('#step-readout'),'步骤 5 / 6');
  await page.click('#switch-mode');
  assert.equal(await page.textContent('#step-readout'),'步骤 2 / 6');
  await page.goto(link);
  await waitIdle(page);
  assert.equal(await page.textContent('#step-readout'),'步骤 4 / 6');
  assert.equal(await page.getAttribute('#plane-marks','aria-pressed'),'true');
  for (const [width,height] of [[320,568],[390,844],[568,320],[844,390]]) {
    await page.setViewportSize({ width, height });
    await checkNoOverflow(page,'subtraction '+width);
    assert(await page.locator('#pepper-view').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  }
  await page.setViewportSize({width:1440,height:900});
}

async function checkEyeHeight(page,baseUrl) {
  await page.setViewportSize({width:1280,height:720});
  for (const [id,step,height] of [['geo-combo',4,1.88],['cone-cross',11,4.65],['still-life',12,3.36],['cut-circle',5,1.35]]) {
    const eye = +(height+1).toFixed(2);
    await page.goto(baseUrl+'/#lesson='+id+'&step='+step+'&eyeY='+eye+'&yawDeg=37&dist=14');
    await waitIdle(page);
    const stepLabel = await page.textContent('#step-readout');
    const control = page.locator('#btn-level-cam');
    const tip = page.locator('#ellipse-guide');
    assert.equal(await page.textContent('#eye-relation'),'高于柱顶 1.00');
    assert((await page.locator('#practice-open').boundingBox()).y<675,'practice inaccessible at '+id);
    await control.click();
    await waitIdle(page);
    assert.equal(await page.inputValue('#ctrl-eye'),String(height));
    assert.equal(await page.textContent('#eye-relation'),'与柱顶等高');
    assert.equal(await control.getAttribute('aria-pressed'),'true');
    assert.equal(await page.textContent('#step-readout'),stepLabel);
    if (id==='cut-circle') {
      assert.match(await tip.getAttribute('aria-label'),/平视成线/);
      assert.match(await page.textContent('#tip-body'),/收成了一条线/);
    }
    await page.locator('#ctrl-yaw').fill('31');
    await waitIdle(page);
    await control.click();
    await waitIdle(page);
    assert.equal(await page.inputValue('#ctrl-eye'),String(eye));
    assert.equal(await page.inputValue('#ctrl-yaw'),'31');
    assert.equal(await page.inputValue('#ctrl-dist'),'14');
    assert.equal(await page.textContent('#step-readout'),stepLabel);
  }
  await page.locator('.step-item').nth(1).click();
  for (const [dist,offset] of [[7.2,'9.4%'],[18,'3.8%']]) {
    await page.locator('#ctrl-dist').fill(String(dist));
    await waitIdle(page);
    assert((await page.getAttribute('#ellipse-guide','aria-label')).includes(offset));
    assert((await page.textContent('#tip-body')).includes(offset));
  }
  await page.setViewportSize({width:1440,height:900});
}

async function checkPractice(page,baseUrl) {
  await page.goto(baseUrl+'/#lesson=pepper&method=subtract&projection=perspective&slice=0.68&step=6');
  await waitIdle(page);
  const frame = () => page.locator('#sketch-canvas').evaluate(c=>c.toDataURL());
  const initial = await frame();
  const time = await page.inputValue('#timeline');
  await page.locator('#sketch-canvas').focus();
  await page.keyboard.press('p');
  const dialog = page.locator('#practice'), paper = page.locator('#practice-paper');
  const guess = () => paper.locator('[data-guess]').evaluate(g=>{
    const {e,f} = g.transform.baseVal.getItem(0).matrix;
    return [e,f];
  });
  const fits = async () => {
    const dimensions = await dialog.evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]);
    assert(dimensions.every(n=>n<=1),'practice overflow '+dimensions+' at '+JSON.stringify(page.viewportSize()));
  };
  assert.equal(await dialog.getAttribute('data-drill'),'slice');
  assert(await page.isDisabled('#practice-submit'));
  const box = await paper.boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.4);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.25,box.y+box.height*.75,{steps:4});
  await page.mouse.up();
  const [x,y] = await guess();
  assert(Math.abs(x-150)<2 && Math.abs(y-450)<2);
  assert.deepEqual(await paper.boundingBox(),box,'first placement must not move the sheet');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowUp');
  assert.deepEqual(await guess(),[x+1,y-15]);
  await page.check('#practice-grid');
  await page.click('button[data-drill="construct"]');
  assert(await page.isDisabled('#practice-submit'));
  await page.click('button[data-drill="slice"]');
  await page.setViewportSize({width:390,height:844});
  assert.deepEqual(await guess(),[x+1,y-15]);
  await paper.focus();
  await page.keyboard.press('Enter');
  assert.equal(await paper.getAttribute('aria-disabled'),'true');
  assert.equal(await paper.locator('path').count(),3);
  await fits();
  await page.click('#practice-retry');
  assert(await page.isDisabled('#practice-submit'));
  await page.click('button[data-drill="construct"]');
  for (const [i,[width,height]] of [[390,844],[568,320],[320,568],[844,390]].entries()) {
    await page.setViewportSize({width,height});
    assert.equal(await page.textContent('#practice-count'),(i+1)+' / 4');
    await page.click('#practice-hint');
    await fits();
    const rect = await paper.boundingBox();
    const {x:tx,y:ty} = await page.evaluate(i=>Practice.construction().tasks[i],i);
    await page.mouse.click(rect.x+rect.width*tx/900,rect.y+rect.height*ty/560);
    const [px,py] = await guess();
    assert(Math.hypot(px-tx,py-ty)<.1,'wrong paper coordinates at '+width);
    await page.keyboard.press('Enter');
    assert.match(await page.textContent('#practice-result'),/吻合/);
    await fits();
    if (i===3) assert.match(await page.textContent('#practice-note'),/四点都已对齐/);
    await page.click('#practice-submit');
  }
  assert.equal(await page.textContent('#practice-count'),'1 / 4');
  await page.click('button[data-drill="copy"]');
  await page.setViewportSize({width:320,height:568});
  await paper.click();
  await page.click('#practice-submit');
  assert(await page.isVisible('.practice-answer canvas'));
  await fits();
  await page.setViewportSize({width:1440,height:900});
  await page.keyboard.press('Escape');
  await waitIdle(page);
  assert.equal(await page.inputValue('#timeline'),time);
  assert.equal(await frame(),initial,'practice changed current lesson');
}

async function checkFacePlanes(page,baseUrl) {
  const read=()=>page.textContent('#head-readout');
  await page.goto(baseUrl+'/#lesson=face&step=12&probe=eyes&projection=perspective&pitch=.37');
  await waitIdle(page);
  assert.equal(await page.getAttribute('[data-probe="eyes"]','aria-pressed'),'true');
  assert.match(await read(),/眼部.*透视.*纸上高差/);
  await page.click('#head-level');
  assert.match(await read(),/同一行/);
  await page.click('[data-probe="mouth"]');
  assert.match(await read(),/口部.*同一行/);
  await page.click('#btn-share');
  const url=await page.inputValue('#share-link');
  assert(url.includes('probe=mouth') && url.includes('projection=perspective'));
  await page.keyboard.press('Escape');
  await page.click('#head-level');
  assert.equal(await page.evaluate(()=>SphereStudies.pose.pitch),.37);
  await page.goto(url);
  await waitIdle(page);
  assert.match(await read(),/口部.*透视.*同一行/);
  await page.setViewportSize({width:390,height:844});
  await page.click('[data-probe="nose"]');
  await page.click('[data-head-project="parallel"]');
  assert(await page.isVisible('#head-readout'));
  assert.match(await read(),/鼻底.*正投影.*同一行/);
  assert.equal(await page.evaluate(()=>SphereStudies.pose.pitch),0);
  await checkNoOverflow(page,'3D face section');
  await page.click('#reset-view');
  assert(await page.isDisabled('#head-level'));
  assert(!await page.isVisible('#head-readout'));
  await page.setViewportSize({width:1440,height:900});
}

async function checkPlacement(page,baseUrl) {
  const paper=page.locator('#place-paper'), dialog=page.locator('#placement');
  const active=()=>page.inputValue('#place-topic');
  const snapshot=()=>page.evaluate(()=>['timeline','ctrl-yaw','ctrl-eye','ctrl-dist'].map(id=>
    document.getElementById(id).value).concat(document.getElementById('tip-title').textContent));
  const select=id=>page.selectOption('#place-topic',id);
  for (const [route,topic] of [['face&mode=2d&step=4','eyes'],['face&step=3','jaw'],
    ['still-life&step=2','table'],['geo-combo&step=3','seam'],['cut-circle&step=1','square'],
    ['cone-cross&step=5','axis']]) {
    await page.goto(baseUrl+'/#lesson='+route);
    await waitIdle(page);
    await page.click('#place-open');
    assert.equal(await active(),topic);
    // Walk every SVG state, including the unassisted and corrected views.
    const failed=await dialog.evaluate(d=>{
      const menu=d.querySelector('select');
      const order=Array.from(menu.options,o=>o.value);
      const paper=d.querySelector('#place-paper');
      const bad=[];
      for (const id of order) {
        menu.value=id;
        menu.dispatchEvent(new Event('change'));
        for (const button of d.querySelectorAll('#place-stages button')) {
          button.click();
          if (!paper.querySelector('.place-front path') || /NaN|Infinity/.test(paper.innerHTML)) bad.push(id);
        }
        d.querySelector('#place-try').click();
        if (paper.querySelector('.place-ghost path')) bad.push(id+' leaked the drawing');
        d.querySelector('[data-shift]').click();
        d.querySelector('#place-next').click();
        if (!paper.querySelector('.pin-target')) bad.push(id+' missing result');
        d.querySelector('#place-try').click();
      }
      return bad;
    });
    assert.deepEqual(failed,[]);
    await page.keyboard.press('Escape');
  }
  await page.goto(baseUrl+'/#lesson=cone-cross&step=16');
  await waitIdle(page);
  const before=await snapshot();
  await page.locator('#sketch-canvas').focus();
  await page.keyboard.press('l');
  assert.equal(await active(),'joint');
  await page.click('#place-stages button:nth-child(3)');
  const count=()=>paper.locator('.place-pin').count();
  assert.equal(await count(),4);
  await page.focus('#place-slice');
  await page.keyboard.press('End');
  assert.equal(await count(),2);
  await page.click('#place-level');
  assert(await page.isDisabled('#place-try'));
  await page.click('#place-level');
  assert(!await page.isDisabled('#place-try'));
  await page.click('#place-reset');
  assert.equal(await count(),4);
  await page.uncheck('#place-reference');
  assert.equal(await paper.locator('.place-ghost path').count(),0);
  await page.check('#place-whole');
  await select('cone');
  await page.click('#place-try');
  assert(await page.isDisabled('#place-next'));
  for (const [i,[width,height]] of [[390,844],[844,390],[320,568]].entries()) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(50);
    const xy=await paper.evaluate((svg,i)=>{
      const id='cone-cross', l=StudioLessons[id];
      const t=PlacementLessons.build(id,l.defaultCam).topics.find(t=>t.id==='cone');
      const {width,height}=svg.viewBox.baseVal;
      const p=Placement.viewBox(t.focus,width,height).toView(t.trials[i].target);
      const q=new DOMPoint(p.x,p.y).matrixTransform(svg.getScreenCTM());
      return [q.x,q.y];
    },i);
    await page.mouse.click(...xy);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    assert.match(await page.textContent('#place-answer'),/已对准/);
    assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1 && d.scrollHeight<=d.clientHeight+1));
    await page.click('#place-next');
  }
  assert(await page.isVisible('#place-stages'));
  await page.click('#place-adjust');
  assert(await page.isVisible('#place-eye'));
  await page.focus('#place-yaw');
  await page.keyboard.press('End');
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:1440,height:900});
  // Restoring the classroom also restores its timed observation pauses.
  await page.waitForFunction(()=>document.querySelector('.board-area').classList.contains('classroom'));
  await waitIdle(page);
  assert.deepEqual(await snapshot(),before,'examining a plane changed the drawing');
}

async function checkTouch(browser, url) {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(url + '/#lesson=pepper&step=5');
    await waitIdle(page);
    await page.click('#grid-toggle');
    await page.click('#grid-toggle');
    await checkMeasuredPoint(page,24,77,true);
    const mark = await page.textContent('#paper-position');
    const input = await page.context().newCDPSession(page);
    const touch = (type, ...points) => input.send('Input.dispatchTouchEvent', {
      type, touchPoints: points.map(([id,x,y]) => ({ id, x, y }))
    });
    const canvas = page.locator('#sketch-canvas');
    const start = await canvas.boundingBox();
    const y = Math.round(start.y + start.height * .36);
    await touch('touchStart', [1,90,y]);
    await touch('touchStart', [1,90,y], [2,190,y]);
    await touch('touchMove', [1,70,y], [2,250,y]);
    const enlarged = await canvas.boundingBox();
    assert(Math.abs(enlarged.width / start.width - 1.8) < .01, 'two contacts must stay captured');
    assert(Math.abs(enlarged.x + (140 - start.x) * 1.8 - 160) < 1, 'pinch midpoint drift');
    assert(Math.abs(enlarged.y + (y - start.y) * 1.8 - y) < 1, 'pinch height drift');
    await touch('touchEnd', [2,250,y]);
    await touch('touchMove', [1,90,y]);
    await touch('touchEnd');
    assert.equal(await page.textContent('#paper-position'),mark,'pinch moved the crosshair');
    assert(Math.abs((await canvas.boundingBox()).x - enlarged.x - 20) < 1, 'remaining finger should pan');
    await checkPaper(page);
    await page.tap('#practice-open');
    const paper = page.locator('#practice-paper');
    const paperBox = await paper.boundingBox();
    await paper.tap();
    const guess = paper.locator('[data-guess]');
    assert(await guess.isVisible());
    assert.deepEqual(await paper.boundingBox(),paperBox,'mobile nudge controls moved the answer paper');
    const startX = await guess.evaluate(g=>g.transform.baseVal.getItem(0).matrix.e);
    await page.tap('[data-move="ArrowRight"]');
    assert.equal(await guess.evaluate(g=>g.transform.baseVal.getItem(0).matrix.e),startX+2);
    await page.tap('#practice-submit');
    assert.equal(await paper.getAttribute('aria-disabled'),'true');
    await page.tap('#practice [data-close]');
    for (const [width,height] of [[844,390],[568,320],[320,640]]) {
      await page.setViewportSize({ width, height });
      await checkNoOverflow(page, 'touch:' + width);
      await checkPaper(page);
      const bar = await page.locator('.transport').boundingBox();
      assert(bar.y + bar.height <= height + 1, 'playback outside viewport at ' + width);
    }
    await page.goto(url+'/#lesson=still-life&step=3');
    await waitIdle(page);
    await page.tap('#place-open');
    await page.tap('#place-try');
    await page.tap('#place-paper');
    await page.tap('[data-shift="ArrowRight"]');
    await page.tap('#place-next');
    assert(await page.isVisible('#place-paper .pin-target'));
    const cursor=page.locator('#place-paper .place-cursor');
    const placed=await cursor.getAttribute('transform');
    await page.tap('#place-prev');
    assert.equal(await cursor.getAttribute('transform'),placed);
    assert(!await page.isVisible('#place-paper .pin-target'));
    await page.tap('#place-prev');
    assert(await page.isDisabled('#place-next'));
  } finally { await page.close(); }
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
    page.on('requestfailed', r => failed.push(r.url() + ' ' + r.failure()?.errorText));

    // 1. Desktop 1440x900: all 6 lessons + new interactions
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(baseUrl + '/');
    await waitIdle(page);

    for (const id of ['pepper', 'face', 'still-life', 'cone-cross', 'geo-combo', 'cut-circle']) {
      await page.click(`[data-lesson="${id}"]`);
      await waitIdle(page);
      await checkNoOverflow(page, 'desktop:' + id);
      await page.click('#practice-open');
      assert.equal(await page.getAttribute('#practice','data-drill'),'copy');
      assert(await page.isVisible('#practice-example canvas'));
      assert(!await page.isVisible('button[data-drill="slice"]'));
      await page.keyboard.press('Escape');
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
    assert.equal(await page.evaluate(() => document.getElementById('paper-grid').hasAttribute('hidden')), false);
    await page.click('#grid-toggle');
    assert.equal(await page.textContent('#grid-toggle'), '十字线');
    await page.click('#grid-toggle');
    assert.equal(await page.textContent('#grid-toggle'), '网格');
    assert.equal(await page.evaluate(() => document.getElementById('paper-grid').hasAttribute('hidden')), true);

    await checkLabels(page);
    await checkPosition(page);
    await checkTouch(browser, baseUrl);
    await checkCarving(page, baseUrl);
    await checkPractice(page,baseUrl);
    await checkEyeHeight(page,baseUrl);
    await checkFacePlanes(page,baseUrl);
    await checkPlacement(page,baseUrl);

    // Test deep link reload stability + PNG/SVG exports
    await page.goto(baseUrl + '/#lesson=cone-cross&step=10&dist=12');
    await waitIdle(page);
    assert.equal(await page.textContent('#step-readout'), '步骤 10 / 23');
    assert.equal(await page.textContent('#val-dist'), '12.0');
    await page.click('#grid-toggle');
    await page.click('#grid-toggle');
    await checkMeasuredPoint(page,64,36);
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
      await page.goto(pathToFileURL(standalone).href + '#lesson=pepper&method=subtract&step=6&marks=1');
      await waitIdle(page);
      assert.equal(await page.textContent('#tip-title'), '第 6 步 · 刻出瓣沟');
      await page.click('#practice-open');
      assert.equal(await page.getAttribute('#practice','data-drill'),'slice');
      await page.keyboard.press('Escape');
      await page.goto(pathToFileURL(standalone).href + '#lesson=cone-cross&step=10&dist=12');
      await waitIdle(page);
      assert.equal(await page.textContent('#step-readout'), '步骤 10 / 23');
      assert.equal(await page.textContent('#val-dist'), '12.0');
      assert.equal(await page.evaluate(() => document.getElementById('ellipse-guide').hidden), false);
      await page.click('#place-open');
      assert.equal(await page.inputValue('#place-topic'),'base-rim');
      await page.selectOption('#place-topic','joint');
      assert(await page.isVisible('#place-inset'));
      await page.keyboard.press('Escape');
      await page.goto(pathToFileURL(standalone).href + '#lesson=face&step=12&probe=nose&projection=perspective&pitch=.32');
      await waitIdle(page);
      assert.match(await page.textContent('#head-readout'),/鼻底.*透视.*纸上高差/);
      await page.click('#head-level');
      assert.match(await page.textContent('#head-readout'),/同一行/);
    }

    assert.deepEqual(errors, [], 'Unexpected console/page errors: ' + errors.join('; '));
    assert.deepEqual(warnings, [], 'Unexpected console warnings: ' + warnings.join('; '));
    assert.deepEqual(failed, [], 'Failed network requests: ' + failed.join('; '));
    console.log('E2E checks passed: 6 lessons, pepper carving, head sections, constructions, placement exercises, plaster mode, grid overlay, wheel zoom, exports, mobile & standalone HTML');
  } finally {
    await browser.close();
    server.close();
  }
})();
