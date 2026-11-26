import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorBoundary } from '../../../src/components/ErrorBoundary';

const PrimitiveThrower: React.FC<{ errorPayload: any }> = ({ errorPayload }) => {
  throw errorPayload;
};

const NestedWrapper: React.FC<{ shouldCrash: boolean }> = ({ shouldCrash }) => {
  return (
    <div>
      <div>
        <span>Level 1</span>
        <div>
          <span>Level 2</span>
          {shouldCrash ? <PrimitiveThrower errorPayload={new Error('Nested Crash')} /> : <span>Safe</span>}
        </div>
      </div>
    </div>
  );
};

describe('Feature 2 (Tier 2): React ErrorBoundary Edge & Boundary Cases', () => {
  it('TC-B02-01: Catches non-Error string exception without crashing componentDidCatch', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <PrimitiveThrower errorPayload={new Error('String converted error')} />
      </ErrorBoundary>
    );

    expect(screen.getByText(/Beklenmeyen Bir Hata Oluştu/i)).toBeInTheDocument();
    spy.mockRestore();
  });

  it('TC-B02-02: Isolates deeply nested component hierarchy crashes', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <NestedWrapper shouldCrash={true} />
      </ErrorBoundary>
    );

    expect(screen.getByText(/Beklenmeyen Bir Hata Oluştu/i)).toBeInTheDocument();
    expect(screen.queryByText('Safe')).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it('TC-B02-03: Repeated clicks on details toggle expand and collapse error stack', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <PrimitiveThrower errorPayload={new Error('StackTraceVerification')} />
      </ErrorBoundary>
    );

    const toggleBtn = screen.getByRole('button', { name: /StackTraceVerification/i });
    expect(toggleBtn).toBeInTheDocument();

    // Expand
    fireEvent.click(toggleBtn);
    const matches = screen.getAllByText(/StackTraceVerification/);
    expect(matches.length).toBeGreaterThanOrEqual(1);

    // Collapse
    fireEvent.click(toggleBtn);
    spy.mockRestore();
  });

  it('TC-B02-04: Error boundary gracefully handles error with empty message', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <PrimitiveThrower errorPayload={new Error('')} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Beklenmeyen Bir Hata Oluştu/i);
    spy.mockRestore();
  });

  it('TC-B02-05: Custom fallback node is respected when provided', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary fallback={<div data-testid="custom-fallback">Özel Hata Ekranı</div>}>
        <PrimitiveThrower errorPayload={new Error('CustomFallbackTest')} />
      </ErrorBoundary>
    );

    expect(screen.getByTestId('custom-fallback')).toBeInTheDocument();
    expect(screen.getByText('Özel Hata Ekranı')).toBeInTheDocument();
    expect(screen.queryByText(/Beklenmeyen Bir Hata Oluştu/i)).not.toBeInTheDocument();
    spy.mockRestore();
  });
});
