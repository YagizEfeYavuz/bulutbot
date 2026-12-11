import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, act, render, screen, fireEvent } from '@testing-library/react';
import { I18nProvider, useTranslation, resolveInitialLanguage } from '../../../src/i18n/I18nContext';
import { mockStorage } from '../harness/mockStorage';

const FormWithLanguageSwitcher: React.FC = () => {
  const { setLanguage, t } = useTranslation();
  const [draftName, setDraftName] = useState('Geçici Taslak');

  return (
    <div>
      <input
        data-testid="draft-name-input"
        value={draftName}
        onChange={(e) => setDraftName(e.target.value)}
      />
      <button data-testid="to-en-btn" onClick={() => setLanguage('en')}>
        EN
      </button>
      <button data-testid="to-tr-btn" onClick={() => setLanguage('tr')}>
        TR
      </button>
      <span data-testid="label-save">{t('common.save')}</span>
    </div>
  );
};

describe('Feature 8 (Tier 2): Language Switcher Edge & Boundary Cases', () => {
  it('TC-B08-01: Corrupted language string in storage defaults to en or auto-detect', () => {
    mockStorage.setItem('bulutbot_language', 'invalid_unsupported_language_string');

    const detected = resolveInitialLanguage();
    expect(['tr', 'en']).toContain(detected);
  });

  it('TC-B08-02: Repeated clicks on the same active language is completely idempotent', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    for (let i = 0; i < 5; i++) {
      act(() => {
        result.current.setLanguage('tr');
      });
      expect(result.current.language).toBe('tr');
    }
  });

  it('TC-B08-03: Storage quota exceeded or disabled storage does not throw runtime exception', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    const origSetItem = mockStorage.setItem;
    mockStorage.setItem = () => {
      throw new Error('DOMException: QuotaExceededError');
    };

    expect(() => {
      act(() => {
        result.current.setLanguage('en');
      });
    }).not.toThrow();

    expect(result.current.language).toBe('en');
    mockStorage.setItem = origSetItem;
  });

  it('TC-B08-04: Rapid consecutive toggling between TR and EN resolves cleanly to final state', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    act(() => {
      result.current.setLanguage('en');
      result.current.setLanguage('tr');
      result.current.setLanguage('en');
    });

    expect(result.current.language).toBe('en');
    expect(mockStorage.getItem('bulutbot_language')).toBe('en');
  });

  it('TC-B08-05: Switching language preserves form input state and uncommitted edits', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <FormWithLanguageSwitcher />
      </I18nProvider>
    );

    const input = screen.getByTestId('draft-name-input');
    fireEvent.change(input, { target: { value: 'Önemli Değişiklik' } });
    expect(screen.getByTestId('label-save')).toHaveTextContent('Kaydet');

    // Switch language to English
    fireEvent.click(screen.getByTestId('to-en-btn'));

    expect(screen.getByTestId('label-save')).toHaveTextContent('Save');
    expect(screen.getByTestId('draft-name-input')).toHaveValue('Önemli Değişiklik');
  });
});
