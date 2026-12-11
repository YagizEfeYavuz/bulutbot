import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { I18nProvider, useTranslation } from '../../../src/i18n/I18nContext';
import { mockStorage } from '../harness/mockStorage';
import { Bot } from '../../../src/types';

describe('Tier 4 Real-World Scenario 4: Executive Mailbox & Inter-Bot Correspondence Lifecycle', () => {
  it('TC-RW-04: End-to-end memo composition, automated assistant response, and multilingual correspondence', async () => {
    const customBot: Bot = {
      id: 'bot-presenter',
      name: 'Sunum Mimarı',
      role: 'Sunum Uzmanı',
      systemPrompt: 'Sunum ve brifing taslakları hazırla.',
      avatarShape: 'diamond',
      avatarColor: 'purple',
      avatarExpression: 'proud',
      modelId: 'gemini-3.8-flash'
    };

    mockStorage.seed({
      bulutbot_bots: [customBot],
      bulutbot_username: 'Yağız'
    });

    const { result } = renderHook(() => useBulutStore());

    // 1. Check initial mail inbox has messages
    expect(result.current.mailMessages).toBeDefined();

    // 2. Compose new memo to "Sunum Mimarı"
    await act(async () => {
      await result.current.sendMail({
        recipientId: 'bot-presenter',
        subject: 'Haftalık Brifing Hazırlığı',
        body: 'Pazartesi toplantısı için ana hatları çıkaralım.'
      });
    });

    // 3. Verify memo was sent and bot generated reply
    const sentMail = result.current.mailMessages.find(m => m.subject === 'Haftalık Brifing Hazırlığı');
    expect(sentMail).toBeDefined();
    expect(sentMail?.recipientName).toBe('Sunum Mimarı');
    expect(sentMail?.status).toBe('replied');
    expect(sentMail?.replyContent).toContain('Haftalık Brifing Hazırlığı');

    // 4. Multilingual validation of Mailbox category strings
    const { result: i18nResult } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    expect(i18nResult.current.t('mail.inbox')).toBe('Gelen Kutusu');
    expect(i18nResult.current.t('mail.newMail')).toBe('Yeni İleti Yaz');

    act(() => {
      i18nResult.current.setLanguage('en');
    });

    expect(i18nResult.current.t('mail.inbox')).toBe('Inbox');
    expect(i18nResult.current.t('mail.newMail')).toBe('Compose Mail');
  });
});
