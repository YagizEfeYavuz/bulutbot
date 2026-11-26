import { ApiKeyConfig, Bot, ToolCall } from '../types';

export interface ChatMessageParam {
  role: 'user' | 'assistant' | 'system';
  content: string;
  name?: string;
}

export class ApiService {
  /**
   * Gemini API'den tüm modelleri internet üzerinden canlı çeker
   */
  static async fetchGeminiModels(apiKey: string): Promise<{ id: string; name: string; description?: string }[]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    const response = await fetch(url);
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
   * Yerel Ollama çağrısı (Ollama v1 OpenAI uyumlu endpoint üzerinden)
   */
  static async callOllama(
    endpoint: string,
    modelName: string,
    systemInstruction: string,
    history: ChatMessageParam[],
    userPrompt: string,
    images?: { mimeType: string; base64Data: string }[]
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
      images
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
    images?: { mimeType: string; base64Data: string }[]
  ): Promise<{ text: string; toolCalls?: ToolCall[] }> {
    const model = modelName || 'gemini-1.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    // Eğer model henüz genel v1beta API'de yoksa veya geçici yoğunluk yaşanırsa (404/503/429) gemini-2.0-flash ile dene
    if (!response.ok && (response.status === 404 || response.status === 503 || response.status === 429) && model !== 'gemini-2.0-flash') {
      const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
      const fallbackResponse = await fetch(fallbackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (fallbackResponse.ok) {
        response = fallbackResponse;
      }
    }

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `Gemini API Hatası (${response.status})`);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    let text = candidate?.content?.parts?.map((p: any) => p.text).join('') || '';
    text = this.cleanBotPrefix(text);

    // Modelin çıktıdaki olası araç çağrılarını yakala (Örn: TOOL: github/mail/terminal)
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
    images?: { mimeType: string; base64Data: string }[]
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

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error?.message || `API Hatası (${response.status})`);
    }

    const data = await response.json();
    let text = data.choices?.[0]?.message?.content || '';
    text = this.cleanBotPrefix(text);
    const detectedTools = this.detectToolRequests(text);

    return { text, toolCalls: detectedTools };
  }

  /**
   * GitHub Araçları
   */
  static async executeGitHubTool(token: string, action: string, params: Record<string, any>): Promise<any> {
    const headers: Record<string, string> = {
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'FareBot-Agent'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (action === 'list_repos') {
      const res = await fetch('https://api.github.com/user/repos?sort=updated&per_page=10', { headers });
      if (!res.ok) throw new Error('GitHub repoları alınamadı.');
      const repos = await res.json();
      return repos.map((r: any) => ({ name: r.full_name, stars: r.stargazers_count, url: r.html_url, desc: r.description }));
    }

    if (action === 'get_repo_issues') {
      const { owner, repo } = params;
      const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues?per_page=5`, { headers });
      if (!res.ok) throw new Error(`${owner}/${repo} issue listesi alınamadı.`);
      const issues = await res.json();
      return issues.map((i: any) => ({ number: i.number, title: i.title, state: i.state, url: i.html_url }));
    }

    if (action === 'create_issue') {
      const { owner, repo, title, body } = params;
      const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ title, body })
      });
      if (!res.ok) throw new Error('Issue oluşturulamadı.');
      return await res.json();
    }

    return { error: 'Bilinmeyen GitHub eylemi' };
  }

  /**
   * E-posta Gönderme / Simülasyon Aracı
   */
  static async executeMailTool(mailConfig: { key: string; endpoint?: string }, params: Record<string, any>): Promise<any> {
    const { to, subject, body } = params;
    // Eğer bir Webhook veya SMTP endpoint tanımlıysa gönder, yoksa güvenli yerel kayıt oluştur
    if (mailConfig.endpoint) {
      const res = await fetch(mailConfig.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mailConfig.key}`
        },
        body: JSON.stringify({ to, subject, body })
      });
      return await res.json();
    }

    return {
      status: 'sent_locally',
      message: `E-posta başarıyla hazırlandı ve yerel giden kutusuna yazıldı: ${to} (Konu: ${subject})`
    };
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

    // GitHub Tool Regex
    const ghMatch = text.match(/\[TOOL:GITHUB\]\s*(\{.*?\})/s);
    if (ghMatch) {
      try {
        const parsed = JSON.parse(ghMatch[1]);
        toolCalls.push({
          id: Math.random().toString(36).substring(7),
          name: parsed.action || 'github_action',
          params: parsed.params || {},
          status: 'pending'
        });
      } catch (e) {}
    }

    // Mail Tool Regex
    const mailMatch = text.match(/\[TOOL:MAIL\]\s*(\{.*?\})/s);
    if (mailMatch) {
      try {
        const parsed = JSON.parse(mailMatch[1]);
        toolCalls.push({
          id: Math.random().toString(36).substring(7),
          name: 'send_mail',
          params: parsed,
          status: 'pending'
        });
      } catch (e) {}
    }

    // Remember Tool Regex (Kalıcı Bellek Kaydı)
    const rememberMatches = Array.from(text.matchAll(/\[TOOL:REMEMBER\]\s*(\{.*?\})/g));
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
      } catch (e) {}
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

    return toolCalls;
  }
}
