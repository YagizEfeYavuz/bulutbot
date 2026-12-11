import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockIpc } from '../harness/mockIpc';
import { mockStorage } from '../harness/mockStorage';
import { Bot, Message } from '../../../src/types';

describe('Tier 4 Real-World Scenario 2: Autonomous Assistant Creation & System Tool Execution', () => {
  it('TC-RW-02: Complete assistant creation, prompt execution, and interactive tool approval workflow', async () => {
    // 1. Mock system df -h command output
    mockIpc.onCommand('df -h', () => ({
      success: true,
      code: 0,
      stdout: 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/nvme0n1p2  938G  120G  771G  14% /',
      stderr: ''
    }));

    // 2. Pre-seed bot, conversation, and pending tool message
    const customBot: Bot = {
      id: 'bot-defender',
      name: 'Sistem Bekçisi',
      role: 'Sistem Yöneticisi',
      systemPrompt: 'Sen sistem disk ve kaynak denetçisisin.',
      avatarShape: 'shield',
      avatarColor: 'green',
      avatarExpression: 'attentive',
      modelId: 'gemini-3.8-flash',
      systemAccessMode: 'permission_required'
    };

    const toolMsg: Message = {
      id: 'msg-disk-check',
      conversationId: 'dm-bot-defender',
      senderId: 'bot-defender',
      senderName: 'Sistem Bekçisi',
      senderAvatar: { shape: 'shield', color: 'green', expression: 'attentive' },
      content: 'Disk durumunu denetliyorum...',
      timestamp: Date.now(),
      toolCalls: [
        {
          id: 'tool-call-df-h',
          name: 'run_command',
          params: { command: 'df -h' },
          status: 'pending'
        }
      ]
    };

    mockStorage.seed({
      bulutbot_bots: [customBot],
      bulutbot_conversations: [
        {
          id: 'dm-bot-defender',
          title: 'Sistem Bekçisi',
          isGroup: false,
          participantBotIds: ['bot-defender'],
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ],
      bulutbot_messages: {
        'dm-bot-defender': [toolMsg]
      },
      bulutbot_system_access_mode: 'permission_required'
    });

    const { result } = renderHook(() => useBulutStore());

    expect(result.current.bots[0].name).toBe('Sistem Bekçisi');
    expect(result.current.bots[0].avatarShape).toBe('shield');
    expect(result.current.messages.length).toBe(1);
    expect(result.current.messages[0].toolCalls![0].status).toBe('pending');

    // 3. User approves tool execution
    await act(async () => {
      await result.current.resolveToolCall('msg-disk-check', 'tool-call-df-h', true);
    });

    // 4. Verify status transition from pending to completed with output
    const updatedMsgs = result.current.messages;
    expect(updatedMsgs.length).toBe(1);
    expect(updatedMsgs[0].toolCalls![0].status).toBe('completed');
    expect(updatedMsgs[0].toolCalls![0].result).toContain('/dev/nvme0n1p2');
    expect(updatedMsgs[0].toolCalls![0].result).toContain('14% /');
  });
});
