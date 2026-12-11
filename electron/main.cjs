const { app, BrowserWindow, ipcMain, shell, Menu, dialog } = require('electron');
const path = require('path');
const { exec, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const { mcpCall } = require('./mcpClient.cjs');
const { checkCommandSecurity } = require('./commandGuard.cjs');
let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  // Paketlenmemiş veya test ortamında electron-updater yoksayılır
}

// Ana Süreç Hata Yakalayıcıları (Crash Traps)
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

Menu.setApplicationMenu(null);

let mainWindow = null;

// Yerel Terminal ve Sistem IPC Köprüleri
ipcMain.handle('exec-command', async (event, command, customCwd) => {
  const cwd = customCwd || os.homedir();
  const safety = checkCommandSecurity(command);
  if (!safety.safe) {
    return {
      success: false,
      code: -1,
      stdout: '',
      stderr: safety.reason,
      cwd
    };
  }

  return new Promise((resolve) => {
    const isWindows = process.platform === 'win32';
    exec(
      command,
      {
        cwd,
        timeout: 20000,
        maxBuffer: 1024 * 1024 * 5, // 5 MB
        shell: isWindows ? 'powershell.exe' : '/bin/bash'
      },
      (error, stdout, stderr) => {
        resolve({
          success: !error || error.code === 0,
          code: error ? error.code || 1 : 0,
          stdout: stdout ? stdout.trim() : '',
          stderr: stderr ? stderr.trim() : error ? error.message : '',
          cwd
        });
      }
    );
  });
});

ipcMain.handle('mcp-call', async (_event, server, method, params) => {
  return mcpCall(server, method, params);
});

ipcMain.handle('get-system-info', async () => {
  try {
    let username = 'Kullanıcı';
    try {
      username = os.userInfo().username || process.env.USERNAME || process.env.USER || 'Kullanıcı';
    } catch {
      username = process.env.USERNAME || process.env.USER || 'Kullanıcı';
    }

    return {
      success: true,
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      hostname: os.hostname(),
      username,
      homedir: os.homedir(),
      totalMemMb: Math.round(os.totalmem() / (1024 * 1024)),
      freeMemMb: Math.round(os.freemem() / (1024 * 1024)),
      uptimeHours: (os.uptime() / 3600).toFixed(1)
    };
  } catch (err) {
    return { success: false, error: err.message, username: 'Kullanıcı' };
  }
});

// Sistem Yerel Dili (Locale) IPC Köprüsü
ipcMain.on('get-app-version', (event) => {
  event.returnValue = app.getVersion();
});
ipcMain.handle('get-locale', () => app.getLocale());
ipcMain.handle('get-system-locale', () => app.getLocale());

// Proje Klasörü Seçici ve Antigravity CLI (agy) Köprüleri
ipcMain.handle('select-directory', async () => {
  const win = BrowserWindow.getFocusedWindow() || mainWindow;
  const result = await dialog.showOpenDialog(win, {
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { success: false, canceled: true };
  }
  return { success: true, path: result.filePaths[0] };
});

ipcMain.handle('agy-list-models', async () => {
  return new Promise((resolve) => {
    const child = spawn('agy', ['models'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32'
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({ success: false, models: [], error: 'agy models zaman aşımına uğradı.' });
    }, 30000);

    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ success: false, models: [], error: err.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const clean = stdout.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').replace(/\r/g, '\n');
      const models = [];
      for (const rawLine of clean.split('\n')) {
        const line = rawLine.trim();
        if (!line || line.includes('Fetching available models')) continue;
        const match = line.match(/^([a-zA-Z0-9._-]+)\s{2,}(.+)$/);
        if (match) {
          models.push({ id: match[1].trim(), name: match[2].trim() });
        }
      }
      if (models.length === 0 && code !== 0) {
        resolve({ success: false, models: [], error: stderr.trim() || `agy models çıkış kodu: ${code}` });
        return;
      }
      resolve({ success: true, models });
    });
  });
});

ipcMain.handle('agy-get-usage', async () => {
  return new Promise((resolve) => {
    const child = spawn('agy', ['-p', '/usage', '--output-format', 'json'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32'
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({ success: false, groups: [], error: 'agy /usage zaman aşımına uğradı.' });
    }, 30000);

    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ success: false, groups: [], error: err.message });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(stdout.trim());
        const groups = parsed?.command?.data?.groups || [];
        resolve({ success: true, groups });
      } catch {
        resolve({
          success: false,
          groups: [],
          error: stderr.trim() || `agy /usage parse edilemedi (kod: ${code})`
        });
      }
    });
  });
});

