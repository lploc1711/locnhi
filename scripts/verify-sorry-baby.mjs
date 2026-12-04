import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Exercise the production bundle with the installed Chrome, without extra dependencies.
const root = path.resolve('dist/locnhi/browser');
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep)) file = path.join(root, 'index.html');
    let body;
    try {
      body = await readFile(file);
    } catch {
      file = path.join(root, 'index.html');
      body = await readFile(file);
    }
    res.setHeader(
      'Content-Type',
      {
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.woff2': 'font/woff2',
      }[path.extname(file)] || 'application/octet-stream',
    );
    res.end(body);
  } catch {
    res.writeHead(500).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const profile = await mkdtemp(path.join(tmpdir(), 'sorry-baby-qa-'));
const chrome = spawn(
  process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  [
    '--headless=new',
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] },
);
let socket;
try {
  const endpoint = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(new Error('Chrome startup timed out')), 15000);
    chrome.on('error', reject);
    chrome.stderr.on('data', (data) => {
      stderr += data;
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
  });
  socket = new WebSocket(endpoint);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
  let sequence = 0;
  const pending = new Map();
  const requests = [];
  const errors = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const task = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) task.reject(new Error(message.error.message));
      else task.resolve(message.result);
    }
    if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
    if (message.method === 'Runtime.exceptionThrown')
      errors.push(message.params.exceptionDetails.text);
  });
  const call = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
  const command = (method, params) => call(method, params, sessionId);
  await command('Runtime.enable');
  await command('Network.enable');
  const evaluate = async (expression) => {
    const result = await command('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const waitFor = async (expression) => {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (await evaluate(expression)) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(
      `Timed out: ${expression}; state=${JSON.stringify(await evaluate("({active:document.activeElement?.outerHTML,button:document.querySelector('#open-letter')?.outerHTML,letter:document.querySelector('#letter')?.outerHTML,errors:document.body.textContent.slice(-100)})"))}; runtime=${JSON.stringify(errors)}`,
    );
  };
  for (const [width, height, reduced] of [
    [1440, 1000, false],
    [390, 844, false],
    [320, 740, true],
  ]) {
    await command('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }],
    });
    await command('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/sorry-baby` });
    await waitFor("!!document.querySelector('#open-letter')");
    assert.equal(await evaluate("document.querySelector('#letter').hidden"), true);
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    await evaluate("document.querySelector('#open-letter').focus()");
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      text: '\r',
      windowsVirtualKeyCode: 13,
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    });
    await waitFor(
      "document.activeElement.id === 'letter' && !document.querySelector('#letter').hidden",
    );
    assert.equal(await evaluate("document.querySelector('#salutation').textContent"), 'Baby à,');
    assert.equal(
      await evaluate(
        "document.querySelector('#letter').textContent.includes('Em không cần phải trả lời hay tha thứ ngay.')",
      ),
      true,
    );
    await evaluate("document.querySelector('#hug').focus()");
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: ' ',
      code: 'Space',
      windowsVirtualKeyCode: 32,
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: ' ',
      code: 'Space',
      windowsVirtualKeyCode: 32,
    });
    await waitFor(
      "document.querySelector('#hug-message').textContent.includes('Khi em sẵn sàng, anh vẫn ở đây.')",
    );
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    assert.equal(
      await evaluate("document.querySelectorAll('.floating-heart').length > 0"),
      !reduced,
    );
    if (!reduced) await waitFor("document.querySelectorAll('.floating-heart').length === 0");
    assert.equal(await evaluate('localStorage.length + sessionStorage.length'), 0);
    console.log(
      `PASS ${width}×${height}: keyboard open/hug, Vietnamese text, layout, ${reduced ? 'reduced motion' : 'hearts and cleanup'}, no stored responses`,
    );
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(
    requests.filter(
      (url) =>
        !url.startsWith(`http://127.0.0.1:${server.address().port}/`) && !url.startsWith('data:'),
    ),
    [],
  );
  console.log('PASS no external requests or runtime errors');
  await call('Browser.close');
} finally {
  socket?.close();
  chrome.kill();
  server.close();
}
