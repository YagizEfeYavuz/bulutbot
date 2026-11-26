import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { I18nProvider, useTranslation, interpolate } from '../../../src/i18n/I18nContext';

describe('Feature 5 (Tier 2): Type-Safe i18n Engine Boundary & Edge Cases', () => {
  it('TC-B05-01: Querying non-existent key returns raw key string as safe fallback', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    const val = result.current.t('non.existent.deep.translation.key');
    expect(val).toBe('non.existent.deep.translation.key');
  });

  it('TC-B05-02: Interpolation params with HTML/script characters render as plain text string', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    const maliciousName = '<script>alert("xss")</script>';
    const output = interpolate('Merhaba {{name}}', { name: maliciousName });

    expect(output).toBe('Merhaba <script>alert("xss")</script>');
    expect(typeof output).toBe('string');
  });

  it('TC-B05-03: Interpolation params with null and undefined format cleanly without throwing', () => {
    expect(() => interpolate('Count: {{count}}', { count: undefined as any })).not.toThrow();
    const resUndefined = interpolate('Count: {{count}}', { count: undefined as any });
    expect(resUndefined).toBe('Count: ');

    expect(() => interpolate('Value: {{val}}', { val: null as any })).not.toThrow();
    const resNull = interpolate('Value: {{val}}', { val: null as any });
    expect(resNull).toBe('Value: ');
  });

  it('TC-B05-04: Unsupported language code in setLanguage is safely ignored', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    act(() => {
      (result.current.setLanguage as any)('fr');
    });

    expect(result.current.language).toBe('tr');
  });

  it('TC-B05-05: Missing interpolation parameter preserves template or replaces safely', () => {
    const template = 'Grup ({{count}})';
    const outputWithoutParams = interpolate(template);
    expect(outputWithoutParams).toBe(template);

    const outputEmptyParams = interpolate(template, {});
    expect(outputEmptyParams).toBe(template);
  });
});
