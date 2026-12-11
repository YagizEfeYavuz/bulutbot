// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { mockNetwork } from '../harness/mockNetwork';

const require = createRequire(import.meta.url);
const { mcpCall, parseSseMessages, splitCommandLine } = require('../../../electron/mcpClient.cjs');

const TOOLS = [{ name: 'echo', description: 'Echo back', inputSchema: { type: 'object' } }];

function rpcReply(msg: any) {
  if (msg.method === 'initialize') return { jsonrpc: '2.0', id: msg.id, result: { protocolVersion: '2025-03-26', capabilities: {} } };
  if (msg.method === 'tools/list') return { jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } };
  if (msg.method === 'tools/call') {
    return { jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: `echo:${msg.params.arguments.text}` }] } };
  }
  return { jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Method not found' } };
}

describe('Feature 29 (Tier 1): Real MCP client (HTTP + stdio, Electron main process code)', () => {
  let server: http.Server;
  let baseUrl: string;
  let useSse = false;
  const seenHeaders: http.IncomingHttpHeaders[] = [];

  beforeEach(async () => {
    mockNetwork.stop(); // gerçek fetch ile yerel sunucuya bağlan
    useSse = false;
    seenHeaders.length = 0;
    server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        seenHeaders.push(req.headers);
        const msg = JSON.parse(body);
        if (msg.id === undefined) {
          res.writeHead(202).end();
          return;
        }
        const reply = rpcReply(msg);
        const headers: Record<string, string> = { 'Mcp-Session-Id': 'sess-1' };
        if (useSse) {
          res.writeHead(200, { ...headers, 'Content-Type': 'text/event-stream' });
          res.end(`event: message\ndata: ${JSON.stringify(reply)}\n\n`);
        } else {
          res.writeHead(200, { ...headers, 'Content-Type': 'application/json' });
          res.end(JSON.stringify(reply));
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
  });

  afterEach(async () => {
    await new Promise((r) => server.close(r));
  });

  it('TC-F29-01: HTTP transport lists tools and sends auth headers + session id', async () => {
    const res = await mcpCall({ transport: 'http', url: baseUrl, headers: { Authorization: 'Bearer t' } }, 'tools/list', {});
    expect(res.success).toBe(true);
    expect(res.result.tools[0].name).toBe('echo');
    expect(seenHeaders.every((h) => h.authorization === 'Bearer t')).toBe(true);
    expect(seenHeaders[seenHeaders.length - 1]['mcp-session-id']).toBe('sess-1');
  });

  it('TC-F29-02: HTTP transport understands SSE-framed responses', async () => {
    useSse = true;
    const res = await mcpCall({ transport: 'http', url: baseUrl }, 'tools/call', { name: 'echo', arguments: { text: 'hi' } });
    expect(res.success).toBe(true);
    expect(res.result.content[0].text).toBe('echo:hi');
  });

  it('TC-F29-03: stdio transport talks JSON-RPC to a real child process', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-stdio-'));
    const script = path.join(dir, 'server.cjs');
    fs.writeFileSync(
      script,
      `const rl = require('readline').createInterface({ input: process.stdin });
       rl.on('line', (l) => {
         const m = JSON.parse(l);
         if (m.id === undefined) return;
         const r = m.method === 'initialize' ? { capabilities: {} }
           : m.method === 'tools/list' ? { tools: ${JSON.stringify(TOOLS)} }
           : { content: [{ type: 'text', text: 'stdio:' + m.params.arguments.text }] };
         process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: r }) + '\\n');
       });`
    );
    try {
      const server = { transport: 'stdio', command: `node "${script}"` };
      const list = await mcpCall(server, 'tools/list', {});
      expect(list.success).toBe(true);
      expect(list.result.tools).toHaveLength(1);
      const call = await mcpCall(server, 'tools/call', { name: 'echo', arguments: { text: 'x' } });
      expect(call.result.content[0].text).toBe('stdio:x');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('TC-F29-04: failures are reported as failures (bad URL, HTTP 500, unknown transport, bad method)', async () => {
    expect((await mcpCall({ transport: 'http', url: 'ftp://x' }, 'tools/list', {})).success).toBe(false);
    expect((await mcpCall({ transport: 'http', url: 'http://127.0.0.1:1/mcp' }, 'tools/list', {}, 2000)).success).toBe(false);
    expect((await mcpCall({ transport: 'sse', url: baseUrl }, 'tools/list', {})).success).toBe(false);
    expect((await mcpCall({ transport: 'http', url: baseUrl }, 'resources/read', {})).success).toBe(false);
    expect((await mcpCall({ transport: 'stdio', command: 'definitely-not-a-real-binary-xyz' }, 'tools/list', {}, 3000)).success).toBe(false);
  });

  it('TC-F29-05: helper parsers behave', () => {
    expect(parseSseMessages('data: {"a":1}\n\ndata: nope\n\n')).toEqual([{ a: 1 }]);
    expect(splitCommandLine('npx -y "my pkg" \'x y\'')).toEqual(['npx', '-y', 'my pkg', 'x y']);
  });
});
