import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react';
import { I18nProvider, useTranslation } from '../../../src/i18n/I18nContext';
import { mockStorage } from '../harness/mockStorage';

const MockSettingsLanguageSection: React.FC = () => {
  const { language, setLanguage, t } = useTranslation();
  return (
    <div data-testid="settings-language-section">
      <h2>{t('settings.languageLabel')}</h2>
      <button
        data-testid="lang-tr-btn"
        className={language === 'tr' ? 'active-lang ring-2 ring-blue-500' : ''}
        onClick={() => setLanguage('tr')}
      >
        Türkçe
      </button>
      <button
        data-testid="lang-en-btn"
        className={language === 'en' ? 'active-lang ring-2 ring-blue-500' : ''}
        onClick={() => setLanguage('en')}
      >
        English
      </button>
      <div data-testid="modal-title">{t('settings.title')}</div>
    </div>
  );
};

describe('Feature 8 (Tier 1): Persistent Language Switcher', () => {
  it('TC-F08-01: Renders Türkçe and English options in language selector', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <MockSettingsLanguageSection />
      </I18nProvider>
    );

    expect(screen.getByTestId('lang-tr-btn')).toHaveTextContent('Türkçe');
    expect(screen.getByTestId('lang-en-btn')).toHaveTextContent('English');
  });

  it('TC-F08-02: Active language is visually indicated with active class', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <MockSettingsLanguageSection />
      </I18nProvider>
    );

    expect(screen.getByTestId('lang-tr-btn')).toHaveClass('active-lang');
    expect(screen.getByTestId('lang-en-btn')).not.toHaveClass('active-lang');
  });

  it('TC-F08-03: Switching to English dynamically re-renders UI in English', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <MockSettingsLanguageSection />
      </I18nProvider>
    );

    expect(screen.getByTestId('modal-title')).toHaveTextContent('Ayarlar, Composio & Model Yönetimi');

    fireEvent.click(screen.getByTestId('lang-en-btn'));

    expect(screen.getByTestId('lang-en-btn')).toHaveClass('active-lang');
    expect(screen.getByTestId('modal-title')).toHaveTextContent('Settings, Composio & Model Management');
  });

  it('TC-F08-04: Switching to Turkish updates UI in Turkish', () => {
    render(
      <I18nProvider initialLanguage="en">
        <MockSettingsLanguageSection />
      </I18nProvider>
    );

    expect(screen.getByTestId('modal-title')).toHaveTextContent('Settings, Composio & Model Management');

    fireEvent.click(screen.getByTestId('lang-tr-btn'));

    expect(screen.getByTestId('lang-tr-btn')).toHaveClass('active-lang');
    expect(screen.getByTestId('modal-title')).toHaveTextContent('Ayarlar, Composio & Model Yönetimi');
  });

  it('TC-F08-05: User selection persists to localStorage.bulutbot_language', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <I18nProvider initialLanguage="tr">{children}</I18nProvider>
    });

    act(() => {
      result.current.setLanguage('en');
    });

    expect(mockStorage.getItem('bulutbot_language')).toBe('en');

    act(() => {
      result.current.setLanguage('tr');
    });

    expect(mockStorage.getItem('bulutbot_language')).toBe('tr');
  });
});
