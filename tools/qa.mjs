// miniPottering · tools/qa.mjs — облегчённый финальный QA.
// Проверяет file:// (index.html), интерактивы, виды, адаптив и standalone-сборку.
// Для ускорения в headless используется window.__MINIPOTTERING__.advanceSim() —
// программное продвижение симуляции; реальный рендер-цикл при этом остаётся рабочим.
// Независимые сценарии (основной, ремесло, PWA, standalone) идут параллельно.
// Запуск: node tools/qa.mjs | --file (без standalone) | --standalone | --software (без GPU)
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { findChrome } from './chrome.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'screenshots');
await mkdir(SHOTS, { recursive: true });
const argv = process.argv.slice(2);
const standaloneOnly = argv.includes('--standalone');
const prefix = standaloneOnly ? 'qa-standalone' : 'qa';
const CHROME = findChrome();

const report = { startedAt: new Date().toISOString(), browser: path.basename(CHROME), checks: [], failures: [], consoleErrors: [], pageErrors: [], requestFailures: [], externalRequests: [], data: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function check(name, ok, detail = '') {
  report.checks.push({ name, ok: !!ok, detail: String(detail || '') });
  if (!ok) report.failures.push(name + (detail ? ' — ' + detail : ''));
  console.log((ok ? '  ok    ' : '  FAIL  ') + name + (detail ? '  [' + detail + ']' : ''));
}
function wire(page, tag) {
  page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(tag + ': ' + m.text()); });
  page.on('pageerror', (e) => report.pageErrors.push(tag + ': ' + e.message));
  page.on('requestfailed', (r) => report.requestFailures.push(tag + ': ' + r.url() + ' ' + ((r.failure() && r.failure().errorText) || '')));
  page.on('request', (r) => { const u = r.url(); if (!(u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('http://127.0.0.1:'))) report.externalRequests.push(tag + ': ' + u); });
}
const urlFor = (rel) => pathToFileURL(path.join(ROOT, rel)).href;

