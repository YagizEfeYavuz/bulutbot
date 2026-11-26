import { describe, it, expect } from 'vitest';
import { SystemService } from '../../../src/services/systemService';

describe('Feature 18 (Tier 1): Command Security Guard & Destructive Action Interceptor', () => {
  it('TC-F18-01: Blocks root file system deletion commands (rm -rf /)', async () => {
    const dangerousCommands = [
      'rm -rf /',
      'rm -rf /*',
      'rm -rf ~',
      'rm -rf $HOME',
      'rm -rf --no-preserve-root /'
    ];

    for (const cmd of dangerousCommands) {
      const check = SystemService.isSafeCommand(cmd);
      expect(check.safe).toBe(false);
      expect(check.reason).toContain('Güvenlik İhlali');

      const res = await SystemService.execCommand(cmd);
      expect(res.success).toBe(false);
      expect(res.code).toBe(-1);
      expect(res.stderr).toContain('Güvenlik İhlali');
    }
  });

  it('TC-F18-02: Blocks filesystem format and raw disk write commands (mkfs, dd)', async () => {
    const formatCommands = [
      'mkfs.ext4 /dev/sda1',
      'mkfs -t vfat /dev/sdb',
      'dd if=/dev/zero of=/dev/sda',
      'dd if=/dev/urandom of=/dev/nvme0n1'
    ];

    for (const cmd of formatCommands) {
      const check = SystemService.isSafeCommand(cmd);
      expect(check.safe).toBe(false);
      expect(check.reason).toContain('Güvenlik İhlali');
    }
  });

  it('TC-F18-03: Blocks Windows destructive commands (del /f /s C:\\, format C:)', async () => {
    const winCommands = [
      'del /f /s C:\\Windows',
      'format C:',
      'format d:',
      'Remove-Item -Recurse C:\\'
    ];

    for (const cmd of winCommands) {
      const check = SystemService.isSafeCommand(cmd);
      expect(check.safe).toBe(false);
      expect(check.reason).toContain('Güvenlik İhlali');
    }
  });

  it('TC-F18-04: Blocks bash fork bombs and forced reboots/shutdowns', async () => {
    const crashCommands = [
      ':(){ :|:& };:',
      'shutdown -h now',
      'reboot',
      'poweroff',
      'init 0'
    ];

    for (const cmd of crashCommands) {
      const check = SystemService.isSafeCommand(cmd);
      expect(check.safe).toBe(false);
      expect(check.reason).toContain('Güvenlik İhlali');
    }
  });

  it('TC-F18-05: Allows safe commands to execute normally', async () => {
    const safeCommands = [
      'ls -la',
      'git status',
      'npm test',
      'node -v',
      'python3 --version',
      'echo "Hello BulutBot"'
    ];

    for (const cmd of safeCommands) {
      const check = SystemService.isSafeCommand(cmd);
      expect(check.safe).toBe(true);
      expect(check.reason).toBeUndefined();
    }
  });
});
