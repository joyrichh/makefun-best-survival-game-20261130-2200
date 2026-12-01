import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const browserPath = process.env.CHROME_PATH || '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

export async function openBrowser() {
  const profile = mkdtempSync(join(root, '.browser-'));
  const environment = { ...process.env, TMPDIR: profile, XDG_CONFIG_HOME: profile };
  if (process.env.EMBERFALL_OFFLINE_IPC === '1') {
    const compatibility = join(profile, 'offline-ipc.so');
    await new Promise((resolveCompiler, reject) => {
      const compiler = spawn(process.env.CC || 'cc', ['-shared', '-fPIC', '-pthread', '-o', compatibility, join(root, 'tools/offline-ipc.c')], { stdio: ['ignore', 'ignore', 'pipe'] });
      let diagnostics = '';
      compiler.stderr.on('data', contents => { diagnostics += contents.toString(); });
      compiler.once('error', reject);
      compiler.once('exit', code => { if (code === 0) resolveCompiler(); else reject(new Error(`IPC helper compilation failed: ${diagnostics}`)); });
    });
    environment.LD_PRELOAD = compatibility;
  }
  const browser = spawn(browserPath, [
    '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-background-networking',
    '--no-zygote', '--single-process', '--in-process-gpu', '--disable-breakpad', '--disable-crash-reporter', '--run-all-compositor-stages-before-draw',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--enable-begin-frame-control', '--disable-features=MojoIpcz',
    '--disable-component-update', '--disable-sync', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--hide-scrollbars', '--mute-audio', '--remote-debugging-pipe', '--allow-file-access-from-files',
    `--user-data-dir=${profile}`, 'about:blank',
  ], { cwd: root, env: environment, stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const terminate = () => { if (browser.exitCode === null) browser.kill(); };
  process.once('exit', terminate);
  let browserDiagnostics = '';
  browser.stderr.on('data', contents => { browserDiagnostics += contents.toString(); });
  for (const stream of [browser.stdio[3], browser.stdio[4]]) stream.on('error', () => {});
  const pending = new Map();
  const listeners = new Map();
  let nextId = 0;
  let buffered = '';
  let session = null;
  browser.stdio[4].on('data', contents => {
    buffered += contents.toString();
    let end;
    while ((end = buffered.indexOf('\0')) !== -1) {
      const message = JSON.parse(buffered.slice(0, end));
      buffered = buffered.slice(end + 1);
      if (message.id && pending.has(message.id)) {
        const request = pending.get(message.id);
        pending.delete(message.id);
        clearTimeout(request.timeout);
        if (message.error) request.reject(new Error(JSON.stringify(message.error)));
        else request.resolve(message.result);
      } else if (message.method) {
        for (const listener of listeners.get(message.method) || []) listener(message.params);
      }
    }
  });
  browser.on('exit', code => {
    for (const request of pending.values()) {
      clearTimeout(request.timeout);
      request.reject(new Error(`Chromium exited (${code}): ${browserDiagnostics.slice(-1500)}`));
    }
    pending.clear();
  });
  function call(method, params = {}, useSession = true) {
    return new Promise((resolveCall, reject) => {
      const id = ++nextId;
      const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}\n${browserDiagnostics.slice(-1000)}`)); }, 15000);
      pending.set(id, { resolve: resolveCall, reject, timeout });
      browser.stdio[3].write(JSON.stringify({ id, method, params, ...(useSession && session ? { sessionId: session } : {}) }) + '\0');
    });
  }
  const on = (method, listener) => {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(listener);
  };
  const errors = [];
  const requests = [];
  on('Runtime.exceptionThrown', event => errors.push(event.exceptionDetails.exception?.description || event.exceptionDetails.text));
  on('Runtime.consoleAPICalled', event => { if (event.type === 'error') errors.push(event.args.map(argument => argument.value || argument.description).join(' ')); });
  on('Network.requestWillBeSent', event => requests.push(event.request.url));
  const { targetId } = await call('Target.createTarget', { url: 'about:blank', enableBeginFrameControl: true }, false);
  ({ sessionId: session } = await call('Target.attachToTarget', { targetId, flatten: true }, false));
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Network.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1200, height: 750, deviceScaleFactor: 1, mobile: false });
  await call('Page.bringToFront');

  async function evaluate(expression) {
    const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }

  async function navigate(suffix = '') {
    await call('Page.navigate', { url: pathToFileURL(join(root, 'game/index.html')).href + suffix });
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await evaluate('Boolean(window.emberfall)')) return;
      if (errors.length) throw new Error(errors.join('\n'));
      await new Promise(resolveWait => setTimeout(resolveWait, 30));
    }
    throw new Error('Game did not boot.');
  }

  return {
    call, evaluate, navigate, errors, requests,
    async key(code, key, down = true) {
      const virtual = code === 'Space' ? 32 : code === 'Enter' ? 13 : code === 'Escape' ? 27 : key.toUpperCase().charCodeAt(0);
      await call('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key, windowsVirtualKeyCode: virtual, nativeVirtualKeyCode: virtual });
    },
    async click(horizontal, vertical) {
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: horizontal, y: vertical });
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: horizontal, y: vertical, button: 'left', clickCount: 1 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: horizontal, y: vertical, button: 'left', clickCount: 1 });
    },
    async screenshot(filename) {
      await evaluate('document.fonts.ready.then(() => true)');
      await call('HeadlessExperimental.beginFrame', { interval: 16.6667, noDisplayUpdates: false });
      const result = await call('HeadlessExperimental.beginFrame', { interval: 16.6667, noDisplayUpdates: false, screenshot: { format: 'jpeg', quality: 91, optimizeForSpeed: false } });
      writeFileSync(join(root, filename), Buffer.from(result.screenshotData, 'base64'));
    },
    async close() {
      try { await call('Browser.close', {}, false); } catch {}
      if (browser.exitCode === null) browser.kill();
      process.removeListener('exit', terminate);
      await new Promise(resolveWait => setTimeout(resolveWait, 200));
      rmSync(profile, { recursive: true, force: true });
    },
  };
}
