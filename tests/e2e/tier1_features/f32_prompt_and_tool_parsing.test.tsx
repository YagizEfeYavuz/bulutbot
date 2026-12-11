import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ApiService } from '../../../src/services/apiService';
import { McpService } from '../../../src/services/mcpService';
import { buildSystemPromptSection } from '../../../src/services/promptBuilder';
import { I18nProvider } from '../../../src/i18n/I18nContext';
import { McpServersSection } from '../../../src/components/settings/McpServersSection';

const detect = (text: string) => (ApiService as any).detectToolRequests(text);

const ctx = {
  botName: 'Bulut', userName: 'Yağız', platformName: 'Linux', platformDesc: 'Linux (6.1, x64)',
  osHostname: 'box', isWindows: false, isFullAccess: false
};

describe('Feature 32 (Tier 1): system prompt section', () => {
  it('TC-F32-01: reflects access mode and host OS, with shell-appropriate examples', () => {
    const linux = buildSystemPromptSection(ctx);
    expect(linux).toContain('İZİNLİ (Kullanıcı Onayı Gerekir)');
    expect(linux).toContain('[TOOL:RUN] uname -a');
    expect(linux).not.toContain('PowerShell');

    const win = buildSystemPromptSection({ ...ctx, isWindows: true, isFullAccess: true, platformName: 'Windows' });
    expect(win).toContain('HER ŞEYE ERİŞİMLİ');
    expect(win).toContain('[TOOL:RUN] systeminfo');
  });

  it('TC-F32-02: no longer claims access to plugins/MCP tools the app does not provide', () => {
    const p = buildSystemPromptSection(ctx);
    expect(p).not.toMatch(/Antigravity ortamında kurulu tüm pluginlere/);
    expect(p).not.toMatch(/ANTIGRAVITY PLUG/);
  });
});

describe('Feature 32b (Tier 1): tool-call parsing from model output', () => {
  it('TC-F32-03: [TOOL:RUN] yields a pending run_command, backticks stripped', () => {
    const calls = detect('Bakalım:\n[TOOL:RUN] `ls -la`\nbitti');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ name: 'run_command', params: { command: 'ls -la' }, status: 'pending' });
  });

  it('TC-F32-04: [TOOL:MCP:name] parses nested-brace JSON args and flags invalid JSON as failed', () => {
    const ok = detect('[TOOL:MCP:db_query] {"sql": "select 1", "opts": {"limit": 5}}');
    expect(ok[0]).toMatchObject({ name: 'db_query', status: 'pending', params: { sql: 'select 1', opts: { limit: 5 } } });

    const bad = detect('[TOOL:MCP:db_query] {"sql": oops}');
    expect(bad[0].status).toBe('failed');
    expect(bad[0].result).toContain('Geçersiz JSON');
  });

  it('TC-F32-05: the removed GitHub/Mail pseudo-tools are no longer parsed', () => {
    expect(detect('[TOOL:MAIL] {"to":"a@b.c","subject":"x","body":"y"}')).toEqual([]);
    expect(detect('[TOOL:GITHUB] {"action":"list_repos"}')).toEqual([]);
  });

  it('TC-F32-06: [TOOL:REMEMBER] with nested braces in content is captured completely', () => {
    const calls = detect('[TOOL:REMEMBER] {"key":"cfg","content":"{\\"a\\":1}"}');
    expect(calls).toHaveLength(1);
    expect(calls[0].params.content).toBe('{"a":1}');
  });
});

describe('Feature 32c (Tier 1): MCP settings section shows real status', () => {
  beforeEach(() => localStorage.clear());

  it('TC-F32-07: a failed verification renders the error, marks the server as error, and never says connected', async () => {
    const added = McpService.addServer({ name: 'Kırık', transport: 'http', url: 'http://127.0.0.1:1/mcp', enabled: true, tools: [] });
    let servers = McpService.getServers();
    const onChanged = () => { servers = McpService.getServers(); rerender(ui()); };
    const ui = () => (
      <I18nProvider>
        <McpServersSection isLight={false} servers={servers} onServersChanged={onChanged} />
      </I18nProvider>
    );
    const { rerender } = render(ui());

    expect(screen.getAllByText('doğrulanmadı').length).toBeGreaterThan(0);
    const row = screen.getByText('Kırık').closest('div[class*="rounded-xl"]') as HTMLElement;
    fireEvent.click(row.querySelector('button')!); // "Doğrula"

    await waitFor(() => expect(screen.getByText(/yalnızca masaüstü/)).toBeInTheDocument());
    expect(McpService.getServers().find((s) => s.id === added.id)!.status).not.toBe('connected');
  });
});
