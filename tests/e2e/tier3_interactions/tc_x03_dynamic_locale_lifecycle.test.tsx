import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { I18nProvider, useTranslation } from '../../../src/i18n/I18nContext';
import { mockStorage } from '../harness/mockStorage';

const LocaleConsumerApp: React.FC = () => {
  const { language, setLanguage, t } = useTranslation();
  return (
    <div>
      <span data-testid="current-lang">{language}</span>
      <h1 data-testid="app-header">{t('app.title')}</h1>
      <button data-testid="switch-en" onClick={() => setLanguage('en')}>English</button>
      <button data-testid="switch-tr" onClick={() => setLanguage('tr')}>Türkçe</button>
    </div>
  );
};

describe('Tier 3 Interaction TC-X03: F05 (i18n Engine) + F07 (Auto-Detect) + F09 (Document Sync)', () => {
  it('TC-X03: Full dynamic locale lifecycle syncs language state and document attributes', () => {
    mockStorage.removeItem('bulutbot_language');

    render(
      <I18nProvider initialLanguage="tr">
        <LocaleConsumerApp />
      </I18nProvider>
    );

    expect(screen.getByTestId('current-lang')).toHaveTextContent('tr');
    expect(document.documentElement.lang).toBe('tr');
    expect(document.title).toContain('Komuta Merkezi');

    // Switch to English
    fireEvent.click(screen.getByTestId('switch-en'));

    expect(screen.getByTestId('current-lang')).toHaveTextContent('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toContain('Multi-Agent Command Center');
    expect(mockStorage.getItem('bulutbot_language')).toBe('en');
  });
});
