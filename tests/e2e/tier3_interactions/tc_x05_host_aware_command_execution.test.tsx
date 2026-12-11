import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { SystemService } from '../../../src/services/systemService';
import { mockIpc } from '../harness/mockIpc';
import { mockStorage } from '../harness/mockStorage';
import { Message } from '../../../src/types';

describe('Tier 3 Interaction TC-X05: F10 (Dynamic System Info) + F13 (Tool Safeguards)', () => {
  it('TC-X05: Assistant command execution runs in dynamic host environment with real platform context', async () => {
    mockIpc.setPlatform('linux');
    mockIpc.setSystemInfo({ platform: 'linux', release: '6.12.0' });

    mockIpc.onCommand('uname -r', () => ({
      success: true,
      code: 0,
      stdout: '6.12.0-farebot-kernel',
      stderr: ''
    }));

    const info = await SystemService.getSystemInfo();
    expect(info.platform).toBe('linux');

    const testMsg: Message = {
      id: 'msg-uname',
      conversationId: 'dm-bot-1',
      senderId: 'bot-1',
      senderName: 'Fare Bot',
      senderAvatar: { shape: 'circle', color: 'blue' },
      content: 'Kernel versiyonunu kontrol ediyorum...',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-uname',
          name: 'run_command',
          params: { command: 'uname -r' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_messages: { 'dm-bot-1': [testMsg] }
    });

    const { result } = renderHook(() => useBulutStore());

    await act(async () => {
      await result.current.resolveToolCall('msg-uname', 'tool-uname', true);
    });

    const updated = result.current.messages[0];
    expect(updated.toolCalls![0].status).toBe('completed');
    expect(updated.toolCalls![0].result).toContain('6.12.0-farebot-kernel');
  });
});
