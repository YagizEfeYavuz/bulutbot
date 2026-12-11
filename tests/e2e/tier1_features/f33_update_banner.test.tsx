import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { I18nProvider } from '../../../src/i18n/I18nContext';
import { UpdateBanner } from '../../../src/components/UpdateBanner';

describe('Feature 33 (Tier 1): in-app update banner', () => {
  afterEach(() => {
    (window as any).bulutbotAPI.onUpdateStatus = undefined;
  });

  function mount() {
    let push: (p: any) => void = () => {};
    const downloadUpdate = vi.fn().mockResolvedValue({ success: true });
    const installUpdate = vi.fn().mockResolvedValue({ success: true });
    Object.assign((window as any).bulutbotAPI, {
      downloadUpdate,
      installUpdate,
      onUpdateStatus: (cb: any) => {
        push = cb;
        return () => {};
      }
    });
    render(
      <I18nProvider>
        <UpdateBanner />
      </I18nProvider>
    );
    return { push: (p: any) => act(() => push(p)), downloadUpdate, installUpdate };
  }

  it('TC-F33-01: stays hidden until the main process reports an update', () => {
    const { push } = mount();
    expect(screen.queryByRole('status')).toBeNull();
    push({ status: 'checking' });
    push({ status: 'up-to-date', version: '1.0.0' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('TC-F33-02: available -> download -> progress -> install, calling the real bridge methods', async () => {
    const { push, downloadUpdate, installUpdate } = mount();
    push({ status: 'available', version: '1.2.0' });
    expect(screen.getByRole('status')).toHaveTextContent('1.2.0');

    fireEvent.click(screen.getByRole('button', { name: /Güncellemeyi İndir|Download Update/i }));
    await waitFor(() => expect(downloadUpdate).toHaveBeenCalledTimes(1));

    push({ status: 'downloading', version: '1.2.0', percent: 55 });
    expect(screen.getByRole('status')).toHaveTextContent('55');

    push({ status: 'downloaded', version: '1.2.0' });
    fireEvent.click(screen.getByRole('button', { name: /Yeniden Başlat ve Kur|Restart & Install/i }));
    expect(installUpdate).toHaveBeenCalledTimes(1);
  });

  it('TC-F33-03: dismissing an "available" notice hides it for that version only', () => {
    const { push } = mount();
    push({ status: 'available', version: '1.2.0' });
    fireEvent.click(screen.getByRole('button', { name: /Kapat|Close/i }));
    expect(screen.queryByRole('status')).toBeNull();
    push({ status: 'available', version: '1.3.0' });
    expect(screen.getByRole('status')).toHaveTextContent('1.3.0');
  });
});
