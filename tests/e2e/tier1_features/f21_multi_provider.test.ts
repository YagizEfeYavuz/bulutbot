import { describe, it, expect, vi, afterEach } from 'vitest';
import { ApiService } from '../../../src/services/apiService';
import { ApiKeyConfig } from '../../../src/types';

describe('Feature 21 (Tier 1): Multi-Provider Support (Anthropic & LM Studio)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('TC-F21-01: callAnthropic formats Messages API payload with headers and merges consecutive turns', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        content: [{ type: 'text', text: 'Merhaba Claude yanıtı' }]
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await ApiService.callAnthropic(
      'sk-ant-test',
      'claude-3-7-sonnet-latest',
      'Sistem talimatı',
      [
        { role: 'user', content: 'İlk soru' },
        { role: 'user', content: 'Devam sorusu' },
        { role: 'assistant', content: 'İlk cevap' }
      ],
      'Yeni soru'
    );

    expect(res.text).toBe('Merhaba Claude yanıtı');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init.headers['x-api-key']).toBe('sk-ant-test');
    expect(init.headers['anthropic-version']).toBe('2023-06-01');
    const body = JSON.parse(init.body);
    expect(body.system).toBe('Sistem talimatı');
    expect(body.messages).toEqual([
      { role: 'user', content: 'İlk soru\n\nDevam sorusu' },
      { role: 'assistant', content: 'İlk cevap' },
      { role: 'user', content: 'Yeni soru' }
    ]);
  });

  it('TC-F21-02: fetchAnthropicModels returns parsed models from Anthropic endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{ id: 'claude-3-7-sonnet-latest', display_name: 'Claude 3.7 Sonnet' }]
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const models = await ApiService.fetchProviderModels('anthropic', 'sk-ant-test');
    expect(models).toHaveLength(1);
    expect(models[0].id).toBe('claude-3-7-sonnet-latest');
  });

  it('TC-F21-03: callProvider routes lmstudio to local OpenAI-compatible endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'LM Studio yanıtı' } }]
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const keyConfig: ApiKeyConfig = {
      id: 'k-lm',
      name: 'LM Studio',
      provider: 'lmstudio',
      key: 'lm-studio',
      endpoint: 'http://localhost:1234/v1',
      createdAt: Date.now()
    };

    const res = await ApiService.callProvider(keyConfig, 'qwen2.5-coder', 'Sys', [], 'Selam');
    expect(res.text).toBe('LM Studio yanıtı');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:1234/v1/chat/completions');
    expect(JSON.parse(init.body).model).toBe('qwen2.5-coder');
  });

  it('TC-F21-04: fetchLMStudioModels handles unreachable local server with clear message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
    await expect(ApiService.fetchLMStudioModels('http://localhost:1234/v1')).rejects.toThrow(/LM Studio/);
  });

  it('TC-F21-05: callGemini streams SSE chunks incrementally via onChunk', async () => {
    const encoder = new TextEncoder();
    const sseBody = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode('data: {"candidates":[{"content":{"parts":[{"text":"Merhaba "}]}}]}\n\n')
        );
        controller.enqueue(
          encoder.encode('data: {"candidates":[{"content":{"parts":[{"text":"dünya!"}]}}]}\n\n')
        );
        controller.close();
      }
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(sseBody, {
        status: 200,
        headers: { 'content-type': 'text/event-stream' }
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const chunks: string[] = [];
    const res = await ApiService.callGemini(
      'gem-key',
      'gemini-3.8-flash',
      'Sys',
      [],
      'Selam',
      undefined,
      { onChunk: (delta) => chunks.push(delta) }
    );

    expect(fetchMock.mock.calls[0][0]).toContain(':streamGenerateContent?alt=sse');
    expect(chunks).toEqual(['Merhaba ', 'dünya!']);
    expect(res.text).toBe('Merhaba dünya!');
  });

  it('TC-F21-06: callOpenAICompatible and callAnthropic stream SSE deltas when onChunk is provided', async () => {
    const encoder = new TextEncoder();
    const openaiStream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"Kod "}}]}\n\n'));
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"hazır."}}]}\n\n'));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      }
    });
    const anthropicStream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Claude "}}\n\n')
        );
        controller.enqueue(
          encoder.encode('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"akışı"}}\n\n')
        );
        controller.close();
      }
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(openaiStream, { status: 200, headers: { 'content-type': 'text/event-stream' } })
      )
      .mockResolvedValueOnce(
        new Response(anthropicStream, { status: 200, headers: { 'content-type': 'text/event-stream' } })
      );
    vi.stubGlobal('fetch', fetchMock);

    const openaiChunks: string[] = [];
    const openaiRes = await ApiService.callOpenAICompatible(
      'sk-test',
      'https://api.openai.com/v1/chat/completions',
      'gpt-4o-mini',
      'Sys',
      [],
      'Test',
      undefined,
      { onChunk: (d) => openaiChunks.push(d) }
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).stream).toBe(true);
    expect(openaiChunks).toEqual(['Kod ', 'hazır.']);
    expect(openaiRes.text).toBe('Kod hazır.');

    const anthChunks: string[] = [];
    const anthRes = await ApiService.callAnthropic(
      'sk-ant',
      'claude-3-7-sonnet-latest',
      'Sys',
      [],
      'Test',
      undefined,
      { onChunk: (d) => anthChunks.push(d) }
    );
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).stream).toBe(true);
    expect(anthChunks).toEqual(['Claude ', 'akışı']);
    expect(anthRes.text).toBe('Claude akışı');
  });
});