async function waitReady(page) {
  await page.waitForFunction(() => !!(window.__MINIPOTTERING__ && window.__MINIPOTTERING__.ready && window.__MINIPOTTERING__.ready()), null, { timeout: 180000 });
  await page.waitForFunction(() => document.body.classList.contains('is-ready'), null, { timeout: 15000 });
  await page.waitForFunction(() => { const l = document.getElementById('loading'); return l && l.hidden; }, null, { timeout: 15000 }).catch(() => {});
  await sleep(500);
}
async function advance(page, seconds) {
  await page.evaluate((s) => window.__MINIPOTTERING__.advanceSim(s), seconds);
  await sleep(110);
}
async function renderNow(page) { await page.evaluate(() => window.__MINIPOTTERING__.renderNow()); await sleep(120); }
async function snap(page, name, wait = 360) {
  await advance(page, 0.12);
  await renderNow(page);
  await sleep(wait);
  await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
  console.log('  shot  ' + name + '.jpg');
}
async function openPanel(page, id) {
  await page.waitForFunction((pid) => { const e = document.getElementById(pid); return e && !e.hidden && e.classList.contains('is-open'); }, id, { timeout: 15000 });
  await sleep(330);
}
async function closeInspector(page) {
  if (await page.locator('#inspector').isVisible()) {
    await page.locator('#inspector-close').click();
    await sleep(430);
  }
}
async function S(page) {
  return page.evaluate(() => {
    const M = window.__MINIPOTTERING__;
    return {
      gasOn: M.state.gasOn, wheelRunning: M.state.wheelRunning, wheelProgress: M.state.wheelProgress, wheelComplete: M.state.wheelComplete,
      potsMade: M.state.potsMade, kilnOn: M.state.kilnOn, kilnTemp: M.state.kilnTemp, kilnProgress: M.state.kilnProgress,
      glazeStirred: M.state.glazeStirred, clayTaken: M.state.clayTaken, rackChecked: M.state.rackChecked, shelfFeatured: M.state.shelfFeatured,
      catPetted: M.state.catPetted, shelfCount: M.state.shelfCount, rackCount: M.state.rackCount, selectedId: M.state.selectedId,
      soundOn: M.state.soundOn, markersOn: M.state.markersOn, view: M.state.view,
      inspectorOpen: M.ui.isInspectorOpen(), journalOpen: M.ui.isJournalOpen(), helpOpen: M.ui.isHelpOpen(),
      title: document.getElementById('inspector-title').textContent,
      actionLabel: document.getElementById('inspector-action-label').textContent,
      actionDisabled: document.getElementById('inspector-action').disabled,
      status: document.getElementById('inspector-status-text').textContent,
    };
  });
}

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...(argv.includes('--software') ? ['--use-angle=swiftshader'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--disable-dev-shm-usage', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});

// Путь кувшина, чаепитие, пламя, русская раскладка, сохранение между визитами
async function craftJob() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage(); wire(page, 'craft'); page.setDefaultTimeout(30000);
  await page.goto(urlFor('index.html')); await waitReady(page);
  const action = (id) => page.evaluate((i) => window.__MINIPOTTERING__.action(i), id);
  const get = (key) => page.evaluate((k) => JSON.parse(JSON.stringify(window.__MINIPOTTERING__.state[k])), key);
  await action('kiln'); await advance(page, 5); await action('kiln'); await advance(page, 60);
  for (let i = 0; i < 2; i += 1) { await action('wheel'); await advance(page, 8.5); await action('wheel'); await advance(page, 2.5); }
  let batch = await get('batch');
  check('партия: два сырых кувшина на доске', batch.total === 2 && batch.raw === 2, JSON.stringify(batch));
  await action('kiln'); await advance(page, 5);
  batch = await get('batch');
  check('партия: кувшины в горне', batch.inKiln === 2, JSON.stringify(batch));
  const flames = await page.evaluate(() => {
    let visible = 0, broken = 0;
    window.__MINIPOTTERING__.scene.getObjectByName('kiln').traverse((o) => {
      if (!Number.isFinite(o.matrixWorld.elements[0])) broken += 1;
      if (o.userData.k !== undefined && o.visible && o.scale.y > 0.05) visible += 1;
    });
    return { visible, broken };
  });
  check('пламя горна видно', flames.visible > 0 && flames.broken === 0, JSON.stringify(flames));
  await advance(page, 11); await action('kiln'); await advance(page, 2.5);
  batch = await get('batch');
  check('партия: обжиг закончен', batch.fired === 2 && batch.inKiln === 0, JSON.stringify(batch));
  await action('glaze');
  await page.waitForFunction(() => window.__MINIPOTTERING__.state.batch.glazed === 2, null, { timeout: 12000 });
  check('партия: глазурь нанесена', true);
  await page.evaluate(() => window.__MINIPOTTERING__.setPose([-3.2, 1.9, 2.2], [-4.3, 0.6, -2.05], 30));
  await snap(page, '15-batch-glazed-1440x900');

  await page.evaluate(() => window.__MINIPOTTERING__.select('tea')); await openPanel(page, 'inspector');
  await page.locator('#inspector-action').click(); await advance(page, 8.5);
  check('самовар закипел', (await get('tea')) === 'hot', String(await get('tea')));
  await page.locator('#inspector-action').click(); await advance(page, 4);
  check('чай налит', (await get('tea')) === 'poured', String(await get('tea')));
  await page.locator('#inspector-action').click(); await advance(page, 3);
  check('чай выпит', (await get('cupsDrunk')) === 1, String(await get('cupsDrunk')));
  await closeInspector(page);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'п', code: 'KeyG', bubbles: true })));
  check('клавиша G работает в русской раскладке', (await get('gasOn')) === false);
  await page.evaluate(() => window.__MINIPOTTERING__.setView('tea')); await advance(page, 3);
  await snap(page, '16-tea-candle-1440x900');
  await page.reload(); await waitReady(page);
  batch = await get('batch');
  check('партия сохраняется после перезагрузки', batch.glazed === 2, JSON.stringify(batch));
  await ctx.close();
}

