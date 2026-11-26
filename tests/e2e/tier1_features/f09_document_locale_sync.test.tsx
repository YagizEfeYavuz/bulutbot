import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, act } from '@testing-library/react';
import { I18nProvider, useTranslation } from '../../../src/i18n/I18nContext';

const DocSyncController: React.FC = () => {
  const { setLanguage } = useTranslation();
  return (
    <div>
      <button onClick={() => setLanguage('en')}>Set EN</button>
      <button onClick={() => setLanguage('tr')}>Set TR</button>
    </div>
  );
};

describe('Feature 9 (Tier 1): Dynamic Document Locale Sync', () => {
  it('TC-F09-01: Initial boot sets document.documentElement.lang to tr for Turkish', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <DocSyncController />
      </I18nProvider>
    );

    expect(document.documentElement.lang).toBe('tr');
  });

  it('TC-F09-02: Initial boot sets document.title in Turkish', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <DocSyncController />
      </I18nProvider>
    );

    expect(document.title).toContain('BulutBot');
    expect(document.title).toContain('Komuta Merkezi');
  });

  it('TC-F09-03: Dynamic switch to EN updates document.documentElement.lang to en', () => {
    const { getByText } = render(
      <I18nProvider initialLanguage="tr">
        <DocSyncController />
      </I18nProvider>
    );

    act(() => {
      getByText('Set EN').click();
    });

    expect(document.documentElement.lang).toBe('en');
  });

  it('TC-F09-04: Dynamic switch to EN updates document.title to English', () => {
    const { getByText } = render(
      <I18nProvider initialLanguage="tr">
        <DocSyncController />
      </I18nProvider>
    );

    act(() => {
      getByText('Set EN').click();
    });

    expect(document.title).toContain('Multi-Agent Command Center');
  });

  it('TC-F09-05: Dynamic switch back to TR restores html lang and document title', () => {
    const { getByText } = render(
      <I18nProvider initialLanguage="en">
        <DocSyncController />
      </I18nProvider>
    );

    expect(document.documentElement.lang).toBe('en');

    act(() => {
      getByText('Set TR').click();
    });

    expect(document.documentElement.lang).toBe('tr');
    expect(document.title).toContain('Komuta Merkezi');
  });
});
