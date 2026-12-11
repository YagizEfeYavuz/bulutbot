// @vitest-environment node
import { describe, it, expect, afterAll } from 'vitest';
import { createRequire } from 'node:module';
import path from 'node:path';
import { loadMainProcess } from '../harness/loadMainProcess';

const nodeRequire = createRequire(import.meta.url);

/** Gerçek preload.cjs'i sahte electron ile çalıştırır; çağrılan IPC kanallarını kaydeder. */
function loadPreload() {
  const exposed: Record<string, any> = {};
  const invoked: { channel: string; args: any[] }[] = [];
  const listeners = new Map<string, Function>();
  const fakeElectron = {
    contextBridge: { exposeInMainWorld: (name: string, api: any) => (exposed[name] = api) },
    ipcRenderer: {
      invoke: (channel: string, ...args: any[]) => {
        invoked.push({ channel, args });
        return Promise.resolve({ success: true });
      },
      sendSync: (channel: string) => (channel === 'get-app-version' ? '9.9.9' : undefined),
      on: (channel: string, fn: Function) => listeners.set(channel, fn),
      removeListener: (channel: string) => listeners.delete(channel)
    }
  };
  const Module = nodeRequire('node:module');
  const original = Module._load;
  const preloadPath = path.resolve(process.cwd(), 'electron/preload.cjs');
  Module._load = function (request: string, ...rest: any[]) {
    return request === 'electron' ? fakeElectron : original.call(this, request, ...rest);
  };
  try {
    delete nodeRequire.cache[preloadPath];
    nodeRequire(preloadPath);
  } finally {
    Module._load = original;
  }
  return { exposed, invoked, listeners };
}

describe('Feature 4 (Tier 1): real preload.cjs bridge', () => {
  const main = loadMainProcess();
  afterAll(() => main.dispose());

  it('TC-F04-01: exposes a single bulutbotAPI object (no legacy farebotAPI alias)', () => {
    const { exposed } = loadPreload();
    expect(Object.keys(exposed)).toEqual(['bulutbotAPI']);
  });

  it('TC-F04-01b: the exposed version comes from the main process, not a hard-coded string', () => {
    const { exposed } = loadPreload();
    expect(exposed.bulutbotAPI.version).toBe('9.9.9');
    expect(main.syncHandlers.get('get-app-version')).toBeTypeOf('function');
    const event: any = {};
    main.syncHandlers.get('get-app-version')!(event);
    expect(event.returnValue).toBe('1.0.0'); // sahte app.getVersion()
  });

  it('TC-F04-02: every bridge method forwards to its own IPC channel with its arguments', async () => {
    const { exposed, invoked } = loadPreload();
    const api = exposed.bulutbotAPI;
    await api.getLocale();
    await api.windowMinimize();
    await api.windowMaximize();
    await api.windowClose();
    await api.execCommand('ls', '/tmp');
    await api.mcpCall({ transport: 'http' }, 'tools/list', {});

    expect(invoked.map((i) => i.channel)).toEqual([
      'get-locale', 'window-minimize', 'window-maximize', 'window-close', 'exec-command', 'mcp-call'
    ]);
    expect(invoked[4].args).toEqual(['ls', '/tmp']);
    expect(invoked[5].args[1]).toBe('tools/list');
  });

  it('TC-F04-03: every channel the preload can call has a handler registered in main.cjs', async () => {
    const { exposed, invoked } = loadPreload();
    const api = exposed.bulutbotAPI;
    for (const [name, fn] of Object.entries<any>(api)) {
      if (typeof fn !== 'function' || name === 'onUpdateStatus') continue;
      await fn({}, {}, {});
    }
    const channels = [...new Set(invoked.map((i) => i.channel))];
    expect(channels.length).toBeGreaterThan(10);
    const missing = channels.filter((c) => !main.handlers.has(c));
    expect(missing).toEqual([]);
  });

  it('TC-F04-04: dangerous file-system channels are not exposed to the renderer', () => {
    const { exposed } = loadPreload();
    expect(exposed.bulutbotAPI.readFile).toBeUndefined();
    expect(exposed.bulutbotAPI.writeFile).toBeUndefined();
  });

  it('TC-F04-05: onUpdateStatus subscribes and the returned function unsubscribes', () => {
    const { exposed, listeners } = loadPreload();
    const received: any[] = [];
    const off = exposed.bulutbotAPI.onUpdateStatus((d: any) => received.push(d));
    listeners.get('update-status')!({}, { status: 'available' });
    expect(received).toEqual([{ status: 'available' }]);
    off();
    expect(listeners.has('update-status')).toBe(false);
  });
});
