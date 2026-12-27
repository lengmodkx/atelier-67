import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge', headless: true });
async function audit(url, setup, label) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(2600);
  if (setup) await setup(p);
  const res = await p.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const out = new Map();
    let n;
    while (n = walker.nextNode()) {
      const t = n.textContent.trim(); if (!t) continue;
      const el = n.parentElement; if (!el) continue;
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.05) continue;
      const fs = parseFloat(cs.fontSize);
      if (fs < 10) {
        const k = `${fs.toFixed(1)}px ${cs.color}`;
        if (!out.has(k)) out.set(k, []);
        const arr = out.get(k); if (arr.length < 3) arr.push(t.slice(0, 26));
      }
    }
    return [...out.entries()].sort((a,b)=>parseFloat(a[0])-parseFloat(b[0])).map(([k,v])=>({size:k, examples:v}));
  });
  console.log('===', label, 'count groups:', res.length);
  res.slice(0, 18).forEach(r => console.log(r.size, '|', r.examples.join(' / ')));
  await c.close();
}
await audit('http://127.0.0.1:5173/', null, 'Home');
await audit('http://127.0.0.1:5173/', async p => { await p.locator('.tabbar .tab-item', { hasText: '色彩' }).click(); await p.waitForTimeout(2000); }, 'Color');
await audit('http://127.0.0.1:5173/', async p => { await p.locator('.tabbar .tab-item', { hasText: '相机' }).click(); await p.waitForTimeout(1600); }, 'Camera');
await audit('http://127.0.0.1:5173/', async p => { await p.locator('.tabbar .tab-item', { hasText: '色彩' }).click(); await p.waitForTimeout(1600); await p.locator('.recipe-feature-btn').first().click(); await p.waitForTimeout(2600); }, 'Editor');
// desktop
{
  const c = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const p = await c.newPage(); await p.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' }); await p.waitForTimeout(2800);
  const res = await p.evaluate(() => {
    const walker = document.createTreeWalker(document.querySelector('.showcase'), NodeFilter.SHOW_TEXT);
    const out = new Map(); let n;
    while (n = walker.nextNode()) { const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const fs = parseFloat(cs.fontSize); if (fs < 11) { const k = `${fs.toFixed(1)}px ${cs.color}`; if (!out.has(k)) out.set(k, []); const arr=out.get(k); if (arr.length<3) arr.push(t.slice(0,24)); } }
    return [...out.entries()].map(([k,v])=>({size:k, examples:v}));
  });
  console.log('=== Showcase <11px groups:', res.length); res.forEach(r => console.log(r.size, '|', r.examples.join(' / ')));
  await c.close();
}
await b.close();
