import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, renderHook } from '@testing-library/react';
import { ErrorBoundary } from '../../../src/components/ErrorBoundary';
import { useBulutStore, safeJsonParse } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';

const ResilientChatView: React.FC<{ shouldCrash: boolean }> = ({ shouldCrash }) => {
  const { bots, messages, themeMode } = useBulutStore();

  if (shouldCrash) {
    throw new Error('ChatArea Renderer Crash Simulator');
  }

  return (
    <div data-testid="healthy-chat">
      <span data-testid="bot-active-name">{bots[0]?.name || 'Varsayılan'}</span>
      <span data-testid="theme-val">{themeMode}</span>
    </div>
  );
};

const ResilientAppContainer: React.FC = () => {
  const [shouldCrash, setShouldCrash] = useState(false);

  return (
    <div>
      <button data-testid="trigger-crash-btn" onClick={() => setShouldCrash(true)}>
        Simulate Crash
      </button>
      <button data-testid="fix-state-btn" onClick={() => setShouldCrash(false)}>
        Fix State
      </button>
      <ErrorBoundary>
        <ResilientChatView shouldCrash={shouldCrash} />
      </ErrorBoundary>
    </div>
  );
};

describe('Tier 4 Real-World Scenario 3: Corrupted Storage Recovery & Error Boundary Lifecycle', () => {
  it('TC-RW-03: Survives corrupted client storage and recovers cleanly from render crashes', () => {
    // 1. Inject corrupted payloads into multiple storage keys
    mockStorage.setItem('bulutbot_bots', '{"syntax_error_unclosed: [');
    mockStorage.setItem('bulutbot_messages', 'undefined');
    mockStorage.setItem('bulutbot_theme_mode', 'light');

    // 2. Safe store catches invalid JSON and initializes healthy default state
    const { result } = renderHook(() => useBulutStore());
    expect(result.current.bots.length).toBeGreaterThanOrEqual(1);
    expect(result.current.themeMode).toBe('light');

    // 3. Render application wrapped in ErrorBoundary
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ResilientAppContainer />);

    expect(screen.getByTestId('healthy-chat')).toBeInTheDocument();
    expect(screen.getByTestId('bot-active-name')).toBeInTheDocument();

    // 4. Trigger unexpected render crash in child view
    fireEvent.click(screen.getByTestId('trigger-crash-btn'));

    // 5. ErrorBoundary catches exception and displays recovery UI
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Beklenmeyen Bir Hata Oluştu/i);
    expect(screen.getByText(/ChatArea Renderer Crash Simulator/i)).toBeInTheDocument();

    // 6. Fix error condition and click recovery button
    fireEvent.click(screen.getByTestId('fix-state-btn'));
    const tryAgainBtn = screen.getByRole('button', { name: /Tekrar Dene/i });
    fireEvent.click(tryAgainBtn);

    // 7. Component tree recovers cleanly
    expect(screen.getByTestId('healthy-chat')).toBeInTheDocument();
    spy.mockRestore();
  });
});
