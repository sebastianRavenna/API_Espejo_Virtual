// Saves the render check (dev/render-check.html) as a PNG, for before/after
// comparisons of the engine (ADR-038). Needs the dev server over HTTP:
//   NO_HTTPS=1 npx vite --port 3001        (or the "widget-http" launch config)
//   node scripts/render-check.mjs <out.png> [query] [height]
// e.g. node scripts/render-check.mjs after.png "scale=6&frames=hy-sun" 1320
// Launches Edge or Chrome headless (CHROME_PATH overrides), opens the page,
// waits until its title is "done" and takes a screenshot through the DevTools
// protocol. No dependencies: Node 22 has fetch and WebSocket.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [out, query = '', height = '1950'] = process.argv.slice(2);
if (!out) {
    console.error('usage: node scripts/render-check.mjs <out.png> [query] [height]');
    process.exit(1);
}
const base = process.env.RENDER_CHECK_URL ?? 'http://localhost:3001';
const browser = process.env.CHROME_PATH ?? [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome'
].find((p) => fs.existsSync(p));
if (!browser) {
    console.error('No Edge or Chrome found; set CHROME_PATH');
    process.exit(1);
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'render-check-'));
const port = 9300 + Math.floor(Math.random() * 500);
// SwiftShader: software WebGL, the same pixels on any machine
const proc = spawn(browser, [
    '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
    let targets;
    for (let i = 0; i < 50 && !targets; i++) {
        try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
    }
    const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));
    let id = 0;
    const pending = new Map();
    ws.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
        if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
            console.log(`[console.${msg.params.type}]`, msg.params.args.map((a) => a.value ?? a.description).join(' '));
        }
    });
    const send = (method, params = {}) => new Promise((r) => {
        const n = ++id;
        pending.set(n, r);
        ws.send(JSON.stringify({ id: n, method, params }));
    });
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: Number(height), deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `${base}/dev/render-check.html?${query}` });
    let title = '';
    for (let i = 0; i < 600 && title !== 'done' && title !== 'error'; i++) {   // up to 2.5 minutes
        await sleep(250);
        title = (await send('Runtime.evaluate', { expression: 'document.title' })).result?.result?.value;
    }
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
    console.log(`${out}: ${title}`);
    ws.close();
    if (title !== 'done') process.exitCode = 1;
} finally {
    proc.kill();
}
