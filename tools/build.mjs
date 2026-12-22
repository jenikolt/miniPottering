// miniPottering · tools/build.mjs
// Собирает ES-модули в один классический IIFE-бандл (открывается по file://)
// и генерирует автономный miniPottering-standalone.html со встроенными CSS, шрифтами и JS.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFile(path.join(ROOT, p), 'utf8');
const kb = (n) => (n / 1024).toFixed(0) + ' KB';

await mkdir(path.join(ROOT, 'dist'), { recursive: true });

console.log('Сборка miniPottering…');
const result = await build({
  absWorkingDir: ROOT,
  entryPoints: ['js/main.js'],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  legalComments: 'none',
  sourcemap: false,
  outfile: 'dist/miniPottering.bundle.js',
  logLevel: 'warning',
  banner: { js: '/* miniPottering — Тихий круг, 1896. Собрано из ES-модулей; работает без сервера. */' },
});
if (result.errors && result.errors.length) { console.error(result.errors); process.exit(1); }
const bundle = await read('dist/miniPottering.bundle.js');

// ---- Standalone HTML --------------------------------------------------------
const sourceHtml = await read('index.html');
let index = sourceHtml.replace(/^[ \t]*<!-- PWA:[^\n]*\n[ \t]*<!-- pwa:start -->[\s\S]*?<!-- pwa:end -->\r?\n/m, '');
if (index.includes('pwa:')) throw new Error('Блок PWA не вырезан из автономной сборки');

// 1) Собираем CSS и инлайним шрифты.
let css = '';
for (const file of ['fonts.css', 'style.css']) {
  let text = await read('css/' + file);
  if (file === 'fonts.css') {
    const fontDir = path.join(ROOT, 'assets', 'fonts');
    const available = new Set(await readdir(fontDir));
    const cache = new Map();
    for (const name of available) {
      const data = await readFile(path.join(fontDir, name));
      cache.set(name, 'data:font/woff2;base64,' + data.toString('base64'));
    }
    text = text.replace(/url\(["']?\.\.\/assets\/fonts\/([^"')]+)["']?\)/g, (m, name) => {
      if (!cache.has(name)) throw new Error('Не найден шрифт: ' + name);
      return "url('" + cache.get(name) + "')";
    });
  }
  css += '\n/* ===== ' + file + ' ===== */\n' + text;
}
css = css.replace(/<\/style/gi, '<\\/style');

const links = index.match(/^[ \t]*<link rel="stylesheet"[^>]*\/?>\r?\n?/gm) || [];
if (!links.length) throw new Error('В index.html не найдены подключения CSS');
index = index.replace(/^[ \t]*<link rel="stylesheet"[^>]*\/?>\r?\n?/gm, '');
index = index.replace('</head>', () => '  <!-- Единый стиль: fonts.css + style.css; шрифты встроены как data URI -->\n  <style>\n' + css + '\n  </style>\n</head>');

// 2) Встраиваем бандл вместо <script src="./dist/...">.
const scriptRe = /^[ \t]*<script src="\.\/dist\/miniPottering\.bundle\.js"[^>]*><\/script>\r?\n?/m;
if (!scriptRe.test(index)) throw new Error('В index.html не найдена ссылка на dist/miniPottering.bundle.js');
const inlineBundle = bundle.replace(/<\/script/gi, '<\\/script');
index = index.replace(scriptRe, () => '<script>\n' + inlineBundle + '\n</script>\n');

// 3) Проверяем, что не осталось локальных ссылок на ресурсы.
const leftovers = index.match(/(?:src|href)="\.\/(?:css|js|dist|assets)\/[^"]*"/g);
if (leftovers) throw new Error('Standalone всё ещё ссылается на локальные файлы: ' + leftovers.join(', '));
if (/url\(["']?\.\.\/assets\//.test(index)) throw new Error('Standalone всё ещё содержит относительный url() шрифта');

const standalonePath = path.join(ROOT, 'miniPottering-standalone.html');
await writeFile(standalonePath, index, 'utf8');

// ---- Service worker: список файлов и версия кэша по их содержимому ------------
const fonts = (await readdir(path.join(ROOT, 'assets', 'fonts'))).filter((n) => n.endsWith('.woff2')).sort();
const assets = [
  'index.html', 'manifest.webmanifest', 'css/fonts.css', 'css/style.css', 'dist/miniPottering.bundle.js',
  'assets/icons/apple-touch-icon.png', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png',
  ...fonts.map((n) => 'assets/fonts/' + n),
];
const worker = await read('tools/sw.template.js');
const hash = createHash('sha256').update(worker);
for (const file of assets) hash.update(file).update(await readFile(path.join(ROOT, file)));
const version = hash.digest('hex').slice(0, 16);
await writeFile(path.join(ROOT, 'sw.js'), "// Собрано tools/build.mjs — не править вручную\nconst VERSION = '" + version + "';\nconst ASSETS = " + JSON.stringify(assets, null, 2) + ';\n' + worker, 'utf8');

const info = {
  cacheVersion: version,
  bundleBytes: Buffer.byteLength(bundle),
  standaloneBytes: Buffer.byteLength(index),
  indexBytes: Buffer.byteLength(await read('index.html')),
  cssBytes: Buffer.byteLength(css),
};
await writeFile(path.join(ROOT, 'dist', 'build-info.json'), JSON.stringify(info, null, 2) + '\n', 'utf8');
console.log('  dist/miniPottering.bundle.js   ' + kb(info.bundleBytes));
console.log('  miniPottering-standalone.html  ' + kb(info.standaloneBytes) + '  (один файл, без сети и сервера)');
console.log('  index.html + css/ + dist/      ' + kb(info.indexBytes) + ' + CSS ' + kb(info.cssBytes));
console.log('  sw.js                          кэш ' + version + ', файлов: ' + assets.length);
console.log('Готово. Открывайте index.html или miniPottering-standalone.html двойным щелчком.');
