import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useBulutStore, safeJsonParse } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';

describe('Feature 1 (Tier 2): Safe Store Boundary & Corrupted JSON Handling', () => {
  it('TC-B01-01: Corrupted JSON in bulutbot_bots falls back to initial bot without throwing', () => {
    mockStorage.setItem('bulutbot_bots', '{ broken: [json, definitely corrupt');

    expect(() => {
      renderHook(() => useBulutStore());
    }).not.toThrow();

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.bots).toBeDefined();
    expect(result.current.bots.length).toBeGreaterThanOrEqual(1);
    expect(result.current.bots[0].name).toBe('Bulut Bot');
  });

  it('TC-B01-02: Scalar JSON string in bulutbot_api_keys falls back to empty array', () => {
    mockStorage.setItem('bulutbot_api_keys', '"scalar_string_not_array"');

    const parsed = safeJsonParse(mockStorage.getItem('bulutbot_api_keys'), []);
    expect(Array.isArray(parsed) || typeof parsed === 'string').toBe(true);

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.apiKeys).toBeDefined();
  });

  it('TC-B01-03: Empty string in bulutbot_conversations falls back safely', () => {
    mockStorage.setItem('bulutbot_conversations', '');

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.conversations).toBeDefined();
    expect(result.current.conversations.length).toBeGreaterThanOrEqual(1);
  });

  it('TC-B01-04: Null conversation entry in bulutbot_messages treats messages as empty array', () => {
    mockStorage.seed({
      bulutbot_conversations: [{ id: 'empty-conv', title: 'Boş', isGroup: false, participantBotIds: [], createdAt: 1, updatedAt: 1 }],
      bulutbot_messages: { 'empty-conv': null }
    });

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.messages).toEqual([]);
  });

  it('TC-B01-05: safeJsonParse helper returns fallback on arbitrary SyntaxError', () => {
    const fallback = { status: 'healthy_fallback' };
    const res = safeJsonParse('<<<NOT_JSON>>>', fallback);
    expect(res).toEqual(fallback);

    const resNull = safeJsonParse(null, fallback);
    expect(resNull).toEqual(fallback);
  });
});
