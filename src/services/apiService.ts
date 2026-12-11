import { ApiKeyConfig, ApiProvider, Bot, EffortLevel, ToolCall, AgyUsageGroup } from '../types';
import { CustomToolService } from './customToolService';

export interface ChatMessageParam {
  role: 'user' | 'assistant' | 'system';
  content: string;
  name?: string;
}

export interface StreamOptions {
  onChunk?: (delta: string, fullText: string) => void;
  signal?: AbortSignal;
}

export class ApiService {
  /**
   * Server-Sent Events (SSE) akışını parça parça okur ve her yeni metin parçasını onChunk ile iletir
   */
  private static async readSseStream(
    response: Response,
    extractDelta: (parsed: any) => string,
    onChunk: (delta: string, fullText: string) => void
  ): Promise<string> {
    const reader = response.body?.getReader();
    if (!reader) return '';
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let fullText = '';

    const processLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) return;
      const dataStr = line.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') return;
      try {
        const parsed = JSON.parse(dataStr);
        const delta = extractDelta(parsed);
        if (delta) {
          fullText += delta;
          onChunk(delta, fullText);
        }
      } catch {
        // Kısmi veya JSON olmayan SSE satırı yoksayılır
      }
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          processLine(line);
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const line of buffer.split(/\r?\n/)) {
          processLine(line);
        }
      }
    } finally {
      reader.releaseLock();
    }

    return fullText;
  }

  private static isEventStreamResponse(response: Response, hasOnChunk: boolean): boolean {
    if (!hasOnChunk || !response.body || typeof response.body.getReader !== 'function') {
      return false;
    }
    const contentType = response.headers?.get?.('content-type')?.toLowerCase() || '';
    return contentType.includes('text/event-stream');
  }
  /**
   * Seçilen model ve sağlayıcıya göre uygun efor/düşünme seçeneklerini döndürür
   */
  static getEffortOptionsForModel(
    modelId: string,
    providerOrBackend?: string
  ): { id: EffortLevel; label: string }[] {
    const m = (modelId || '').toLowerCase();
    const p = (providerOrBackend || '').toLowerCase();
    const isThinkingToggleModel =
      m.includes('nemotron') ||
      m.includes('deepseek-r1') ||
      m.includes('qwq') ||
      m.includes('thinking') ||
      (p === 'nvidia' && !m.includes('gpt'));

    if (isThinkingToggleModel) {
      return [
        { id: 'default', label: 'Default' },
        { id: 'thinking', label: 'Thinking' }
      ];
    }

    return [
      { id: 'low', label: 'low' },
      { id: 'medium', label: 'medium' },
      { id: 'high', label: 'high' },
      { id: 'xhigh', label: 'xhigh' },
      { id: 'max', label: 'max' }
    ];
  }

  /**
   * Gemini API'den tüm modelleri internet üzerinden canlı çeker
   */
  static async fetchGeminiModels(apiKey: string): Promise<{ id: string; name: string; description?: string }[]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models`;
    const response = await fetch(url, { headers: { 'x-goog-api-key': apiKey } });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Gemini API Hatası (${response.status}): Anahtar geçersiz veya yetkisiz.`);
    }
    const data = await response.json();
    const models = (data.models || [])
      .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m: any) => {
        const id = m.name.replace(/^models\//, '');
        return {
          id,
          name: m.displayName ? `${m.displayName} (${id})` : id,
          description: m.description
        };
      });

    if (models.length === 0) {
      throw new Error('Kullanılabilir içerik üreten model bulunamadı.');
    }
    return models;
  }

  /**
   * OpenAI / Groq / OpenRouter API'den tüm modelleri internet üzerinden canlı çeker
   */
  static async fetchOpenAIModels(apiKey: string, endpoint?: string): Promise<{ id: string; name: string; description?: string }[]> {
    const baseUrl = endpoint ? endpoint.replace(/\/chat\/completions\/?$/, '') : 'https://api.openai.com/v1';
    const url = `${baseUrl}/models`;
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${apiKey}`
      }
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `API Hatası (${response.status}): Anahtar geçersiz.`);
    }
    const data = await response.json();
    const list = (data.data || []).map((m: any) => ({
      id: m.id,
      name: m.id,
      description: m.owned_by ? `Sağlayıcı: ${m.owned_by}` : undefined
    }));
    return list;
  }

  /**
   * Yerel Ollama servisinden indirilen modelleri çeker
   */
  static async fetchOllamaModels(endpoint = 'http://localhost:11434'): Promise<{ id: string; name: string; description?: string }[]> {
    const baseUrl = (endpoint || 'http://localhost:11434').replace(/\/+$/, '');
    const url = `${baseUrl}/api/tags`;
    const response = await fetch(url).catch(() => null);
    if (!response || !response.ok) {
      throw new Error(`Ollama servisine bağlanılamadı (${baseUrl}). Ollama'nın çalıştığından emin olun.`);
    }
    const data = await response.json().catch(() => ({}));
    const models = (data.models || []).map((m: any) => ({
      id: m.name,
      name: m.name,
      description: m.details ? `${m.details.parameter_size || ''} ${m.details.family || ''}`.trim() : 'Yerel Model'
    }));

    if (models.length === 0) {
      return [{ id: 'llama3:latest', name: 'llama3:latest', description: 'Varsayılan Model' }];
    }
    return models;
  }

  /**
   * Anthropic (Claude) API üzerinden modelleri çeker
   */
  static async fetchAnthropicModels(apiKey: string): Promise<{ id: string; name: string; description?: string }[]> {
    const response = await fetch('https://api.anthropic.com/v1/models', {
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      }
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Anthropic API Hatası (${response.status}): Anahtar geçersiz.`);
    }
    const data = await response.json();
    const models = (data.data || []).map((m: any) => ({
      id: m.id,
      name: m.display_name ? `${m.display_name} (${m.id})` : m.id,
      description: 'Anthropic Claude'
    }));
    if (models.length === 0) {
      return [
        { id: 'claude-3-7-sonnet-latest', name: 'Claude 3.7 Sonnet', description: 'Anthropic Claude' },
        { id: 'claude-3-5-haiku-latest', name: 'Claude 3.5 Haiku', description: 'Anthropic Claude' }
      ];
    }
    return models;
  }

  /**
   * Yerel LM Studio sunucusundan yüklü modelleri çeker
   */
  static async fetchLMStudioModels(endpoint = 'http://localhost:1234/v1'): Promise<{ id: string; name: string; description?: string }[]> {
    const baseUrl = (endpoint || 'http://localhost:1234/v1').replace(/\/+$/, '');
    const modelsUrl = baseUrl.endsWith('/v1') ? `${baseUrl}/models` : `${baseUrl}/v1/models`;
    const response = await fetch(modelsUrl).catch(() => null);
    if (!response || !response.ok) {
      throw new Error(`LM Studio servisine bağlanılamadı (${baseUrl}). LM Studio sunucusunun açık olduğundan emin olun.`);
    }
    const data = await response.json().catch(() => ({}));
    const models = (data.data || []).map((m: any) => ({
      id: m.id,
      name: m.id,
      description: 'LM Studio (Yerel)'
    }));
    return models.length > 0 ? models : [{ id: 'local-model', name: 'local-model', description: 'LM Studio Varsayılan' }];
  }

  /**
   * Sağlayıcıya göre model listesini tek noktadan çeker
   */
  static async fetchProviderModels(
    provider: ApiProvider,
    apiKey: string,
    endpoint?: string
  ): Promise<{ id: string; name: string; description?: string }[]> {
    if (provider === 'gemini') return this.fetchGeminiModels(apiKey);
    if (provider === 'anthropic') return this.fetchAnthropicModels(apiKey);
    if (provider === 'ollama') return this.fetchOllamaModels(endpoint);
    if (provider === 'lmstudio') return this.fetchLMStudioModels(endpoint);
    if (provider === 'agy') return this.fetchAgyModels();
    const defaultEndpoint =
      provider === 'nvidia'
        ? 'https://integrate.api.nvidia.com/v1'
        : provider === 'groq'
        ? 'https://api.groq.com/openai/v1'
        : provider === 'openrouter'
          ? 'https://openrouter.ai/api/v1'
          : undefined;
    return this.fetchOpenAIModels(apiKey, endpoint || defaultEndpoint);
  }

  /**
   * Yerel Ollama çağrısı (Ollama v1 OpenAI uyumlu endpoint üzerinden)
   */
  static async callOllama(
    endpoint: string,
    modelName: string,
    systemInstruction: string,
    history: ChatMessageParam[],
    userPrompt: string,
    images?: { mimeType: string; base64Data: string }[],
    streamOpts?: StreamOptions
  ): Promise<{ text: string; toolCalls?: ToolCall[] }> {
    const baseUrl = (endpoint || 'http://localhost:11434').replace(/\/+$/, '');
    const v1Endpoint = baseUrl.endsWith('/v1') ? baseUrl : `${baseUrl}/v1`;
    return this.callOpenAICompatible(
      'ollama',
      v1Endpoint,
      modelName || 'llama3:latest',
      systemInstruction,
      history,
      userPrompt,
      images,
      streamOpts
    );
  }

  /**
   * Gemini API çağrısı
   */
  static async callGemini(
    apiKey: string,
    modelName: string,
    systemInstruction: string,
    history: ChatMessageParam[],
    userPrompt: string,
    images?: { mimeType: string; base64Data: string }[],
    streamOpts?: StreamOptions
  ): Promise<{ text: string; toolCalls?: ToolCall[] }> {
    const model = modelName || 'gemini-1.5-flash';
    const wantStream = Boolean(streamOpts?.onChunk);
    const url = wantStream
      ? `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`
      : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    // Geçmiş mesajları Gemini formatına çevir ve ardışık rolleri birleştir
    const rawTurns: { role: 'user' | 'model'; text: string }[] = [];

    for (const msg of history) {
      if (msg.role === 'system' || !msg.content?.trim()) continue;
      rawTurns.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        text: msg.content
      });
    }

    const contents: { role: 'user' | 'model'; parts: any[] }[] = [];
    for (const turn of rawTurns) {
      const last = contents[contents.length - 1];
      if (last && last.role === turn.role) {
        last.parts.push({ text: turn.text });
      } else {
        contents.push({
          role: turn.role,
          parts: [{ text: turn.text }]
        });
      }
    }

    // Kullanıcının en son gönderdiği prompt ve varsa görseller
    const userParts: any[] = [];
    if (images && images.length > 0) {
      for (const img of images) {
        userParts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64Data
          }
        });
      }
    }
    if (userPrompt?.trim()) {
      userParts.push({ text: userPrompt });
    } else if (userParts.length === 0) {
      userParts.push({ text: ' ' });
    }

    contents.push({
      role: 'user',
      parts: userParts
    });

    const body: Record<string, any> = {
      contents,
      systemInstruction: systemInstruction ? {
        parts: [{ text: systemInstruction }]
      } : undefined,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048,
      }
    };

    let response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: streamOpts?.signal
    });

    // Eğer model henüz genel v1beta API'de yoksa veya geçici yoğunluk yaşanırsa (404/503/429) gemini-2.0-flash ile dene
    if (!response.ok && (response.status === 404 || response.status === 503 || response.status === 429) && model !== 'gemini-2.0-flash') {
      const fallbackUrl = wantStream
        ? `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:streamGenerateContent?alt=sse`
        : `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent`;
      const fallbackResponse = await fetch(fallbackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: streamOpts?.signal
      });
      if (fallbackResponse.ok) {
        response = fallbackResponse;
      }
    }

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Gemini API Hatası (${response.status})`);
    }

    let text = '';
    if (this.isEventStreamResponse(response, wantStream) && streamOpts?.onChunk) {
      text = await this.readSseStream(
        response,
        (parsed) => parsed?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '',
        streamOpts.onChunk
      );
    } else {
      const data = await response.json();
      const candidate = data.candidates?.[0];
      text = candidate?.content?.parts?.map((p: any) => p.text).join('') || '';
    }
    text = this.cleanBotPrefix(text);

    // Modelin çıktıdaki araç çağrılarını yakala (RUN, REMEMBER, CUSTOM, MCP)
    const detectedTools = this.detectToolRequests(text);

    return { text, toolCalls: detectedTools };
  }

  /**
   * OpenAI uyumlu API çağrısı (Groq, OpenRouter, OpenAI vb.)
   */
  static async callOpenAICompatible(
    apiKey: string,
    endpoint: string,
    modelName: string,
    systemInstruction: string,
    history: ChatMessageParam[],
    userPrompt: string,
    images?: { mimeType: string; base64Data: string }[],
    options?: { effort?: EffortLevel; provider?: ApiProvider } & StreamOptions
  ): Promise<{ text: string; toolCalls?: ToolCall[] }> {
    const url = endpoint || 'https://api.openai.com/v1/chat/completions';
    const model = modelName || 'gpt-4o-mini';

    const messages = [];
    if (systemInstruction) {
      messages.push({ role: 'system', content: systemInstruction });
    }

    for (const msg of history) {
      messages.push({
        role: msg.role,
        content: msg.content
      });
    }

    if (images && images.length > 0) {
      const contentParts: any[] = [];
      if (userPrompt?.trim()) {
        contentParts.push({ type: 'text', text: userPrompt });
      }
      for (const img of images) {
        contentParts.push({
          type: 'image_url',
          image_url: { url: `data:${img.mimeType};base64,${img.base64Data}` }
        });
      }
      messages.push({ role: 'user', content: contentParts });
    } else {
      messages.push({ role: 'user', content: userPrompt });
    }

    const wantStream = Boolean(options?.onChunk);
    const payload: Record<string, any> = {
      model,
      messages,
      temperature: 0.7,
      ...(wantStream ? { stream: true } : {})
    };

    const effort = options?.effort;
    const provider = options?.provider;
    const lowerModel = model.toLowerCase();

    if (provider === 'nvidia' || lowerModel.includes('nemotron')) {
      if (effort === 'thinking') {
        payload.chat_template_kwargs = { thinking: true };
      } else if (effort === 'default') {
        payload.chat_template_kwargs = { thinking: false };
      }
    } else if (
      (lowerModel.startsWith('o1') || lowerModel.startsWith('o3') || lowerModel.startsWith('o4') || lowerModel.includes('gpt-5')) &&
      (effort === 'low' || effort === 'medium' || effort === 'high')
    ) {
      payload.reasoning_effort = effort;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload),
      signal: options?.signal
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `API Hatası (${response.status})`);
    }

    let text = '';
    if (this.isEventStreamResponse(response, wantStream) && options?.onChunk) {
      text = await this.readSseStream(
        response,
        (parsed) => parsed?.choices?.[0]?.delta?.content || '',
        options.onChunk
      );
    } else {
      const data = await response.json();
      text = data.choices?.[0]?.message?.content || '';
    }
    text = this.cleanBotPrefix(text);
    const detectedTools = this.detectToolRequests(text);

    return { text, toolCalls: detectedTools };
  }

  /**
   * Yerel LM Studio çağrısı (OpenAI uyumlu endpoint üzerinden)
   */
  static async callLMStudio(
    endpoint: string,
    modelName: string,
    systemInstruction: string,
    history: ChatMessageParam[],
    userPrompt: string,
    images?: { mimeType: string; base64Data: string }[],
    streamOpts?: StreamOptions
  ): Promise<{ text: string; toolCalls?: ToolCall[] }> {
    const baseUrl = (endpoint || 'http://localhost:1234/v1').replace(/\/+$/, '');
    const chatEndpoint = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : baseUrl.endsWith('/v1')
        ? `${baseUrl}/chat/completions`
        : `${baseUrl}/v1/chat/completions`;
    return this.callOpenAICompatible(
      'lm-studio',
      chatEndpoint,
      modelName || 'local-model',
      systemInstruction,
      history,
      userPrompt,
      images,
      streamOpts
    );
  }

  /**
   * Anthropic (Claude) Messages API çağrısı
   */
  static async callAnthropic(
    apiKey: string,
    modelName: string,
    systemInstruction: string,
    history: ChatMessageParam[],
    userPrompt: string,
    images?: { mimeType: string; base64Data: string }[],
    streamOpts?: StreamOptions
  ): Promise<{ text: string; toolCalls?: ToolCall[] }> {
    const model = modelName || 'claude-3-7-sonnet-latest';
    const messages: { role: 'user' | 'assistant'; content: any }[] = [];

    // Anthropic ardışık aynı rolleri kabul etmez; birleştirerek ekle
    for (const msg of history) {
      if (msg.role === 'system' || !msg.content?.trim()) continue;
      const role: 'user' | 'assistant' = msg.role === 'assistant' ? 'assistant' : 'user';
      const last = messages[messages.length - 1];
      if (last && last.role === role && typeof last.content === 'string') {
        last.content = `${last.content}\n\n${msg.content}`;
      } else {
        messages.push({ role, content: msg.content });
      }
    }

    const userContent: any[] = [];
    if (images && images.length > 0) {
      for (const img of images) {
        userContent.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.mimeType,
            data: img.base64Data
          }
        });
      }
    }
    if (userPrompt?.trim()) {
      userContent.push({ type: 'text', text: userPrompt });
    } else if (userContent.length === 0) {
      userContent.push({ type: 'text', text: ' ' });
    }

    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.role === 'user') {
      const prevParts = typeof lastMsg.content === 'string'
        ? [{ type: 'text', text: lastMsg.content }]
        : lastMsg.content;
      lastMsg.content = [...prevParts, ...userContent];
    } else {
      messages.push({ role: 'user', content: userContent.length === 1 && userContent[0].type === 'text' ? userContent[0].text : userContent });
    }

    const wantStream = Boolean(streamOpts?.onChunk);
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        system: systemInstruction || undefined,
        messages,
        ...(wantStream ? { stream: true } : {})
      }),
      signal: streamOpts?.signal
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Anthropic API Hatası (${response.status})`);
    }

    let text = '';
    if (this.isEventStreamResponse(response, wantStream) && streamOpts?.onChunk) {
      text = await this.readSseStream(
        response,
        (parsed) =>
          parsed?.type === 'content_block_delta' && parsed?.delta?.type === 'text_delta'
            ? parsed.delta.text || ''
            : '',
        streamOpts.onChunk
      );
    } else {
      const data = await response.json();
      text = (data.content || [])
        .filter((b: any) => b.type === 'text')
        .map((b: any) => b.text)
        .join('');
    }
    text = this.cleanBotPrefix(text);
    const detectedTools = this.detectToolRequests(text);

    return { text, toolCalls: detectedTools };
  }

  /**
   * Yerel Antigravity CLI (agy) üzerinden mevcut modelleri listeler
   */
  static async fetchAgyModels(): Promise<{ id: string; name: string; description?: string }[]> {
    const bridge = (window as any).bulutbotAPI;
    if (bridge?.agyListModels) {
      const res = await bridge.agyListModels();
      if (res?.success && Array.isArray(res.models) && res.models.length > 0) {
        return res.models.map((m: { id: string; name: string }) => ({
          id: m.id,
          name: m.name,
          description: 'Antigravity CLI (agy)'
        }));
      }
      if (res?.error) {
        throw new Error(res.error);
      }
    }
    return [
      { id: 'gemini-4-hydrogen-medium', name: 'Gemini 4 Hydrogen (Medium)', description: 'Antigravity CLI (agy)' },
      { id: 'gemini-4-hydrogen-high', name: 'Gemini 4 Hydrogen (High)', description: 'Antigravity CLI (agy)' },
      { id: 'gemini-3.8-flash-medium', name: 'Gemini 3.8 Flash (Medium)', description: 'Antigravity CLI (agy)' },
      { id: 'gemini-3.8-flash-high', name: 'Gemini 3.8 Flash (High)', description: 'Antigravity CLI (agy)' },
      { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6 (Thinking)', description: 'Antigravity CLI (agy)' }
    ];
  }

  /**
   * Antigravity CLI (agy /usage) üzerinden gerçek 5 saatlik ve haftalık kota bilgisini çeker
   */
  static async fetchAgyUsage(): Promise<AgyUsageGroup[]> {
    const bridge = (window as any).bulutbotAPI;
    if (!bridge?.agyGetUsage) return [];
    const res = await bridge.agyGetUsage();
    if (res?.success && Array.isArray(res.groups)) {
      return res.groups;
    }
    return [];
  }

  /**
   * Antigravity CLI (agy) üzerinden terminalsiz oturum turu çalıştırır
   */
  static async callAgy(options: {
    prompt: string;
    systemInstruction?: string;
    history?: ChatMessageParam[];
    cwd?: string;
    model?: string;
    effort?: EffortLevel;
    conversationId?: string;
    fullAccess?: boolean;
  }): Promise<{ text: string; conversationId?: string; toolCalls?: ToolCall[]; usage?: any }> {
    const bridge = (window as any).bulutbotAPI;
    if (!bridge?.agyRunTurn) {
      throw new Error('Antigravity CLI (agy) köprüsü yalnızca Electron masaüstü uygulamasında kullanılabilir.');
    }

    const parts: string[] = [];
    if (!options.conversationId && options.systemInstruction) {
      parts.push(`[ROL VE SİSTEM TALİMATI]:\n${options.systemInstruction}`);
    }
    if (!options.conversationId && options.history && options.history.length > 0) {
      const recent = options.history.slice(-8).map((h) => `${h.name || h.role}: ${h.content}`).join('\n');
      parts.push(`[GRUP SOHBETİ ÖNCEKİ MESAJLAR]:\n${recent}`);
    }
    parts.push(options.prompt);

    const res = await bridge.agyRunTurn({
      prompt: parts.join('\n\n'),
      cwd: options.cwd,
      model: options.model || 'gemini-4-hydrogen-medium',
      effort: options.effort || 'medium',
      conversationId: options.conversationId,
      mode: options.fullAccess ? undefined : 'accept-edits',
      fullAccess: options.fullAccess
    });

    if (!res?.success) {
      throw new Error(res?.error || res?.stderr || 'Antigravity CLI (agy) yanıt üretemedi.');
    }

    const rawText = res.response || '';
    return {
      text: rawText,
      conversationId: res.conversationId,
      toolCalls: this.detectToolRequests(rawText),
      usage: res.usage
    };
  }

  /**
   * Sağlayıcıya göre uygun API çağrısını tek noktadan yönlendirir
   */
  static async callProvider(
    keyConfig: ApiKeyConfig,
    modelName: string,
    systemInstruction: string,
    history: ChatMessageParam[],
    userPrompt: string,
    images?: { mimeType: string; base64Data: string }[],
    extra?: { cwd?: string; effort?: EffortLevel; conversationId?: string; fullAccess?: boolean } & StreamOptions
  ): Promise<{ text: string; toolCalls?: ToolCall[]; conversationId?: string; usage?: any }> {
    const provider = keyConfig.provider;
    const streamOpts: StreamOptions | undefined =
      extra?.onChunk || extra?.signal ? { onChunk: extra.onChunk, signal: extra.signal } : undefined;
    if (provider === 'agy') {
      const agyEffort: EffortLevel =
        extra?.effort === 'thinking'
          ? 'high'
          : extra?.effort === 'default'
          ? 'medium'
          : extra?.effort || 'medium';
      return this.callAgy({
        prompt: userPrompt,
        systemInstruction,
        history,
        cwd: extra?.cwd,
        model: modelName || keyConfig.modelName,
        effort: agyEffort,
        conversationId: extra?.conversationId,
        fullAccess: extra?.fullAccess
      });
    }
    if (provider === 'gemini') {
      return this.callGemini(keyConfig.key, modelName || keyConfig.modelName || 'gemini-3.8-flash', systemInstruction, history, userPrompt, images, streamOpts);
    }
    if (provider === 'anthropic') {
      return this.callAnthropic(keyConfig.key, modelName || keyConfig.modelName || 'claude-3-7-sonnet-latest', systemInstruction, history, userPrompt, images, streamOpts);
    }
    if (provider === 'ollama') {
      return this.callOllama(keyConfig.endpoint || 'http://localhost:11434', modelName || keyConfig.modelName || 'llama3:latest', systemInstruction, history, userPrompt, images, streamOpts);
    }
    if (provider === 'lmstudio') {
      return this.callLMStudio(keyConfig.endpoint || 'http://localhost:1234/v1', modelName || keyConfig.modelName || 'local-model', systemInstruction, history, userPrompt, images, streamOpts);
    }

    const defaultEndpoint =
      provider === 'nvidia'
        ? 'https://integrate.api.nvidia.com/v1/chat/completions'
        : provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : provider === 'openrouter'
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';

    return this.callOpenAICompatible(
      keyConfig.key,
      keyConfig.endpoint || defaultEndpoint,
      modelName || keyConfig.modelName || (provider === 'nvidia' ? 'nvidia/llama-3.3-nemotron-super-49b-v1.5' : 'gpt-4o-mini'),
      systemInstruction,
      history,
      userPrompt,
      images,
      { effort: extra?.effort, provider, onChunk: extra?.onChunk, signal: extra?.signal }
    );
  }

  private static failedKeyCooldowns = new Map<string, number>();

  /**
   * Hata alan bir anahtarın soğuma (cooldown) süresini sıfırlar (testler veya manuel yenileme için)
   */
  static resetKeyCooldowns() {
    this.failedKeyCooldowns.clear();
  }

  /**
   * Aynı sağlayıcıdaki birden fazla API anahtarı arasında herhangi bir hata durumunda sıradaki sağlıklı anahtara otomatik geçiş yapar
   */
  static async callProviderWithFailover(
    primaryKey: ApiKeyConfig,
    allKeys: ApiKeyConfig[],
    modelName: string,
    systemInstruction: string,
    history: ChatMessageParam[],
    userPrompt: string,
    images?: { mimeType: string; base64Data: string }[],
    extra?: { cwd?: string; effort?: EffortLevel; conversationId?: string; fullAccess?: boolean } & StreamOptions
  ): Promise<{ text: string; toolCalls?: ToolCall[]; conversationId?: string; usage?: any; usedKeyId: string }> {
    const sameProviderKeys = [
      primaryKey,
      ...allKeys.filter((k) => k.id !== primaryKey.id && k.provider === primaryKey.provider && (k.key || k.provider === 'ollama' || k.provider === 'lmstudio' || k.provider === 'agy'))
    ];

    const now = Date.now();
    const healthy: ApiKeyConfig[] = [];
    const cooledDown: ApiKeyConfig[] = [];

    for (const k of sameProviderKeys) {
      const until = this.failedKeyCooldowns.get(k.id) || 0;
      if (until > now) {
        cooledDown.push(k);
      } else {
        healthy.push(k);
      }
    }

    const candidates = [...healthy, ...cooledDown];
    let lastError: any = null;

    for (const candidate of candidates) {
      try {
        const res = await this.callProvider(candidate, modelName, systemInstruction, history, userPrompt, images, extra);
        this.failedKeyCooldowns.delete(candidate.id);
        return { ...res, usedKeyId: candidate.id };
      } catch (err: any) {
        if (extra?.signal?.aborted || err?.name === 'AbortError') {
          throw err;
        }
        lastError = err;
        // Hata veren anahtarı 60 saniye cooldown'a al, diğer anahtarı dene
        this.failedKeyCooldowns.set(candidate.id, Date.now() + 60_000);
        console.warn(`[API Failover] "${candidate.name}" (${candidate.provider}) hata verdi, sonraki anahtar deneniyor:`, err?.message || err);
      }
    }

    if (candidates.length > 1) {
      throw new Error(`${candidates.length} ${primaryKey.provider} API anahtarının tümü başarısız oldu. Son hata: ${lastError?.message || 'Bilinmeyen hata'}`);
    }
    throw lastError || new Error('API çağrısı başarısız oldu.');
  }

  /**
   * Yanıttan [İsim]: veya [BOT]: gibi gereksiz ön ekleri temizler
   */
  public static cleanBotPrefix(text: string): string {
    if (!text) return '';
    let cleaned = text.trim();
    cleaned = cleaned.replace(/^\[[^\]]+\]:\s*/, '');
    return cleaned;
  }

  /**
   * Bot yanıtı içindeki araç taleplerini ayrıştırma
   */
  private static detectToolRequests(text: string): ToolCall[] {
    const toolCalls: ToolCall[] = [];

    // Remember Tool Regex (Kalıcı Bellek Kaydı)
    const rememberMatches = Array.from(text.matchAll(/\[TOOL:REMEMBER\][ \t]*(\{.*\})/g));
    for (const match of rememberMatches) {
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed.key && parsed.content) {
          toolCalls.push({
            id: Math.random().toString(36).substring(7),
            name: 'remember_fact',
            params: parsed,
            status: 'completed',
            result: `Belleğe işlendi: "${parsed.key}" -> ${parsed.content}`
          });
        }
      } catch {
        // Geçersiz JSON: bellek kaydı atlanır, araç çağrısı üretilmez
      }
    }

    // Terminal Tool Regex (tüm eşleşmeleri temizleyerek yakalar)
    const termMatches = Array.from(text.matchAll(/\[TOOL:RUN\]\s*(.*?)(?=\n|$)/g));
    for (const match of termMatches) {
      const rawCmd = match[1].replace(/^`+|`+$/g, '').trim();
      if (rawCmd) {
        toolCalls.push({
          id: Math.random().toString(36).substring(7),
          name: 'run_command',
          params: { command: rawCmd },
          status: 'pending'
        });
      }
    }

    // Kullanıcı Tanımlı Özel Araçlar: [TOOL:CUSTOM:arac_id] parametre
    const customMatches = Array.from(text.matchAll(/\[TOOL:CUSTOM:([a-zA-Z0-9_-]+)\]\s*(.*?)(?=\n|$)/g));
    for (const match of customMatches) {
      const toolId = match[1];
      const rawArg = (match[2] || '').replace(/^`+|`+$/g, '').trim();
      const resolvedCmd = CustomToolService.resolveCommand(toolId, rawArg);
      if (resolvedCmd) {
        toolCalls.push({
          id: Math.random().toString(36).substring(7),
          name: 'run_command',
          params: { command: resolvedCmd, customToolId: toolId },
          status: 'pending'
        });
      }
    }

    // MCP araçları: [TOOL:MCP:arac_adi] {"parametre": "deger"}
    const mcpMatches = Array.from(text.matchAll(/\[TOOL:MCP:([a-zA-Z0-9_.-]+)\][ \t]*(\{.*\})?/g));
    for (const match of mcpMatches) {
      const toolName = match[1];
      const rawJson = match[2];
      let params: Record<string, any> = {};
      let parseError: string | null = null;
      if (rawJson) {
        try {
          params = JSON.parse(rawJson);
        } catch (err: any) {
          parseError = `Geçersiz JSON parametre: ${err?.message || 'ayrıştırılamadı'}`;
        }
      }
      toolCalls.push({
        id: Math.random().toString(36).substring(7),
        name: toolName,
        params,
        status: parseError ? 'failed' : 'pending',
        ...(parseError ? { result: parseError } : {})
      });
    }

    return toolCalls;
  }
}
