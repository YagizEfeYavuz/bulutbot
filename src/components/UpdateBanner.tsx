import React, { useEffect, useState } from 'react';
import { Download, RotateCcw, X } from 'lucide-react';
import { UpdateStatusPayload } from '../types';
import { useTranslation } from '../i18n/I18nContext';

/**
 * Ana süreç yeni sürüm bulduğunda (açılıştaki otomatik denetim dahil) ekranın köşesinde görünen bildirim.
 * İndirme kullanıcı onayıyla başlar; indirme bitince "Yeniden Başlat ve Kur" sessiz kurulumu tetikler.
 */
export const UpdateBanner: React.FC = () => {
  const { t } = useTranslation();
  const [status, setStatus] = useState<UpdateStatusPayload | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);

  const api = typeof window !== 'undefined' ? window.bulutbotAPI : undefined;

  useEffect(() => {
    if (!api?.onUpdateStatus) return;
    return api.onUpdateStatus((payload) => setStatus(payload));
  }, [api]);

  if (!status || !['available', 'downloading', 'downloaded'].includes(status.status)) return null;
  if (status.version && status.version === dismissedVersion && status.status === 'available') return null;

  const download = async () => {
    setStatus((prev) => (prev ? { ...prev, status: 'downloading', percent: 0 } : prev));
    const res = await api?.downloadUpdate?.();
    if (res && !res.success) setStatus({ status: 'error', message: res.message });
  };

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-[60] w-80 rounded-2xl border border-blue-500/30 bg-[#12131c] shadow-2xl p-3 text-xs text-neutral-100 animate-in fade-in"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-2 flex-1">
          {status.status === 'available' && (
            <>
              <p className="font-semibold text-blue-300">{t('settings.updateAvailable', { version: status.version || '' })}</p>
              <button
                type="button"
                onClick={download}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('settings.downloadUpdate')}</span>
              </button>
            </>
          )}
          {status.status === 'downloading' && (
            <>
              <p className="font-semibold">{t('settings.downloadingUpdate', { percent: String(status.percent || 0) })}</p>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-blue-500 transition-all" style={{ width: `${status.percent || 0}%` }} />
              </div>
            </>
          )}
          {status.status === 'downloaded' && (
            <>
              <p className="font-semibold text-emerald-300">{t('settings.updateReady', { version: status.version || '' })}</p>
              <button
                type="button"
                onClick={() => api?.installUpdate?.()}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('settings.installUpdate')}</span>
              </button>
            </>
          )}
        </div>
        {status.status === 'available' && (
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={() => setDismissedVersion(status.version || '')}
            className="p-1 text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