ipcMain.handle('agy-run-turn', async (_event, options = {}) => {
  const {
    prompt,
    cwd,
    model,
    effort,
    conversationId,
    mode,
    fullAccess
  } = options;

  if (!prompt || typeof prompt !== 'string') {
    return { success: false, error: 'Boş veya geçersiz prompt.' };
  }

  const workDir = cwd && fs.existsSync(cwd) ? cwd : os.homedir();
  const args = ['-p', prompt, '--output-format', 'json'];

  if (model) args.push('--model', String(model));
  if (effort) args.push('--effort', String(effort));
  if (conversationId) args.push('--conversation', String(conversationId));
  if (mode) args.push('--mode', String(mode));
  if (fullAccess) args.push('--dangerously-skip-permissions');

  return new Promise((resolve) => {
    console.log(`[agy-run-turn] cwd=${workDir} model=${model || 'default'} effort=${effort || 'default'} conv=${conversationId || 'new'}`);
    const child = spawn('agy', args, {
      cwd: workDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
      env: { ...process.env, CI: '1', NO_COLOR: '1' }
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({ success: false, error: 'agy oturumu zaman aşımına uğradı (30dk).' });
    }, 1800000);

    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ success: false, error: `agy başlatılamadı: ${err.message}` });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const rawOut = stdout.trim();
      try {
        const lines = rawOut.split('\n').map((l) => l.trim()).filter(Boolean);
        let parsed = null;
        for (let i = lines.length - 1; i >= 0; i--) {
          if (lines[i].startsWith('{')) {
            try {
              parsed = JSON.parse(lines[i]);
              break;
            } catch {
              // Sonraki satırı dene
            }
          }
        }
        if (!parsed && rawOut.startsWith('{')) {
          parsed = JSON.parse(rawOut);
        }
        if (parsed) {
          const ok = parsed.status === 'SUCCESS' || code === 0;
          resolve({
            success: ok,
            conversationId: parsed.conversation_id || conversationId,
            response: parsed.response || '',
            status: parsed.status || (code === 0 ? 'SUCCESS' : 'ERROR'),
            usage: parsed.usage || null,
            stderr: stderr.trim(),
            error: !ok ? (parsed.error || stderr.trim() || `agy durum: ${parsed.status || code}`) : undefined
          });
          return;
        }
      } catch {
        // Ham metin dönüşüne düş
      }
      resolve({
        success: code === 0 && rawOut.length > 0,
        conversationId,
        response: rawOut,
        status: code === 0 ? 'SUCCESS' : 'ERROR',
        stderr: stderr.trim(),
        error: code !== 0 ? (stderr.trim() || `agy çıkış kodu: ${code}`) : undefined
      });
    });
  });
});

// Pencere Yönetimi IPC Köprüleri
ipcMain.handle('window-minimize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (win && !win.isDestroyed()) win.minimize();
});

ipcMain.handle('window-maximize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (win && !win.isDestroyed()) {
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  }
});

ipcMain.handle('window-close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (win && !win.isDestroyed()) win.close();
});

// Otomatik Güncelleme (Auto-Updater) Yapılandırması ve IPC Köprüleri
function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update-status', payload);
  }
}

if (autoUpdater) {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ status: 'checking' });
  });
  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({ status: 'available', version: info?.version });
  });
  autoUpdater.on('update-not-available', () => {
    sendUpdateStatus({ status: 'up-to-date', version: app.getVersion() });
  });
  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({ status: 'downloading', percent: Math.round(progress?.percent || 0) });
  });
  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({ status: 'downloaded', version: info?.version });
  });
  autoUpdater.on('error', (err) => {
    sendUpdateStatus({ status: 'error', message: err?.message || 'Güncelleme hatası' });
  });
}

ipcMain.handle('check-for-updates', async () => {
  if (!autoUpdater) {
    return { success: false, message: 'Güncelleme modülü yüklenemedi.' };
  }
  if (!app.isPackaged) {
    return {
      success: false,
      devMode: true,
      currentVersion: app.getVersion(),
      message: 'Geliştirme modunda otomatik güncelleme devre dışıdır.'
    };
  }
  try {
    const result = await autoUpdater.checkForUpdates();
    return { success: true, version: result?.updateInfo?.version };
  } catch (err) {
    return { success: false, message: err?.message || 'Güncelleme denetlenemedi.' };
  }
});

ipcMain.handle('download-update', async () => {
  if (!autoUpdater || !app.isPackaged) {
    return { success: false, message: 'Güncelleme indirilemiyor.' };
  }
  try {
    await autoUpdater.downloadUpdate();
    return { success: true };
  } catch (err) {
    return { success: false, message: err?.message || 'İndirme başarısız.' };
  }
});

ipcMain.handle('install-update', () => {
  if (autoUpdater && app.isPackaged) {
    // Sessiz kurulum + kurulumdan sonra uygulamayı yeniden aç
    autoUpdater.quitAndInstall(true, true);
    return { success: true };
  }
  return { success: false };
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#070709',
    title: 'BulutBot',
    autoHideMenuBar: true,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  const isDev = process.env.NODE_ENV === 'development';
  const startUrl = isDev ? 'http://localhost:5173' : `file://${path.join(__dirname, '../dist/index.html')}`;

  mainWindow.loadURL(startUrl);

  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`[Web Console] ${message} (${sourceId}:${line})`);
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Paketlenmiş uygulamada açılıştan kısa süre sonra sessizce yeni sürüm denetler;
// bulursa 'update-status' olayı renderer'a gider ve kullanıcı bir bildirim görür (indirme onayla başlar).
const STARTUP_UPDATE_CHECK_DELAY_MS = 8000;
function scheduleStartupUpdateCheck() {
  if (!autoUpdater || !app.isPackaged) return;
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      console.warn('Başlangıç güncelleme denetimi başarısız:', err && err.message ? err.message : err);
    });
  }, STARTUP_UPDATE_CHECK_DELAY_MS);
}

app.whenReady().then(() => {
  createWindow();
  scheduleStartupUpdateCheck();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
