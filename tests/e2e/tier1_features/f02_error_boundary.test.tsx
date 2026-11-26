import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ErrorBoundary } from '../../../src/components/ErrorBoundary';

const CrashingComponent: React.FC<{ shouldThrow: boolean }> = ({ shouldThrow }) => {
  if (shouldThrow) {
    throw new Error('Test simulasyon render hatasi');
  }
  return <div data-testid="healthy-child">Sağlıklı Uygulama İçeriği</div>;
};

const ResettableApp: React.FC = () => {
  const [shouldThrow, setShouldThrow] = useState(true);
  return (
    <div>
      <button data-testid="fix-error-btn" onClick={() => setShouldThrow(false)}>
        Fix Error
      </button>
      <ErrorBoundary>
        <CrashingComponent shouldThrow={shouldThrow} />
      </ErrorBoundary>
    </div>
  );
};

describe('Feature 2 (Tier 1): React ErrorBoundary', () => {
  it('TC-F02-01: Normal application rendering displays children without fallback', () => {
    render(
      <ErrorBoundary>
        <CrashingComponent shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByTestId('healthy-child')).toBeInTheDocument();
    expect(screen.queryByText(/Bir Hata Oluştu/i)).not.toBeInTheDocument();
  });

  it('TC-F02-02: Catches runtime render error and renders fallback UI', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <CrashingComponent shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.queryByTestId('healthy-child')).not.toBeInTheDocument();
    expect(screen.getByText(/Bir Hata Oluştu/i)).toBeInTheDocument();
    spy.mockRestore();
  });

  it('TC-F02-03: Localized error title and description display properly', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <CrashingComponent shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Beklenmeyen Bir Hata Oluştu/i);
    expect(screen.getByText(/Uygulama çalışırken beklenmeyen bir istisna yakalandı/i)).toBeInTheDocument();
    spy.mockRestore();
  });

  it('TC-F02-04: Renders recovery buttons in the error fallback container', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <CrashingComponent shouldThrow={true} />
      </ErrorBoundary>
    );

    const tryAgainBtn = screen.getByRole('button', { name: /Tekrar Dene/i });
    const reloadBtn = screen.getByRole('button', { name: /Uygulamayı Yenile/i });

    expect(tryAgainBtn).toBeInTheDocument();
    expect(reloadBtn).toBeInTheDocument();
    spy.mockRestore();
  });

  it('TC-F02-05: Clicking recovery button resets error state', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<ResettableApp />);

    expect(screen.getByText(/Beklenmeyen Bir Hata Oluştu/i)).toBeInTheDocument();

    // 1. Fix underlying state error in parent
    fireEvent.click(screen.getByTestId('fix-error-btn'));

    // 2. Click "Tekrar Dene" on the ErrorBoundary fallback UI
    const tryAgainBtn = screen.getByRole('button', { name: /Tekrar Dene/i });
    fireEvent.click(tryAgainBtn);

    // 3. Child renders healthy now
    expect(screen.getByTestId('healthy-child')).toBeInTheDocument();
    spy.mockRestore();
  });
});
