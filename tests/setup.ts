import '@testing-library/jest-dom';
import { beforeAll, beforeEach, afterEach, afterAll, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { mockStorage } from './e2e/harness/mockStorage';
import { mockIpc } from './e2e/harness/mockIpc';
import { mockNetwork } from './e2e/harness/mockNetwork';
import { HeadlessSafetyGuard } from './e2e/harness/safetyAssertions';

// Polyfill window.matchMedia
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

// Polyfill Element.prototype.scrollIntoView for JSDOM
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = vi.fn();
}

// Configure default OS locale to Turkish (BulutBot default per R2)
if (typeof navigator !== 'undefined') {
  Object.defineProperty(navigator, 'language', {
    value: 'tr-TR',
    configurable: true,
    writable: true,
  });
}

beforeAll(() => {
  HeadlessSafetyGuard.install();

  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
    });
  }

  mockNetwork.start();
});

beforeEach(() => {
  cleanup();
  mockStorage.clear();
  if (typeof navigator !== 'undefined') {
    Object.defineProperty(navigator, 'language', {
      value: 'tr-TR',
      configurable: true,
      writable: true,
    });
  }
  mockStorage.setItem('bulutbot_language', 'tr');
  mockIpc.reset();
  mockIpc.setLocale('tr-TR');
  mockIpc.attach(typeof window !== 'undefined' ? window : globalThis);
  mockNetwork.reset();
  HeadlessSafetyGuard.reset();
});

afterEach(() => {
  cleanup();
  HeadlessSafetyGuard.assertZeroDesktopInteractions();
  vi.clearAllMocks();
});

afterAll(() => {
  mockNetwork.stop();
  mockIpc.detach(typeof window !== 'undefined' ? window : globalThis);
});
