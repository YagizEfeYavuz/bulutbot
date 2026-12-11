// Minimal Model Context Protocol (MCP) istemcisi.
// Her çağrı kısa ömürlü bir oturum açar: initialize -> notifications/initialized -> istek.
// HTTP taşıma katmanı "Streamable HTTP" (tek POST uç noktası, JSON veya SSE yanıtı) kullanır.
// stdio taşıma katmanı alt süreç başlatıp satır bazlı JSON-RPC konuşur.
const { spawn } = require('child_process');

const PROTOCOL_VERSION = '2025-03-26';
const CLIENT_INFO = { name: 'BulutBot', version: '1.0.0' };
const ALLOWED_METHODS = new Set(['tools/list', 'tools/call']);
const DEFAULT_TIMEOUT_MS = 30000;

function parseSseMessages(text) {
  const messages = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
    if (!data) continue;
    try {
      messages.push(JSON.parse(data));
    } catch {
      // Geçersiz olay bloğunu atla
    }
  }
  return messages;
}

function unwrapResponse(message) {
  if (message.error) {
    throw new Error(message.error.message || JSON.stringify(message.error));
  }
  return message.result;
}

async function httpPost(server, body, sessionId, timeoutMs) {
  const res = await fetch(server.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...(sessionId ? { 'Mcp-Session-Id': sessionId } : {}),
      ...(server.headers || {})
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw new Error(`HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
  }

  const newSessionId = res.headers.get('mcp-session-id') || sessionId;
  if (body.id === undefined) {
    return { sessionId: newSessionId };
  }

  const raw = await res.text();
  const contentType = res.headers.get('content-type') || '';
  const messages = contentType.includes('text/event-stream') ? parseSseMessages(raw) : [JSON.parse(raw)];
  const reply = messages.flat().find((m) => m && m.id === body.id);
  if (!reply) throw new Error('MCP sunucusu beklenen yanıtı döndürmedi.');
  return { sessionId: newSessionId, result: unwrapResponse(reply) };
}

async function callOverHttp(server, method, params, timeoutMs) {
  if (!server.url || !/^https?:\/\//i.test(server.url)) {
    throw new Error('Geçerli bir http(s) URL gerekli.');
  }
  const init = await httpPost(
    server,
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: PROTOCOL_VERSION, capabilities: {}, clientInfo: CLIENT_INFO }
    },
    null,
    timeoutMs
  );
  await httpPost(server, { jsonrpc: '2.0', method: 'notifications/initialized' }, init.sessionId, timeoutMs);
  const out = await httpPost(server, { jsonrpc: '2.0', id: 2, method, params }, init.sessionId, timeoutMs);
  return out.result;
}

function splitCommandLine(line) {
  const parts = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(line))) parts.push(m[1] ?? m[2] ?? m[3]);
  return parts;
}

function callOverStdio(server, method, params, timeoutMs) {
  return new Promise((resolve, reject) => {
    const tokens = splitCommandLine(server.command || '');
    if (tokens.length === 0) {
      reject(new Error('stdio için bir komut gerekli.'));
      return;
    }
    const [cmd, ...inlineArgs] = tokens;
    const args = [...inlineArgs, ...(Array.isArray(server.args) ? server.args : [])];

    const child = spawn(cmd, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
      env: { ...process.env, ...(server.env || {}) }
    });

    let settled = false;
    let stdoutBuf = '';
    let stderrBuf = '';

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.kill();
      if (err) reject(err);
      else resolve(value);
    };

    const timer = setTimeout(
      () => finish(new Error(`MCP sunucusu ${Math.round(timeoutMs / 1000)} sn içinde yanıt vermedi.`)),
      timeoutMs
    );

    const send = (msg) => child.stdin.write(JSON.stringify(msg) + '\n');

    child.on('error', (err) => finish(new Error(`Süreç başlatılamadı: ${err.message}`)));
    child.on('close', (code) => {
      finish(new Error(stderrBuf.trim().slice(0, 300) || `MCP süreci beklenmedik şekilde kapandı (kod ${code}).`));
    });
    child.stderr.on('data', (chunk) => {
      stderrBuf = (stderrBuf + chunk.toString()).slice(-2000);
    });
    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString();
      let nl;
      while ((nl = stdoutBuf.indexOf('\n')) >= 0) {
        const line = stdoutBuf.slice(0, nl).trim();
        stdoutBuf = stdoutBuf.slice(nl + 1);
        if (!line.startsWith('{')) continue;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          continue;
        }
        if (msg.id === 1) {
          try {
            unwrapResponse(msg);
          } catch (err) {
            finish(err);
            return;
          }
          send({ jsonrpc: '2.0', method: 'notifications/initialized' });
          send({ jsonrpc: '2.0', id: 2, method, params });
        } else if (msg.id === 2) {
          try {
            finish(null, unwrapResponse(msg));
          } catch (err) {
            finish(err);
          }
          return;
        }
      }
    });

    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: PROTOCOL_VERSION, capabilities: {}, clientInfo: CLIENT_INFO }
    });
  });
}

/**
 * @param {{transport: string, url?: string, command?: string, args?: string[], headers?: Record<string,string>, env?: Record<string,string>}} server
 * @param {'tools/list'|'tools/call'} method
 */
async function mcpCall(server, method, params = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  if (!server || typeof server !== 'object') {
    return { success: false, error: 'Geçersiz MCP sunucu yapılandırması.' };
  }
  if (!ALLOWED_METHODS.has(method)) {
    return { success: false, error: `Desteklenmeyen MCP yöntemi: ${method}` };
  }
  try {
    if (server.transport === 'stdio') {
      return { success: true, result: await callOverStdio(server, method, params, timeoutMs) };
    }
    if (server.transport === 'http') {
      return { success: true, result: await callOverHttp(server, method, params, timeoutMs) };
    }
    return { success: false, error: `"${server.transport}" taşıma katmanı desteklenmiyor (http veya stdio kullanın).` };
  } catch (err) {
    return { success: false, error: err && err.message ? err.message : String(err) };
  }
}

module.exports = { mcpCall, parseSseMessages, splitCommandLine };
