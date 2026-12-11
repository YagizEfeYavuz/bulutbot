import React, { useState } from 'react';
import { Check, Plus, Power, Server, Trash2 } from 'lucide-react';
import { McpService, McpServerConfig, COMPOSIO_SERVER_ID } from '../../services/mcpService';
import { useTranslation } from '../../i18n/I18nContext';

interface McpServersSectionProps {
  isLight: boolean;
  servers: McpServerConfig[];
  /** Yapılandırma değiştiğinde (ekle/sil/aç-kapat/doğrula) üst bileşen listeyi yeniden okur. */
  onServersChanged: () => void;
}

export const McpServersSection: React.FC<McpServersSectionProps> = ({ isLight, servers: mcpServers, onServersChanged }) => {
  const { t } = useTranslation();
  const [testingMcpId, setTestingMcpId] = useState<string | null>(null);
  const [mcpTestMsg, setMcpTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showAddMcpForm, setShowAddMcpForm] = useState(false);
  const [newMcpName, setNewMcpName] = useState('');
  const [newMcpTransport, setNewMcpTransport] = useState<'stdio' | 'http'>('http');
  const [newMcpTarget, setNewMcpTarget] = useState('');
  const [newMcpAuth, setNewMcpAuth] = useState('');

  const handleToggleMcp = (id: string) => {
    McpService.toggleServer(id);
    onServersChanged();
  };

  const handleAddMcpServer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMcpName.trim()) return;
    const target = newMcpTarget.trim();
    const auth = newMcpAuth.trim();
    McpService.addServer({
      name: newMcpName.trim(),
      transport: newMcpTransport,
      url: newMcpTransport === 'http' ? target : undefined,
      command: newMcpTransport === 'stdio' ? target : undefined,
      headers: newMcpTransport === 'http' && auth ? { Authorization: auth } : undefined,
      enabled: true,
      tools: []
    });

    onServersChanged();
    setNewMcpName('');
    setNewMcpTarget('');
    setNewMcpAuth('');
    setShowAddMcpForm(false);
  };

  const handleDeleteMcpServer = (id: string) => {
    McpService.deleteServer(id);
    onServersChanged();
  };

  const handleTestMcp = async (id: string) => {
    setTestingMcpId(id);
    setMcpTestMsg(null);
    const res = await McpService.testServer(id);
    setTestingMcpId(null);
    setMcpTestMsg({ ok: res.success, text: res.message });
    onServersChanged();
    setTimeout(() => setMcpTestMsg(null), 6000);
  };

  return (
  <div
    className={`p-4 rounded-2xl border space-y-3 ${
      isLight ? 'bg-neutral-50 border-neutral-200' : 'bg-[#161722] border-white/[0.06]'
    }`}
  >
    <div className="flex items-center justify-between">
      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
        <Server className="w-3.5 h-3.5 text-blue-400" />
        <span>{t('settings.mcpTitle')}</span>
      </span>
      <button
        type="button"
        onClick={() => setShowAddMcpForm(!showAddMcpForm)}
        className="px-2.5 py-1 text-xs bg-blue-600 hover:bg-blue-500 text-white rounded-lg flex items-center gap-1 font-semibold transition-colors cursor-pointer"
      >
        <Plus className="w-3 h-3" />
        <span>MCP Ekle</span>
      </button>
    </div>

    {showAddMcpForm && (
      <form onSubmit={handleAddMcpServer} className="p-3 rounded-xl bg-black/40 border border-blue-500/30 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            required
            value={newMcpName}
            onChange={(e) => setNewMcpName(e.target.value)}
            placeholder="Sunucu Adı (Örn: Postgres MCP)"
            className="w-full bg-[#121218] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
          />
          <select
            value={newMcpTransport}
            onChange={(e) => setNewMcpTransport(e.target.value as any)}
            className="w-full bg-[#121218] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white outline-none"
          >
            <option value="http">HTTP (Streamable)</option>
            <option value="stdio">stdio (Yerel Komut)</option>
          </select>
        </div>
        <input
          type="text"
          required
          value={newMcpTarget}
          onChange={(e) => setNewMcpTarget(e.target.value)}
          placeholder={newMcpTransport === 'stdio' ? "Komut (Örn: npx -y @modelcontextprotocol/server-filesystem /tmp)" : "URL (Örn: http://localhost:8000/mcp)"}
          className="w-full bg-[#121218] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none font-mono"
        />
        {newMcpTransport === 'http' && (
          <input
            type="password"
            value={newMcpAuth}
            onChange={(e) => setNewMcpAuth(e.target.value)}
            placeholder="Authorization başlığı (opsiyonel, Örn: Bearer abc123)"
            className="w-full bg-[#121218] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none font-mono"
          />
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowAddMcpForm(false)}
            className="px-2.5 py-1 text-xs text-neutral-400 hover:text-white"
          >
            {t('settings.cancel')}
          </button>
          <button
            type="submit"
            className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold"
          >
            {t('settings.save')}
          </button>
        </div>
      </form>
    )}

    <div className="space-y-2">
      {mcpServers.map((server) => (
        <div
          key={server.id}
          className="p-3 rounded-xl bg-black/20 border border-white/[0.06] flex items-center justify-between gap-3"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white truncate">{server.name}</span>
              <span className="text-[9px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded font-mono uppercase">
                {server.transport}
              </span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded font-mono uppercase ${
                  server.status === 'connected'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : server.status === 'error'
                    ? 'bg-red-500/20 text-red-400'
                    : 'bg-neutral-500/20 text-neutral-400'
                }`}
                title={server.lastError}
              >
                {server.status === 'connected' ? 'doğrulandı' : server.status === 'error' ? 'hata' : 'doğrulanmadı'}
              </span>
            </div>
            <div className="text-[10px] text-neutral-400 truncate mt-0.5 font-mono">
              {server.url || server.command}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleTestMcp(server.id)}
              disabled={testingMcpId === server.id}
              className="px-2.5 py-1 text-[11px] bg-white/[0.05] hover:bg-white/[0.1] text-neutral-200 rounded-lg cursor-pointer"
            >
              {testingMcpId === server.id ? t('settings.testing') : t('settings.verify')}
            </button>
            <button
              type="button"
              onClick={() => handleToggleMcp(server.id)}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                server.enabled
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-neutral-800 text-neutral-400 border-white/[0.08]'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
            </button>
            {server.id !== 'composio-mcp' && (
              <button
                type="button"
                onClick={() => handleDeleteMcpServer(server.id)}
                className="p-1.5 text-neutral-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                title={t('common.delete')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>

    {mcpTestMsg && (
      <div
        className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
          mcpTestMsg.ok
            ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
            : 'bg-red-500/10 border-red-500/30 text-red-300'
        }`}
      >
        <Check className="w-3.5 h-3.5 shrink-0" />
        <span>{mcpTestMsg.text}</span>
      </div>
    )}
  </div>
  );
};
