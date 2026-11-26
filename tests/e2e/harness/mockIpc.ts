export interface MockIpcCall {
  method: string;
  args: any[];
  timestamp: number;
}

export interface SystemInfoMock {
  success: boolean;
  platform: string;
  release: string;
  arch: string;
  hostname: string;
  username: string;
  homedir: string;
  totalMemMb: number;
  freeMemMb: number;
  uptimeHours: string;
}

export class MockIpcEnvironment {
  private locale: string = 'tr-TR';
  private platform: string = 'linux';
  private systemInfo: SystemInfoMock = {
    success: true,
    platform: 'linux',
    release: '6.12.0-arch1-1',
    arch: 'x64',
    hostname: 'farebot-box',
    username: 'TestUser',
    homedir: '/home/testuser',
    totalMemMb: 16384,
    freeMemMb: 8192,
    uptimeHours: '4.5'
  };
  private commandHandlers: Map<string | RegExp, (cmd: string, cwd?: string) => any> = new Map();
  private virtualFiles: Map<string, string> = new Map();
  private windowState = {
    isMinimized: false,
    isMaximized: false,
    isClosed: false
  };

  public calls: MockIpcCall[] = [];

  public setLocale(locale: string) {
    this.locale = locale;
  }

  public getLocale(): string {
    return this.locale;
  }

  public setPlatform(platform: string) {
    this.platform = platform;
    this.systemInfo.platform = platform;
  }

  public setSystemInfo(info: Partial<SystemInfoMock>) {
    Object.assign(this.systemInfo, info);
  }

  public setVirtualFile(filePath: string, content: string) {
    this.virtualFiles.set(filePath, content);
  }

  public onCommand(matcher: string | RegExp, handler: (cmd: string, cwd?: string) => any) {
    this.commandHandlers.set(matcher, handler);
  }

  public getWindowState() {
    return { ...this.windowState };
  }

  public getCalls(method?: string): MockIpcCall[] {
    return method ? this.calls.filter(c => c.method === method) : [...this.calls];
  }

  public getCallCount(method: string): number {
    return this.calls.filter(c => c.method === method).length;
  }

  public getLastCall(method: string): MockIpcCall | undefined {
    const list = this.getCalls(method);
    return list[list.length - 1];
  }

  public reset() {
    this.calls = [];
    this.commandHandlers.clear();
    this.virtualFiles.clear();
    this.windowState = { isMinimized: false, isMaximized: false, isClosed: false };
    this.locale = 'tr-TR';
    this.platform = 'linux';
    this.systemInfo = {
      success: true,
      platform: 'linux',
      release: '6.12.0-arch1-1',
      arch: 'x64',
      hostname: 'farebot-box',
      username: 'TestUser',
      homedir: '/home/testuser',
      totalMemMb: 16384,
      freeMemMb: 8192,
      uptimeHours: '4.5'
    };
  }

  public createBridge(): any {
    return {
      platform: this.platform,
      version: '1.0.0',
      getLocale: async () => {
        this.calls.push({ method: 'getLocale', args: [], timestamp: Date.now() });
        return this.locale;
      },
      getSystemLocale: async () => {
        this.calls.push({ method: 'getSystemLocale', args: [], timestamp: Date.now() });
        return this.locale;
      },
      windowMinimize: async () => {
        this.calls.push({ method: 'windowMinimize', args: [], timestamp: Date.now() });
        this.windowState.isMinimized = true;
      },
      windowMaximize: async () => {
        this.calls.push({ method: 'windowMaximize', args: [], timestamp: Date.now() });
        this.windowState.isMaximized = !this.windowState.isMaximized;
      },
      windowClose: async () => {
        this.calls.push({ method: 'windowClose', args: [], timestamp: Date.now() });
        this.windowState.isClosed = true;
      },
      getSystemInfo: async () => {
        this.calls.push({ method: 'getSystemInfo', args: [], timestamp: Date.now() });
        return { ...this.systemInfo };
      },
      execCommand: async (command: string, cwd?: string) => {
        this.calls.push({ method: 'execCommand', args: [command, cwd], timestamp: Date.now() });
        for (const [matcher, handler] of this.commandHandlers.entries()) {
          if (typeof matcher === 'string' && command.includes(matcher)) {
            return await handler(command, cwd);
          }
          if (matcher instanceof RegExp && matcher.test(command)) {
            return await handler(command, cwd);
          }
        }
        return {
          success: true,
          code: 0,
          stdout: `[Mock Output for "${command}"]`,
          stderr: '',
          cwd: cwd || '/home/testuser'
        };
      },
      readFile: async (filePath: string) => {
        this.calls.push({ method: 'readFile', args: [filePath], timestamp: Date.now() });
        if (this.virtualFiles.has(filePath)) {
          const content = this.virtualFiles.get(filePath)!;
          return { success: true, content, data: content };
        }
        return { success: false, error: `ENOENT: no such file or directory, open '${filePath}'` };
      },
      writeFile: async (filePath: string, content: string) => {
        this.calls.push({ method: 'writeFile', args: [filePath, content], timestamp: Date.now() });
        this.virtualFiles.set(filePath, content);
        return { success: true };
      }
    };
  }

  public attach(win: any = (typeof window !== 'undefined' ? window : globalThis)) {
    if (win) {
      win.farebotAPI = this.createBridge();
    }
  }

  public detach(win: any = (typeof window !== 'undefined' ? window : globalThis)) {
    if (win) {
      delete win.farebotAPI;
    }
  }
}

export const mockIpc = new MockIpcEnvironment();
