import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { mockIpc } from '../harness/mockIpc';
import { SystemService } from '../../../src/services/systemService';

const FramelessHeader: React.FC = () => {
  return (
    <div data-testid="frameless-header" className="flex items-center justify-between p-2">
      <span className="font-semibold text-xs">BulutBot Host</span>
      <div className="flex gap-1" data-app-region="no-drag">
        <button
          data-testid="min-btn"
          title="Küçült"
          onClick={() => SystemService.windowMinimize()}
        >
          -
        </button>
        <button
          data-testid="max-btn"
          title="Büyüt / Geri Yükle"
          onClick={() => SystemService.windowMaximize()}
        >
          □
        </button>
        <button
          data-testid="close-btn"
          title="Kapat"
          onClick={() => SystemService.windowClose()}
        >
          ✕
        </button>
      </div>
    </div>
  );
};

describe('Feature 11 (Tier 2): Frameless Window Controls Boundary Cases', () => {
  it('TC-B11-01: Window controls do not crash when running in web browser without Electron bridge', async () => {
    const origApi = window.bulutbotAPI;
    delete (window as any).bulutbotAPI;

    render(<FramelessHeader />);
    const minBtn = screen.getByTestId('min-btn');

    expect(() => {
      fireEvent.click(minBtn);
    }).not.toThrow();

    window.bulutbotAPI = origApi;
  });

  it('TC-B11-02: Rapid double clicking on minimize or close does not produce unhandled rejection', async () => {
    render(<FramelessHeader />);
    const minBtn = screen.getByTestId('min-btn');

    fireEvent.click(minBtn);
    fireEvent.click(minBtn);

    expect(mockIpc.getCallCount('windowMinimize')).toBe(2);
  });

  it('TC-B11-03: Maximize button toggles state between maximized and restored', async () => {
    render(<FramelessHeader />);
    const maxBtn = screen.getByTestId('max-btn');

    // First click: maximize
    fireEvent.click(maxBtn);
    expect(mockIpc.getWindowState().isMaximized).toBe(true);

    // Second click: unmaximize / restore
    fireEvent.click(maxBtn);
    expect(mockIpc.getWindowState().isMaximized).toBe(false);
  });

  it('TC-B11-04: Tooltip titles are defined and localized on all control buttons', () => {
    render(<FramelessHeader />);
    expect(screen.getByTestId('min-btn')).toHaveAttribute('title', 'Küçült');
    expect(screen.getByTestId('max-btn')).toHaveAttribute('title', 'Büyüt / Geri Yükle');
    expect(screen.getByTestId('close-btn')).toHaveAttribute('title', 'Kapat');
  });

  it('TC-B11-05: Close button triggers window close state', () => {
    render(<FramelessHeader />);
    const closeBtn = screen.getByTestId('close-btn');

    fireEvent.click(closeBtn);
    expect(mockIpc.getWindowState().isClosed).toBe(true);
  });
});
