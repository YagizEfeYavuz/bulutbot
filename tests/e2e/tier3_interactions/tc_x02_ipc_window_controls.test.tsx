import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { mockIpc } from '../harness/mockIpc';
import { SystemService } from '../../../src/services/systemService';

const WindowHeaderBar: React.FC = () => {
  return (
    <header className="flex justify-between p-2 select-none" data-app-region="drag">
      <span>BulutBot Control Bar</span>
      <div data-app-region="no-drag">
        <button data-testid="x-min" onClick={() => SystemService.windowMinimize()}>Min</button>
        <button data-testid="x-max" onClick={() => SystemService.windowMaximize()}>Max</button>
        <button data-testid="x-close" onClick={() => SystemService.windowClose()}>Close</button>
      </div>
    </header>
  );
};

describe('Tier 3 Interaction TC-X02: F04 (IPC Window APIs) + F11 (Frameless Window Controls)', () => {
  it('TC-X02: Control button interactions dispatch over IPC bridge and mutate window state', async () => {
    render(<WindowHeaderBar />);

    expect(mockIpc.getWindowState().isMinimized).toBe(false);
    expect(mockIpc.getWindowState().isMaximized).toBe(false);
    expect(mockIpc.getWindowState().isClosed).toBe(false);

    fireEvent.click(screen.getByTestId('x-min'));
    expect(mockIpc.getWindowState().isMinimized).toBe(true);

    fireEvent.click(screen.getByTestId('x-max'));
    expect(mockIpc.getWindowState().isMaximized).toBe(true);

    fireEvent.click(screen.getByTestId('x-close'));
    expect(mockIpc.getWindowState().isClosed).toBe(true);

    expect(mockIpc.getCallCount('windowMinimize')).toBe(1);
    expect(mockIpc.getCallCount('windowMaximize')).toBe(1);
    expect(mockIpc.getCallCount('windowClose')).toBe(1);
  });
});