// PWA: манифест, иконки, service worker и запуск без сети
async function pwaJob() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  const server = createServer(async (req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/miniPottering\//, '') || 'index.html';
    try {
      const file = path.resolve(ROOT, rel);
      if (!file.startsWith(ROOT + path.sep)) throw new Error('вне проекта');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/miniPottering/';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  try {
    const page = await ctx.newPage(); wire(page, 'pwa'); page.setDefaultTimeout(30000);
    await page.goto(base); await waitReady(page);
    const pwa = await page.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      const manifest = await (await fetch(link.href)).json();
      const icons = await Promise.all(manifest.icons.map((i) => new Promise((ok) => { const m = new Image(); m.onload = () => ok(m.naturalWidth + 'x' + m.naturalHeight === i.sizes); m.onerror = () => ok(false); m.src = new URL(i.src, link.href).href; })));
      const reg = await navigator.serviceWorker.ready;
      return { display: manifest.display, icons, scope: reg.scope, apple: !!document.querySelector('link[rel="apple-touch-icon"]') };
    });
    check('PWA: манифест и иконки', pwa.display === 'standalone' && pwa.apple && pwa.icons.every(Boolean), JSON.stringify(pwa));
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await new Promise((r) => { server.close(r); server.closeAllConnections(); });
    await ctx.setOffline(true);
    await page.reload(); await waitReady(page);
    check('PWA: запуск без сети', true);
    const fonts = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'error').length; });
    check('PWA: шрифты есть без сети', fonts === 0, 'ошибок: ' + fonts);
  } finally { server.close(); await ctx.close(); }
}

