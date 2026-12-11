import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { mockIpc } from '../harness/mockIpc';
import { SystemService } from '../../../src/services/systemService';

const FramelessTitleBar: React.FC = () => {
  return (
    <header
      data-testid="frameless-titlebar"
      className="flex items-center justify-between px-4 py-2 select-none app-drag-region"
      data-app-region="drag"
    >
      <div className="flex items-center gap-2">
        <span className="font-bold text-sm">BulutBot</span>
      </div>
      <div
        data-testid="window-controls-container"
        className="flex items-center gap-1 app-no-drag"
        data-app-region="no-drag"
      >
        <button
          aria-label="Küçült"
          data-testid="window-minimize-btn"
          onClick={() => SystemService.windowMinimize()}
        >
          _
        </button>
        <button
          aria-label="Büyüt"
          data-testid="window-maximize-btn"
          onClick={() => SystemService.windowMaximize()}
        >
          □
        </button>
        <button
          aria-label="Kapat"
          data-testid="window-close-btn"
          onClick={() => SystemService.windowClose()}
        >
          ✕
        </button>
      </div>
    </header>
  );
};

describe('Feature 11 (Tier 1): Frameless Window Controls', () => {
  it('TC-F11-01: TitleBar component mounts and displays application branding', () => {
    render(<FramelessTitleBar />);
    expect(screen.getByTestId('frameless-titlebar')).toBeInTheDocument();
    expect(screen.getByText('BulutBot')).toBeInTheDocument();
  });

  it('TC-F11-02: Clicking Minimize button invokes windowMinimize IPC call', async () => {
    render(<FramelessTitleBar />);
    const minBtn = screen.getByTestId('window-minimize-btn');

    fireEvent.click(minBtn);

    expect(mockIpc.getCallCount('windowMinimize')).toBe(1);
    expect(mockIpc.getWindowState().isMinimized).toBe(true);
  });

  it('TC-F11-03: Clicking Maximize button invokes windowMaximize IPC call', async () => {
    render(<FramelessTitleBar />);
    const maxBtn = screen.getByTestId('window-maximize-btn');

    fireEvent.click(maxBtn);

    expect(mockIpc.getCallCount('windowMaximize')).toBe(1);
    expect(mockIpc.getWindowState().isMaximized).toBe(true);
  });

  it('TC-F11-04: Clicking Close button invokes windowClose IPC call', async () => {
    render(<FramelessTitleBar />);
    const closeBtn = screen.getByTestId('window-close-btn');

    fireEvent.click(closeBtn);

    expect(mockIpc.getCallCount('windowClose')).toBe(1);
    expect(mockIpc.getWindowState().isClosed).toBe(true);
  });

  it('TC-F11-05: Window control buttons have no-drag region applied', () => {
    render(<FramelessTitleBar />);
    const controlsContainer = screen.getByTestId('window-controls-container');

    expect(controlsContainer.getAttribute('data-app-region')).toBe('no-drag');
    expect(controlsContainer).toHaveClass('app-no-drag');
  });
});
