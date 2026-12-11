import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ComposioService } from '../../../src/services/composioService';
import { McpService } from '../../../src/services/mcpService';
import { ToolExecutor } from '../../../src/services/toolExecutor';
import { mockIpc } from '../harness/mockIpc';

const require = createRequire(import.meta.url);
const { mcpCall } = require('../../../electron/mcpClient.cjs');

function writeStdioServer(dir: string): string {
  const script = path.join(dir, 'server.cjs');
  fs.writeFileSync(
    script,
    `const rl = require('readline').createInterface({ input: process.stdin });
     rl.on('line', (l) => {
       const m = JSON.parse(l);
       if (m.id === undefined) return;
       const r = m.method === 'initialize' ? { capabilities: {} }
         : m.method === 'tools/list' ? { tools: [{ name: 'echo', description: 'Echo back' }] }
         : { content: [{ type: 'text', text: 'echo:' + m.params.arguments.text }] };
       process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: r }) + '\\n');
     });`
  );
  return script;
}

describe('Feature 30 (Tier 1): McpService & ToolExecutor are honest', () => {
  let dir: string;
  beforeEach(() => {
    localStorage.clear();
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-svc-'));
  });
  afterEach(() => {
    mockIpc.detach();
    localStorage.clear();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('TC-F30-01: McpService.testServer discovers real tools and persists connected status', async () => {
    mockIpc.attach();
    (window as any).bulutbotAPI.mcpCall = (s: any, m: string, p: any) => mcpCall(s, m, p);
    const script = writeStdioServer(dir);
    const added = McpService.addServer({ name: 'Local', transport: 'stdio', command: `node "${script}"`, enabled: true, tools: [] });
    expect(added.status).toBe('disconnected');

    const res = await McpService.testServer(added.id);
    expect(res.success).toBe(true);
    const stored = McpService.getServers().find((s) => s.id === added.id)!;
    expect(stored.status).toBe('connected');
    expect(stored.tools.map((t) => t.name)).toEqual(['echo']);
    expect(McpService.formatPromptInstructions()).toContain('[TOOL:MCP:arac_adi]');

    const tool: any = { id: 't', name: 'echo', params: { text: 'yo' }, status: 'pending' };
    await ToolExecutor.run(tool);
    expect(tool.status).toBe('completed');
    expect(tool.result).toBe('echo:yo');
  });

  it('TC-F30-02: a server that cannot be reached is marked error, not connected', async () => {
    mockIpc.attach();
    (window as any).bulutbotAPI.mcpCall = (s: any, m: string, p: any) => mcpCall(s, m, p, 3000);
    const added = McpService.addServer({ name: 'Broken', transport: 'stdio', command: 'definitely-not-a-binary-xyz', enabled: true, tools: [] });
    const res = await McpService.testServer(added.id);
    expect(res.success).toBe(false);
    expect(McpService.getServers().find((s) => s.id === added.id)!.status).toBe('error');
    expect(McpService.formatPromptInstructions()).toBe('');
  });

  it('TC-F30-03: McpService/ToolExecutor fail loudly without the desktop bridge', async () => {
    const added = McpService.addServer({
      name: 'NoBridge', transport: 'http', url: 'http://127.0.0.1:1/mcp', enabled: true, tools: [{ name: 'echo', description: '' }]
    });
    expect((await McpService.testServer(added.id)).success).toBe(false);

    const tool: any = { id: 't', name: 'echo', params: {}, status: 'pending' };
    await ToolExecutor.run(tool);
    expect(tool.status).toBe('failed');
  });

  it('TC-F30-04: Unknown tool name never reports success', async () => {
    const tool: any = { id: 't', name: 'ghost_tool', params: {}, status: 'pending' };
    await ToolExecutor.run(tool);
    expect(tool.status).toBe('failed');
    expect(tool.result).toContain('bulunamadı');
  });

  it('TC-F30-05: the shipped default Composio entry is disabled and unverified until the user tests it', () => {
    const composio = McpService.getServers().find((s) => s.id === 'composio-mcp')!;
    expect(composio.enabled).toBe(false);
    expect(composio.status).toBe('disconnected');
  });
});

describe('Feature 30b (Tier 1): Composio no longer fakes success', () => {
  const realFetch = global.fetch;
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('TC-F30-06: executeAction returns failure on HTTP error and on network error', async () => {
    ComposioService.setApiKey('comp_' + 'x'.repeat(30));
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => 'boom' }) as any;
    const httpFail = await ComposioService.executeAction('GMAIL_SEND_EMAIL', {});
    expect(httpFail.success).toBe(false);
    expect(httpFail.error).toContain('500');

    global.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;
    const netFail = await ComposioService.executeAction('GMAIL_SEND_EMAIL', {});
    expect(netFail.success).toBe(false);
    expect(netFail.error).toContain('offline');
  });

  it('TC-F30-07: testConnection rejects long-but-invalid keys instead of format-guessing', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401, statusText: 'Unauthorized' }) as any;
    const res = await ComposioService.testConnection('comp_' + 'x'.repeat(50));
    expect(res.success).toBe(false);

    global.fetch = vi.fn().mockRejectedValue(new Error('offline')) as any;
    const net = await ComposioService.testConnection('a'.repeat(40));
    expect(net.success).toBe(false);
  });

  it('TC-F30-08: executeAction succeeds only when the API succeeds', async () => {
    ComposioService.setApiKey('k');
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: 1 }) }) as any;
    const ok = await ComposioService.executeAction('X', {});
    expect(ok).toEqual({ success: true, result: { data: 1 } });
  });
});
