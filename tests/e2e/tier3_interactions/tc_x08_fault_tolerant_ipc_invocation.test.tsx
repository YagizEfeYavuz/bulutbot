import { describe, it, expect } from 'vitest';
import { SystemService } from '../../../src/services/systemService';
import { mockIpc } from '../harness/mockIpc';

describe('Tier 3 Interaction TC-X08: F03 (Main Traps) + F04 (IPC Bridge)', () => {
  it('TC-X08: IPC bridge handler catches command execution errors and returns error object', async () => {
    mockIpc.onCommand('faulty_trigger', () => {
      return {
        success: false,
        code: 1,
        stdout: '',
        stderr: 'Simulated Execution Trap Handled'
      };
    });

    const result = await SystemService.execCommand('faulty_trigger');
    expect(result.success).toBe(false);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Simulated Execution Trap Handled');
  });
});
