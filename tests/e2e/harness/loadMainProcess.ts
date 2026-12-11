import { createRequire } from 'node:module';
import path from 'node:path';

const nodeRequire = createRequire(import.meta.url);

export type IpcHandler = (event: unknown, ...args: any[]) => any;

/**
 * Gerçek electron/main.cjs dosyasını, sahte bir `electron` modülüyle yükler ve kaydettiği
 * ipcMain.handle işleyicilerini döndürür. Böylece ana süreç mantığı (komut koruması, IPC)
 * kaynak dosyada metin aramak yerine gerçekten çalıştırılarak test edilir.
 */
export interface LoadMainOptions {
  /** electron-updater yerine kullanılacak sahte autoUpdater (verilmezse modül yok sayılır) */
  updater?: any;
  packaged?: boolean;
  /** true ise app.whenReady() hemen çözülür ve pencere oluşturulur */
  ready?: boolean;
}

export function loadMainProcess(options: LoadMainOptions = {}) {
  const handlers = new Map<string, IpcHandler>();
  const appEvents = new Map<string, Function>();
  const syncHandlers = new Map<string, IpcHandler>();
  const createdWindows: any[] = [];

  class FakeBrowserWindow {
    static getFocusedWindow() { return null; }
    static fromWebContents() { return null; }
    static getAllWindows() { return createdWindows; }
    constructor(public options: any) { createdWindows.push(this); }
    loadURL() {}
    on() {}
    isDestroyed() { return false; }
    sent: { channel: string; payload: any }[] = [];
    webContents = {
      on() {},
      setWindowOpenHandler() {},
      send: (channel: string, payload: any) => { this.sent.push({ channel, payload }); }
    };
  }

  const fakeElectron = {
    app: {
      getLocale: () => 'tr-TR',
      getVersion: () => '1.0.0',
      isPackaged: Boolean(options.packaged),
      whenReady: () => (options.ready ? Promise.resolve() : new Promise<void>(() => {})),
      on: (name: string, fn: Function) => appEvents.set(name, fn),
      quit() {}
    },
    BrowserWindow: FakeBrowserWindow,
    ipcMain: {
      handle: (channel: string, fn: IpcHandler) => handlers.set(channel, fn),
      on: (channel: string, fn: IpcHandler) => syncHandlers.set(channel, fn)
    },
    shell: { openExternal() {} },
    Menu: { setApplicationMenu() {} },
    dialog: { showOpenDialog: async () => ({ canceled: true, filePaths: [] }) }
  };

  const Module = nodeRequire('node:module');
  const originalLoad = Module._load;
  const mainPath = path.resolve(process.cwd(), 'electron/main.cjs');
  const before = {
    uncaught: process.listeners('uncaughtException'),
    unhandled: process.listeners('unhandledRejection')
  };

  Module._load = function (request: string, ...rest: any[]) {
    if (request === 'electron') return fakeElectron;
    if (request === 'electron-updater') {
      if (options.updater) return { autoUpdater: options.updater };
      throw new Error('electron-updater yok (test)');
    }
    return originalLoad.call(this, request, ...rest);
  };

  try {
    delete nodeRequire.cache[mainPath];
    nodeRequire(mainPath);
  } finally {
    Module._load = originalLoad;
  }

  const registered = {
    uncaught: process.listeners('uncaughtException').filter((l) => !before.uncaught.includes(l)),
    unhandled: process.listeners('unhandledRejection').filter((l) => !before.unhandled.includes(l))
  };
  const dispose = () => {
    registered.uncaught.forEach((l) => process.removeListener('uncaughtException', l as any));
    registered.unhandled.forEach((l) => process.removeListener('unhandledRejection', l as any));
  };

  return { handlers, syncHandlers, appEvents, createdWindows, registered, dispose, invoke: (channel: string, ...args: any[]) => handlers.get(channel)!({ sender: {} }, ...args) };
}
