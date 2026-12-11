import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';
import { mockIpc } from '../harness/mockIpc';
import { Message } from '../../../src/types';

describe('Feature 13 (Tier 2): Tool Execution Feedback Boundary Cases', () => {
  it('TC-B13-01: Shell command returning non-zero exit code captures stderr output safely', async () => {
    mockIpc.onCommand('bad_command', () => ({
      success: false,
      code: 127,
      stdout: '',
      stderr: 'bash: bad_command: command not found'
    }));

    const testMsg: Message = {
      id: 'msg-err',
      conversationId: 'dm-bot-1',
      senderId: 'bot-1',
      senderName: 'Fare Bot',
      senderAvatar: { shape: 'circle', color: 'blue' },
      content: 'Hatalı komut testi',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-err',
          name: 'run_command',
          params: { command: 'bad_command' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_messages: { 'dm-bot-1': [testMsg] }
    });

    const { result } = renderHook(() => useBulutStore());

    await act(async () => {
      await result.current.resolveToolCall('msg-err', 'tool-err', true);
    });

    const updatedMsg = result.current.messages[0];
    expect(updatedMsg.toolCalls![0].status).toBe('failed');
    expect(updatedMsg.toolCalls![0].exitCode).toBe(127);
    expect(updatedMsg.toolCalls![0].result).toContain('command not found');
  });

  it('TC-B13-02: Command producing massive stdout payload handles output without crashing', async () => {
    const largeOutput = 'X'.repeat(50000);
    mockIpc.onCommand('large_output', () => ({
      success: true,
      code: 0,
      stdout: largeOutput,
      stderr: ''
    }));

    const testMsg: Message = {
      id: 'msg-large',
      conversationId: 'dm-bot-1',
      senderId: 'bot-1',
      senderName: 'Fare Bot',
      senderAvatar: { shape: 'circle', color: 'blue' },
      content: 'Büyük çıktı',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-large',
          name: 'run_command',
          params: { command: 'large_output' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_messages: { 'dm-bot-1': [testMsg] }
    });

    const { result } = renderHook(() => useBulutStore());

    await act(async () => {
      await result.current.resolveToolCall('msg-large', 'tool-large', true);
    });

    const updated = result.current.messages[0];
    expect(updated.toolCalls![0].status).toBe('completed');
    expect(updated.toolCalls![0].result?.length).toBeGreaterThan(40000);
  });

  it('TC-B13-03: Resolving non-existent tool call id no-ops safely without error', async () => {
    const testMsg: Message = {
      id: 'msg-valid',
      conversationId: 'dm-bot-1',
      senderId: 'bot-1',
      senderName: 'Fare Bot',
      senderAvatar: { shape: 'circle', color: 'blue' },
      content: 'Test',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-real',
          name: 'run_command',
          params: { command: 'pwd' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_messages: { 'dm-bot-1': [testMsg] }
    });

    const { result } = renderHook(() => useBulutStore());

    await act(async () => {
      // Non-existent tool id
      await result.current.resolveToolCall('msg-valid', 'non-existent-tool-id', true);
    });

    // Real tool call remains pending
    expect(result.current.messages[0].toolCalls![0].status).toBe('pending');
  });

  it('TC-B13-04: Resolving tool call for non-existent message id no-ops safely', async () => {
    const { result } = renderHook(() => useBulutStore());

    expect(async () => {
      await act(async () => {
        await result.current.resolveToolCall('missing-msg-id', 'tool-any', true);
      });
    }).not.toThrow();
  });

  it('TC-B13-05: Tool call with empty command parameter is rejected as failed, not completed', async () => {
    const testMsg: Message = {
      id: 'msg-empty-cmd',
      conversationId: 'dm-bot-1',
      senderId: 'bot-1',
      senderName: 'Fare Bot',
      senderAvatar: { shape: 'circle', color: 'blue' },
      content: 'Boş komut',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-empty',
          name: 'run_command',
          params: { command: '' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_messages: { 'dm-bot-1': [testMsg] }
    });

    const { result } = renderHook(() => useBulutStore());

    await act(async () => {
      await result.current.resolveToolCall('msg-empty-cmd', 'tool-empty', true);
    });

    const tool = result.current.messages[0].toolCalls![0];
    expect(tool.status).toBe('failed');
    expect(tool.result).toContain('boş');
    expect(mockIpc.getCallCount('execCommand')).toBe(0);
  });
});
