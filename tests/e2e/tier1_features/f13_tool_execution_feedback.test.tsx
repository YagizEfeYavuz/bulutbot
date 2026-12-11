import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';
import { mockIpc } from '../harness/mockIpc';
import { Message, ToolCall } from '../../../src/types';

describe('Feature 13 (Tier 1): Tool Execution Feedback & Safeguards', () => {
  it('TC-F13-01: Tool call structure initializes with pending status', () => {
    const toolCall: ToolCall = {
      id: 'tool-test-1',
      name: 'run_command',
      params: { command: 'echo "BulutBot Test"' },
      status: 'pending'
    };

    expect(toolCall.status).toBe('pending');
    expect(toolCall.name).toBe('run_command');
    expect(toolCall.params.command).toBe('echo "BulutBot Test"');
  });

  it('TC-F13-02: Message toolCalls array properly holds pending tool executions', () => {
    const testMsg: Message = {
      id: 'msg-tool-1',
      conversationId: 'dm-bot-1',
      senderId: 'bot-1',
      senderName: 'Fare Bot',
      senderAvatar: { shape: 'circle', color: 'blue' },
      content: 'Disk durumunu kontrol ediyorum...',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-call-df',
          name: 'run_command',
          params: { command: 'df -h' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_messages: { 'dm-bot-1': [testMsg] }
    });

    const { result } = renderHook(() => useBulutStore());
    const messages = result.current.messages;
    expect(messages.length).toBe(1);
    expect(messages[0].toolCalls).toBeDefined();
    expect(messages[0].toolCalls![0].status).toBe('pending');
  });

  it('TC-F13-03: Approving tool execution runs command and updates status to completed', async () => {
    mockIpc.onCommand('uptime', () => ({
      success: true,
      code: 0,
      stdout: '12:00:00 up 5 days',
      stderr: ''
    }));

    const testMsg: Message = {
      id: 'msg-uptime',
      conversationId: 'dm-bot-1',
      senderId: 'bot-1',
      senderName: 'Fare Bot',
      senderAvatar: { shape: 'circle', color: 'blue' },
      content: 'Uptime kontrolü...',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-uptime',
          name: 'run_command',
          params: { command: 'uptime' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_messages: { 'dm-bot-1': [testMsg] }
    });

    const { result } = renderHook(() => useBulutStore());

    await act(async () => {
      await result.current.resolveToolCall('msg-uptime', 'tool-uptime', true);
    });

    const updated = result.current.messages[0];
    expect(updated.toolCalls![0].status).toBe('completed');
    expect(updated.toolCalls![0].result).toContain('up 5 days');
  });

  it('TC-F13-04: Rejecting tool execution cancels execution and sets status to rejected', async () => {
    const testMsg: Message = {
      id: 'msg-reject',
      conversationId: 'dm-bot-1',
      senderId: 'bot-1',
      senderName: 'Fare Bot',
      senderAvatar: { shape: 'circle', color: 'blue' },
      content: 'Tehlikeli komut önerisi',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-danger',
          name: 'run_command',
          params: { command: 'rm -rf /' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_messages: { 'dm-bot-1': [testMsg] }
    });

    const { result } = renderHook(() => useBulutStore());

    await act(async () => {
      await result.current.resolveToolCall('msg-reject', 'tool-danger', false);
    });

    const updated = result.current.messages[0];
    expect(updated.toolCalls![0].status).toBe('rejected');
    expect(updated.toolCalls![0].result).toBe('İptal edildi.');
  });

  it('TC-F13-05: SystemAccessMode toggles between permission_required and full_access', () => {
    const { result } = renderHook(() => useBulutStore());

    expect(result.current.systemAccessMode).toBe('permission_required');

    act(() => {
      result.current.setSystemAccessMode('full_access');
    });

    expect(result.current.systemAccessMode).toBe('full_access');
    expect(mockStorage.getItem('bulutbot_system_access_mode')).toBe('full_access');
  });
});
