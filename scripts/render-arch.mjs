import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 });
await p.goto('file:///D:/develop/project/camera_app/scripts/architecture.html', { waitUntil: 'networkidle' });
await p.waitForTimeout(700);
await p.screenshot({ path: 'docs/assets/architecture.png' });
await b.close();
console.log('done');
