import React from 'react';
import { render, RenderResult, act } from '@testing-library/react';
import { App } from '../../../src/App';
import { I18nProvider, SupportedLanguage } from '../../../src/i18n/I18nContext';
import { mockIpc } from './mockIpc';
import { mockStorage } from './mockStorage';
import { mockNetwork } from './mockNetwork';

export interface MountOptions {
  locale?: string;
  storageSeed?: Record<string, any>;
  platform?: string;
  onboarded?: boolean;
}

export async function mountBulutBotApp(options: MountOptions = {}): Promise<RenderResult & { mockIpc: typeof mockIpc; mockStorage: typeof mockStorage }> {
  // 1. Reset and install mocks
  mockIpc.reset();
  mockStorage.clear();
  mockNetwork.reset();

  if (options.locale) mockIpc.setLocale(options.locale);
  if (options.platform) mockIpc.setPlatform(options.platform);
  mockIpc.attach();

  // 2. Setup storage
  if (options.onboarded !== false) {
    mockStorage.seed({
      bulutbot_onboarded: 'true',
      bulutbot_username: 'Yağız',
      bulutbot_api_keys: [{ id: 'key-test', name: 'Test Key', provider: 'gemini', key: 'mock-key-12345', createdAt: Date.now() }],
      ...(options.storageSeed || {})
    });
  } else if (options.storageSeed) {
    mockStorage.seed(options.storageSeed);
  }

  // 3. Render
  let renderResult!: RenderResult;
  await act(async () => {
    renderResult = render(<App />);
  });

  return {
    ...renderResult,
    mockIpc,
    mockStorage
  };
}

export interface RenderWithProvidersOptions {
  locale?: SupportedLanguage;
}

export function renderWithProviders(
  ui: React.ReactElement,
  options: RenderWithProvidersOptions = {}
): RenderResult {
  const { locale = 'tr' } = options;
  return render(
    <I18nProvider initialLanguage={locale}>
      {ui}
    </I18nProvider>
  );
}

export async function flushAsync(ms = 50): Promise<void> {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}
