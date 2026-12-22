// miniPottering · tools/icons.mjs — PNG-иконки PWA из assets/icons/icon.svg.
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from './chrome.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'icons');
const svg = await readFile(path.join(DIR, 'icon.svg'), 'utf8');
const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
for (const [name, size] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent('<style>html,body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + svg);
  await page.screenshot({ path: path.join(DIR, name + '.png') });
  await page.close();
}
await browser.close();
console.log('Иконки готовы: ' + DIR);
