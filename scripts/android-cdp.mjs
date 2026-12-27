/* Shared CDP + adb helpers for testing the Android WebView build.
   Usage: import { connectAndroid } from './android-cdp.mjs';
   Requires: emulator running, WebView debugging enabled (debug APK), adb forwarded to tcp:9222.
*/
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

export const ADB = 'D:\\develop\\android-sdk\\platform-tools\\adb.exe';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function adb(args, opts = {}) {
  try {
    return execFileSync(ADB, args, { encoding: 'utf8', timeout: opts.timeout ?? 30000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (e) {
    return String(e.stderr || e.stdout || e.message || '').trim();
  }
}

export async function connectAndroid({ port = 9222, screenshotsDir = 'docs/screenshots/android' } = {}) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const target = list.find((t) => t.type === 'page');
  if (!target) throw new Error('No WebView page target at CDP port');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let seq = 0;
  const pending = new Map();
  const consoleErrors = [];
  const exceptions = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      return;
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      consoleErrors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    }
    if (m.method === 'Runtime.exceptionThrown') {
      exceptions.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400));
    }
  });
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  await send('Runtime.enable');
  await send('Page.enable');

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description ?? ''));
    return r.result.value;
  };

  const api = {
    send,
    evaluate,
    consoleErrors,
    exceptions,
    sleep,
    adb,
    async shot(name) {
      const res = await send('Page.captureScreenshot', { format: 'png' });
      const file = `${screenshotsDir}/${name}.png`;
      writeFileSync(file, Buffer.from(res.data, 'base64'));
      return file;
    },
    /** Click the first element matching a CSS selector (falls back to text match inside it). */
    async click(selector) {
      const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
      return ok;
    },
    async clickByText(selector, text) {
      const ok = await evaluate(
        `(() => { const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find(e => e.textContent.includes(${JSON.stringify(text)})); if (!el) return false; el.click(); return true; })()`,
      );
      return ok;
    },
    async text(selector) {
      return evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent?.trim() ?? null`);
    },
    async waitFor(expression, { timeout = 20000, interval = 300, label = expression } = {}) {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        try {
          if (await evaluate(`Boolean(${expression})`)) return true;
        } catch {
          /* page may be navigating / restarting */
        }
        await sleep(interval);
      }
      throw new Error(`waitFor timeout: ${label}`);
    },
    async close() {
      try {
        ws.close();
      } catch {
        /* noop */
      }
    },
  };
  return api;
}
