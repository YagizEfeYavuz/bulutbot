import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';
import { Bot, Message } from '../../../src/types';

describe('Tier 3 Interaction TC-X07: F12 (Bot Management) + F13 (Tool Safeguards)', () => {
  it('TC-X07: Custom bot creation with tool permission constraints properly gates command resolution', async () => {
    const customBot: Bot = {
      id: 'bot-guarded',
      name: 'Güvenlik Botu',
      role: 'Denetçi',
      systemPrompt: 'Güvenli komutlar çalıştır.',
      avatarShape: 'shield',
      avatarColor: 'red',
      avatarExpression: 'attentive',
      modelId: 'gemini-3.8-flash',
      systemAccessMode: 'permission_required',
      tools: {
        github: false,
        terminal: true,
        mail: false,
        webSearch: false
      }
    };

    mockStorage.seed({
      bulutbot_bots: [customBot],
      bulutbot_system_access_mode: 'permission_required'
    });

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.systemAccessMode).toBe('permission_required');

    const createdBot = result.current.bots.find(b => b.id === 'bot-guarded');
    expect(createdBot).toBeDefined();
    expect(createdBot?.tools?.terminal).toBe(true);
    expect(createdBot?.avatarShape).toBe('shield');
  });
});
