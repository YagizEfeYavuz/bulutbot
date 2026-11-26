const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const fs = require('fs');
const os = require('os');

// Ana Süreç Hata Yakalayıcıları (Crash Traps)
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

Menu.setApplicationMenu(null);

let mainWindow = null;

// Tehlikeli komut filtreleme kalıpları (Command Security Guard)
const DANGEROUS_COMMAND_PATTERNS = [
  /\brm\s+-[a-zA-Z]*[rfRF][a-zA-Z]*\s+(\/|~|\*|\$HOME|--no-preserve-root)(\s|$|\*)/,
  /\brm\s+.*--no-preserve-root\b/,
  /\bmkfs(\.[a-z0-9]+)?\b/,
  /\bdd\s+if=.*of=\/dev\/(sd[a-z]|nvme[0-9]n[0-9]|hd[a-z])\b/,
  /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/,
  /\b(chmod|chown)\s+-[rR]\s+(777|000)\s+(\/|~|\$HOME)(\s|$)/,
  /\b(shutdown|reboot|poweroff)\b|\binit\s+0\b/,
  />\s*\/dev\/(sd[a-z]|nvme[0-9]n[0-9])\b/,
  /\bdel\s+\/[fF]\s+\/[sS]\s+[cC]:\\/i,
  /\bformat\s+[c-zC-Z]:/i,
  /\b(Remove-Item|rmdir)\s+-[rR]ecurse\s+[cC]:\\/i
];

function checkCommandSecurity(cmd) {
  if (!cmd || typeof cmd !== 'string') {
    return { safe: false, reason: 'Geçersiz veya boş komut.' };
  }
  const normalized = cmd.trim();
  for (const pattern of DANGEROUS_COMMAND_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        safe: false,
        reason: `Güvenlik İhlali: Komut sistem güvenliğini riske atacak zararlı bir işlem içeriyor (${normalized}).`
      };
    }
  }
  return { safe: true };
}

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

ipcMain.handle('read-file', async (event, filePath) => {
  try {
    const resolved = path.isAbsolute(filePath) ? filePath : path.join(os.homedir(), filePath);
    const content = fs.readFileSync(resolved, 'utf-8');
    return { success: true, content };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('write-file', async (event, filePath, content) => {
  try {
    const resolved = path.isAbsolute(filePath) ? filePath : path.join(os.homedir(), filePath);
    const dir = path.dirname(resolved);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(resolved, content, 'utf-8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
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
ipcMain.handle('get-locale', () => app.getLocale());
ipcMain.handle('get-system-locale', () => app.getLocale());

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

app.whenReady().then(createWindow);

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
