// Поиск установленного Chromium/Chrome для служебных скриптов.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

export function findChrome() {
  const cache = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const bundled = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d) && (process.platform !== 'win32' || existsSync(path.join(cache, d, 'chrome-win64', 'chrome.dll')))).sort().reverse()
    .flatMap((d) => [path.join(cache, d, 'chrome-win64', 'chrome.exe'), path.join(cache, d, 'chrome-win', 'chrome.exe')]) : [];
  const found = [
    process.env.CHROME_PATH, ...bundled,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean).find((p) => existsSync(p));
  if (!found) { console.error('Chromium/Chrome не найден. Укажите CHROME_PATH.'); process.exit(2); }
  return found;
}
