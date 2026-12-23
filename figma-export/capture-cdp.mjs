// Mobile captures via Chrome DevTools Protocol with true device emulation.
// Usage: node figma-export/capture-cdp.mjs   (dev server on :5173 must be running)
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'C:/webtify/figma-export';
const BASE = 'http://localhost:5173';
const PORT = 9333;
const SHOTS = [
  ['m01-login', '/login?theme=dark'],
  ['m02-home', '/?theme=dark'],
  ['m03-explore', '/explore?theme=dark'],
  ['m04-genre-filter', '/explore?genre=Lo-fi&theme=dark'],
  ['m05-artist', '/artist/1?theme=dark'],
  ['m06-playlist', '/playlist/1?theme=dark'],
  ['m07-liked-songs', '/favorites?theme=dark'],
  ['m08-live-sync', '/live?theme=dark'],
  ['m09-settings', '/settings?theme=dark'],
  ['m10-player', '/?player=open&theme=dark'],
  ['m11-lyrics', '/?player=lyrics&theme=dark'],
  ['m12-queue', '/?player=queue&theme=dark'],
  ['m13-home-light', '/?theme=light'],
  ['m14-search-results', '/explore?q=Sora&theme=dark'],
];

const profile = join(tmpdir(), 'kasatune-cdp-profile');
mkdirSync(profile, { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let targets;
for (let i = 0; i < 40; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (targets.length) break; } catch {}
  await sleep(250);
}
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });

const ONLY = process.argv[2];
for (const [name, path] of SHOTS.filter(([n]) => !ONLY || n === ONLY)) {
  const sep = path.includes('?') ? '&' : '?';
  await send('Page.navigate', { url: `${BASE}${path}${sep}demo=true` });
  await sleep(4500);
  const res = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 390, height: 844, scale: 1 } });
  const buf = Buffer.from(res.result.data, 'base64');
  writeFileSync(`${OUT}/${name}.png`, buf);
  console.log(name, buf.length);
}
ws.close();
chrome.kill();
console.log('done');