let fatal = null;
try {
  const jobs = [];
  if (!standaloneOnly) jobs.push(async () => {
    console.log('=== index.html через file://, 1440x900 ===');
    report.url = urlFor('index.html');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    wire(page, 'desktop');
    page.setDefaultTimeout(30000);
    await page.goto(report.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitReady(page);

    const info = await page.evaluate(() => {
      const M = window.__MINIPOTTERING__;
      let meshes = 0, lights = 0, casters = 0;
      M.scene.traverse((o) => { if (o.isMesh) { meshes += 1; if (o.castShadow) casters += 1; } if (o.isLight) lights += 1; });
      return {
        meshes, lights, casters, calls: M.renderer.info.render.calls, triangles: M.renderer.info.render.triangles,
        textures: M.renderer.info.memory.textures, geometries: M.renderer.info.memory.geometries,
        specs: M.listSpecs(), hotspotCount: M.hotspotCount,
        docW: document.documentElement.scrollWidth, innerW: innerWidth,
        hotspots: Array.from(document.querySelectorAll('#hotspot-layer .hotspot')).map((b) => ({ id: b.dataset.id, hidden: b.hidden, x: Math.round(b.getBoundingClientRect().x), y: Math.round(b.getBoundingClientRect().y), w: Math.round(b.getBoundingClientRect().width) })),
        topbar: Array.from(document.querySelectorAll('#topbar .topbar__actions > *')).map((b) => { const r = b.getBoundingClientRect(); return [b.id, Math.round(r.x), Math.round(r.right)]; }),
      };
    });
    report.data.scene = info;
    console.log('  сцена: ' + JSON.stringify({ meshes: info.meshes, lights: info.lights, casters: info.casters, calls: info.calls, triangles: info.triangles, hotspots: info.hotspotCount }));
    await snap(page, '01-overview-1440x900', 500);

    check('сцена загрузилась по file://', true);
    const specIds = info.specs.map((s) => s.id);
    check('10 интерактивов зарегистрированы', info.specs.length === 10, specIds.join(', '));
    for (const id of ['wheel', 'kiln', 'glaze', 'clay', 'rack', 'shelf', 'lamps', 'cat', 'bench', 'tea']) check('интерактив ' + id, specIds.includes(id));
    check('9 меток в DOM (bench без метки)', info.hotspotCount === 9, String(info.hotspotCount));
    check('видимых меток в overview: 9', info.hotspots.filter((h) => !h.hidden).length === 9, JSON.stringify(info.hotspots.map((h) => h.id + ':' + !h.hidden)));
    check('нет горизонтального скролла', info.docW <= info.innerW, info.docW + ' / ' + info.innerW);
    const btns = info.topbar.slice().sort((a, b) => a[1] - b[1]);
    let overlap = false; for (let i = 1; i < btns.length; i += 1) if (btns[i][1] < btns[i - 1][2] - 1) overlap = true;
    check('кнопки топбара не перекрываются', !overlap, JSON.stringify(btns));
    check('бюджет вызовов отрисовки: < 900', info.calls < 900, String(info.calls));
    check('бюджет геометрии: < 600k треуг.', info.triangles < 600000, String(info.triangles));

    // Газ
    await page.locator('#btn-gas').click();
    await advance(page, 1.2); await renderNow(page); await sleep(450);
    let s = await S(page);
    check('газ выключается кнопкой', s.gasOn === false && (await page.locator('#btn-gas').getAttribute('aria-pressed')) === 'false');
    await page.screenshot({ path: path.join(SHOTS, '02-gas-off-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  02-gas-off-1440x900.jpg');
    await page.locator('#btn-gas').click();
    await advance(page, 1.2); await renderNow(page); await sleep(350);
    check('газ включается обратно', (await S(page)).gasOn === true);

    // Круг
    await page.locator('button.hotspot[data-id="wheel"]').click();
    await openPanel(page, 'inspector');
    await advance(page, 1.35); await renderNow(page);
    s = await S(page);
    check('клик по метке wheel открывает карточку', s.title === 'Гончарный круг' && s.actionLabel === 'Запустить круг');
    await page.locator('#inspector-action').click();
    await advance(page, 4.1); await renderNow(page); await sleep(300);
    s = await S(page);
    check('круг запущен, прогресс ~50%', s.wheelRunning && s.wheelProgress > 0.42 && s.wheelProgress < 0.62, String(s.wheelProgress));
    await page.screenshot({ path: path.join(SHOTS, '03-wheel-forming-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  03-wheel-forming-1440x900.jpg');
    await advance(page, 4.3); await renderNow(page); await sleep(300);
    s = await S(page);
    check('кувшин сформован (8 с)', s.wheelComplete === true && s.wheelProgress >= 0.999, s.status);
    check('действие «Снять горшок»', s.actionLabel === 'Снять горшок', s.actionLabel);
    await page.screenshot({ path: path.join(SHOTS, '04-wheel-complete-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  04-wheel-complete-1440x900.jpg');
    await page.locator('#inspector-action').click();
    await advance(page, 0.9); await renderNow(page); await sleep(250);
    s = await S(page);
    check('горшок снят, прогресс сброшен', s.wheelComplete === false && s.wheelProgress < 0.05 && s.potsMade === 1, 'potsMade=' + s.potsMade);
    await closeInspector(page);
    check('инспектор закрывается', !(await page.locator('#inspector').isVisible()));

    // Горн (возвращаемся в обзор, чтобы метка была в кадре)
    await page.locator('.dock-btn[data-view="overview"]').click();
    await advance(page, 1.35); await renderNow(page);
    await page.locator('button.hotspot[data-id="kiln"]').click();
    await openPanel(page, 'inspector');
    await advance(page, 1.35); await renderNow(page);
    check('карточка горна открыта', (await S(page)).title === 'Печь для обжига');
    await page.locator('#inspector-action').click();
    await advance(page, 6.0); await renderNow(page); await sleep(280);
    s = await S(page);
    check('обжиг идёт: температура растёт', s.kilnOn && s.kilnTemp > 450 && s.kilnProgress > 0.2, Math.round(s.kilnTemp) + ' °C');
    await page.screenshot({ path: path.join(SHOTS, '05-kiln-firing-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  05-kiln-firing-1440x900.jpg');
    await advance(page, 9.0); await renderNow(page); await sleep(300);
    s = await S(page);
    check('обжиг дошёл до ~980 °C', s.kilnOn && s.kilnTemp >= 940 && s.kilnProgress >= 0.999, Math.round(s.kilnTemp) + ' °C');
    check('действие «Погасить горн»', s.actionLabel === 'Погасить горн', s.actionLabel);
    await page.screenshot({ path: path.join(SHOTS, '06-kiln-980-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  06-kiln-980-1440x900.jpg');
    await page.locator('#inspector-action').click();
    await advance(page, 1.4); await renderNow(page); await sleep(200);
    s = await S(page);
    check('горн погашен и остывает (действие disabled)', s.kilnOn === false && s.actionDisabled === true && s.actionLabel.includes('остывает'), s.actionLabel);
    await closeInspector(page);

    // Глазурь
    await page.locator('.dock-btn[data-view="glaze"]').click();
    await advance(page, 1.35); await renderNow(page);
    await page.evaluate(() => window.__MINIPOTTERING__.select('glaze'));
    await openPanel(page, 'inspector');
    await advance(page, 1.35); await renderNow(page);
    check('карточка глазури открыта', (await S(page)).title === 'Ёмкость с глазурью');
    await page.locator('#inspector-action').click();
    await page.waitForFunction(() => window.__MINIPOTTERING__.state.glazeStirred === true, null, { timeout: 9000 });
    await sleep(350); await renderNow(page); await sleep(250);
    check('глазурь размешана', (await S(page)).glazeStirred === true);
    await page.screenshot({ path: path.join(SHOTS, '07-glaze-stirred-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  07-glaze-stirred-1440x900.jpg');
    await closeInspector(page);

    await ctx.close();
  }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage(); wire(page, 'desktop-2'); page.setDefaultTimeout(30000);
    await page.goto(urlFor('index.html'), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await waitReady(page);
    let s;

    // Стеллаж готовой продукции
    await page.locator('.dock-btn[data-view="shelves"]').click();
    await advance(page, 1.35); await renderNow(page);
    await page.evaluate(() => window.__MINIPOTTERING__.select('shelf'));
    await openPanel(page, 'inspector');
    await advance(page, 1.35); await renderNow(page);
    s = await S(page);
    check('карточка лавки открыта', s.title === 'Стеллаж готовой продукции' && s.shelfCount === 44, 'shelfCount=' + s.shelfCount);
    await page.locator('#inspector-action').click();
    await advance(page, 1.3); await renderNow(page); await sleep(300);
    s = await S(page);
    check('товар дня показан', s.shelfFeatured === true && s.actionLabel.includes('Вернуть'), s.actionLabel);
    await page.screenshot({ path: path.join(SHOTS, '08-shelf-featured-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  08-shelf-featured-1440x900.jpg');
    await page.locator('#inspector-action').click();
    await advance(page, 1.2); await renderNow(page); await sleep(200);
    check('кувшин возвращён на полку', (await S(page)).shelfFeatured === false);
    await closeInspector(page);

    // Кот
    await page.locator('.dock-btn[data-view="kiln"]').click();
    await advance(page, 1.35); await renderNow(page);
    await page.evaluate(() => window.__MINIPOTTERING__.select('cat'));
    await openPanel(page, 'inspector');
    await advance(page, 1.35); await renderNow(page);
    check('карточка кота открыта', (await S(page)).title === 'Кот Уголёк');
    await page.locator('#inspector-action').click();
    await advance(page, 0.8); await renderNow(page); await sleep(400);
    check('кот поглажен', (await S(page)).catPetted === true);
    await page.screenshot({ path: path.join(SHOTS, '09-cat-petted-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  09-cat-petted-1440x900.jpg');
    await closeInspector(page);

    // Глина
    await page.locator('.dock-btn[data-view="overview"]').click();
    await advance(page, 1.35); await renderNow(page);
    await page.evaluate(() => window.__MINIPOTTERING__.select('clay'));
    await openPanel(page, 'inspector');
    await advance(page, 1.3); await renderNow(page);
    check('карточка глины открыта', (await S(page)).title === 'Блоки глины');
    for (let i = 1; i <= 3; i += 1) {
      await page.waitForFunction(() => !document.getElementById('inspector-action').disabled, null, { timeout: 5000 });
      await page.locator('#inspector-action').click();
      await page.waitForFunction((n) => window.__MINIPOTTERING__.state.clayTaken === n, i, { timeout: 6000 });
    }
    s = await S(page);
    check('взяты 3 блока глины; можно привезти новую', s.clayTaken === 3 && s.actionLabel.includes('Привезти'), s.actionLabel);
    await page.waitForFunction(() => !document.getElementById('inspector-action').disabled, null, { timeout: 5000 });
    await page.locator('#inspector-action').click();
    await page.waitForFunction(() => window.__MINIPOTTERING__.state.clayTaken === 0, null, { timeout: 8000 });
    check('новая глина привезена', true);
    await closeInspector(page);

    // Сушка
    await page.evaluate(() => window.__MINIPOTTERING__.select('rack'));
    await openPanel(page, 'inspector');
    await advance(page, 1.2); await renderNow(page);
    s = await S(page);
    check('карточка сушки открыта', s.title === 'Стеллаж для сушки' && s.rackCount === 36, 'rackCount=' + s.rackCount);
    await page.locator('#inspector-action').click();
    await advance(page, 1.3); await renderNow(page); await sleep(250);
    s = await S(page);
    check('сушка проверена; влажность 6%', s.rackChecked === true && s.actionDisabled === true && s.status.includes('6%'), s.status);
    await closeInspector(page);

    // Верстак
    await page.evaluate(() => window.__MINIPOTTERING__.select('bench'));
    await openPanel(page, 'inspector');
    await advance(page, 1.3); await renderNow(page);
    check('верстак открыт без метки', (await S(page)).title === 'Верстак мастера');
    await page.locator('#inspector-action').click();
    await page.waitForFunction(() => document.getElementById('inspector-status-text').textContent.includes('Всё под рукой'), null, { timeout: 6000 });
    check('осмотр инструментов завершён', (await S(page)).actionDisabled === false);
    await closeInspector(page);

    // Журнал и памятка
    await page.locator('#btn-journal').click();
    await openPanel(page, 'journal-panel');
    const entries = await page.locator('#journal-list .journal-entry').count();
    check('журнал открыт; есть записи', entries >= 4, 'entries=' + entries);
    await page.screenshot({ path: path.join(SHOTS, '10-journal-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  10-journal-1440x900.jpg');
    await page.keyboard.press('Escape'); await sleep(430);
    check('Escape закрывает журнал', await page.locator('#journal-panel').isHidden());
    await page.locator('#btn-help').click();
    await openPanel(page, 'help-modal');
    check('памятка открыта', await page.locator('#help-modal').isVisible());
    await page.screenshot({ path: path.join(SHOTS, '11-help-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  11-help-1440x900.jpg');
    await page.keyboard.press('Escape'); await sleep(430);
    check('Escape закрывает памятку', await page.locator('#help-modal').isHidden());

    // Метки, звук
    await page.locator('#btn-markers').click(); await sleep(260);
    check('метки скрываются', (await S(page)).markersOn === false && (await page.locator('#hotspot-layer').getAttribute('hidden')) !== null);
    await page.locator('#btn-markers').click(); await sleep(260);
    check('метки возвращаются', (await S(page)).markersOn === true);
    await page.locator('#btn-sound').click(); await sleep(1200);
    s = await S(page);
    check('звук включается без ошибок', s.soundOn === true);
    await page.locator('#btn-sound').click(); await sleep(500);
    check('звук выключается', (await S(page)).soundOn === false);

    // Вращение камеры
    await page.locator('.dock-btn[data-view="overview"]').click();
    await advance(page, 1.35); await renderNow(page);
    const camBefore = await page.evaluate(() => window.__MINIPOTTERING__.camera.position.toArray());
    await page.mouse.move(850, 430); await page.mouse.down(); await page.mouse.move(1010, 452, { steps: 8 }); await page.mouse.up();
    await advance(page, 1.0);
    const camAfter = await page.evaluate(() => ({ pos: window.__MINIPOTTERING__.camera.position.toArray(), view: window.__MINIPOTTERING__.state.view }));
    const moved = Math.hypot(camAfter.pos[0] - camBefore[0], camAfter.pos[1] - camBefore[1], camAfter.pos[2] - camBefore[2]);
    check('камера вращается перетаскиванием', moved > 0.35, 'moved=' + moved.toFixed(2));
    check('свободный вид = custom', camAfter.view === 'custom', String(camAfter.view));
    await page.locator('.dock-btn[data-view="overview"]').click();
    await advance(page, 1.35); await renderNow(page);

    // Клик по 3D-объекту без меток (raycast)
    await page.keyboard.press('m'); await sleep(250);
    const pick = await page.evaluate(() => {
      const M = window.__MINIPOTTERING__;
      for (let y = 250; y < 760; y += 26) for (let x = 420; x < 1040; x += 26) {
        const hit = M.pickAt(x, y);
        if (hit) return { x, y, id: hit.id };
      }
      return null;
    });
    if (pick) {
      await page.mouse.click(pick.x, pick.y);
      await sleep(300);
      await openPanel(page, 'inspector');
      s = await S(page);
      check('клик по 3D-предмету открывает карточку (raycast)', s.selectedId === pick.id, 'click ' + pick.id + ' @ ' + pick.x + ',' + pick.y + '; selected=' + s.selectedId);
      await closeInspector(page);
    } else {
      check('raycast: найден кликабельный объект', false, 'попаданий нет');
    }
    await page.keyboard.press('m'); await sleep(250);

    // Мобильный вид (без перезагрузки — ресайз вьюпорта)
    console.log('=== mobile 390x844 ===');
    await page.setViewportSize({ width: 390, height: 844 });
    await sleep(500); await advance(page, 0.3); await renderNow(page); await sleep(300);
    const mv = await page.evaluate(() => ({ w: innerWidth, docW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight, h: innerHeight }));
    check('mobile 390: нет горизонтального скролла', mv.docW <= mv.w + 1, JSON.stringify(mv));
    await page.screenshot({ path: path.join(SHOTS, '12-mobile-390x844.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  12-mobile-390x844.jpg');
    await page.evaluate(() => window.__MINIPOTTERING__.select('wheel'));
    await openPanel(page, 'inspector');
    await advance(page, 1.35); await renderNow(page); await sleep(300);
    const mIns = await page.evaluate(() => { const r = document.getElementById('inspector').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: innerWidth, h: innerHeight }; });
    check('mobile: инспектор — нижний лист в экране', mIns.left >= 0 && mIns.right <= mIns.w + 1 && mIns.bottom <= mIns.h + 1 && mIns.top < mIns.h * 0.65, JSON.stringify(mIns));
    await page.screenshot({ path: path.join(SHOTS, '13-mobile-inspector-390x844.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
    console.log('  shot  13-mobile-inspector-390x844.jpg');
    await page.keyboard.press('Escape'); await sleep(430);
    await page.locator('#btn-help').click();
    await openPanel(page, 'help-modal');
    check('mobile: памятка открыта', await page.locator('#help-modal').isVisible());
    await page.locator('#help-close').click(); await sleep(800);
    const helpState = await page.evaluate(() => { const h = document.getElementById('help-modal'); return { hidden: h.hidden, cls: h.className, vis: getComputedStyle(h).display, body: document.body.className }; });
    console.log('  mobile help state after close: ' + JSON.stringify(helpState));
    check('mobile: памятка закрывается', helpState.hidden === true, JSON.stringify(helpState));
    await ctx.close();
  }, craftJob, pwaJob);

  // Standalone
  if (standaloneOnly || !argv.includes('--no-standalone') && !argv.includes('--file')) jobs.push(async () => {
    console.log('=== standalone, file://, один файл ===');
    const sp = path.join(ROOT, 'miniPottering-standalone.html');
    check('miniPottering-standalone.html существует', existsSync(sp));
    if (existsSync(sp)) {
      const sc = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
      const p = await sc.newPage(); wire(p, 'standalone'); p.setDefaultTimeout(30000);
      report.url = report.url || pathToFileURL(sp).href;
      await p.goto(pathToFileURL(sp).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await waitReady(p);
      const st = await p.evaluate(() => ({ ready: window.__MINIPOTTERING__.ready(), specs: window.__MINIPOTTERING__.listSpecs().length, docW: document.documentElement.scrollWidth, w: innerWidth }));
      check('standalone запускается: 10 интерактивов', st.ready === true && st.specs === 10, JSON.stringify(st));
      check('standalone: нет горизонтального скролла', st.docW <= st.w + 1);
      await p.screenshot({ path: path.join(SHOTS, '14-standalone-1440x900.jpg'), type: 'jpeg', quality: 84, timeout: 90000 });
      console.log('  shot  14-standalone-1440x900.jpg');
      await p.locator('button.hotspot[data-id="wheel"]').click();
      await openPanel(p, 'inspector');
      await p.locator('#inspector-action').click();
      await sleep(120);
      await advance(p, 4.2); await renderNow(p); await sleep(250);
      const ws = await S(p);
      check('standalone: интерактив работает (круг лепит)', ws.wheelRunning === true && ws.wheelProgress > 0.4, String(ws.wheelProgress));
      await sc.close();
    }
  });
  const results = await Promise.allSettled(jobs.map((job) => job()));
  const broken = results.filter((r) => r.status === 'rejected').map((r) => r.reason);
  for (const err of broken.slice(1)) { console.error('FATAL:', err.stack || err); report.failures.push('FATAL: ' + err.message); }
  if (broken.length) throw broken[0];
} catch (err) {
  fatal = err;
  console.error('FATAL:', err && (err.stack || err.message || err));
  report.failures.push('FATAL: ' + (err && err.message ? err.message : err));
} finally {
  await browser.close().catch(() => {});
  report.finishedAt = new Date().toISOString();
  report.summary = { total: report.checks.length, passed: report.checks.filter((c) => c.ok).length, failed: report.checks.filter((c) => !c.ok).length, consoleErrors: report.consoleErrors.length, pageErrors: report.pageErrors.length, requestFailures: report.requestFailures.length, externalRequests: report.externalRequests.length };
  await writeFile(path.join(SHOTS, prefix + '-report.json'), JSON.stringify(report, null, 2).replaceAll(pathToFileURL(ROOT).href, '.'), 'utf8');
  console.log('ИТОГ: ' + report.summary.passed + '/' + report.summary.total + ' проверок; consoleErrors=' + report.summary.consoleErrors + ', pageErrors=' + report.summary.pageErrors + ', requestFailures=' + report.summary.requestFailures + ', externalRequests=' + report.summary.externalRequests);
  if (report.consoleErrors.length) console.log('CONSOLE ERRORS: ' + report.consoleErrors.join(' | '));
  if (report.pageErrors.length) console.log('PAGE ERRORS: ' + report.pageErrors.join(' | '));
  if (report.failures.length) console.log('FAILURES: ' + report.failures.join(' | '));
  const bad = report.failures.length || report.consoleErrors.length || report.pageErrors.length || report.requestFailures.length || report.externalRequests.length || fatal;
  process.exit(bad ? 1 : 0);
}
