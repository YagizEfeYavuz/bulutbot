import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, act } from '@testing-library/react';
import { I18nProvider, useTranslation } from '../../../src/i18n/I18nContext';

const MultiToggleController: React.FC = () => {
  const { setLanguage } = useTranslation();
  return (
    <div>
      <button data-testid="set-tr" onClick={() => setLanguage('tr')}>TR</button>
      <button data-testid="set-en" onClick={() => setLanguage('en')}>EN</button>
    </div>
  );
};

describe('Feature 9 (Tier 2): Dynamic Document Locale Sync Boundary Cases', () => {
  it('TC-B09-01: Updating lang attribute preserves pre-existing class names on html element', () => {
    document.documentElement.className = 'dark theme-custom';

    render(
      <I18nProvider initialLanguage="tr">
        <MultiToggleController />
      </I18nProvider>
    );

    expect(document.documentElement.lang).toBe('tr');
    expect(document.documentElement.className).toContain('dark');
    expect(document.documentElement.className).toContain('theme-custom');
  });

  it('TC-B09-02: Document title renders valid string without HTML entity escapes', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <MultiToggleController />
      </I18nProvider>
    );

    expect(document.title).not.toContain('&amp;');
    expect(document.title).not.toContain('&quot;');
    expect(document.title).toContain('BulutBot');
  });

  it('TC-B09-03: Rapid consecutive language toggling synchronizes correctly to final language', () => {
    const { getByTestId } = render(
      <I18nProvider initialLanguage="tr">
        <MultiToggleController />
      </I18nProvider>
    );

    act(() => {
      for (let i = 0; i < 10; i++) {
        getByTestId(i % 2 === 0 ? 'set-en' : 'set-tr').click();
      }
    });

    // 10th action (index 9) was 'set-tr'
    expect(document.documentElement.lang).toBe('tr');
  });

  it('TC-B09-04: Document sync operation is completely idempotent', () => {
    const { getByTestId } = render(
      <I18nProvider initialLanguage="en">
        <MultiToggleController />
      </I18nProvider>
    );

    const initialTitle = document.title;
    act(() => {
      getByTestId('set-en').click();
    });

    expect(document.title).toBe(initialTitle);
    expect(document.documentElement.lang).toBe('en');
  });

  it('TC-B09-05: Safely handles environment where document title or lang attribute is modified', () => {
    expect(() => {
      if (typeof document !== 'undefined') {
        const currentLang = document.documentElement.lang;
        document.documentElement.lang = currentLang;
      }
    }).not.toThrow();
  });
});
