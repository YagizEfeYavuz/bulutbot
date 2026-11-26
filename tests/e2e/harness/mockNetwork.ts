export class MockNetworkEnvironment {
  private originalFetch: typeof fetch | null = null;
  private routes: Array<{
    matcher: string | RegExp;
    responder: (url: string, init?: RequestInit) => Promise<Response> | Response;
  }> = [];

  public start() {
    if (!this.originalFetch) {
      this.originalFetch = globalThis.fetch;
    }
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      for (const route of this.routes) {
        if (typeof route.matcher === 'string' && url.includes(route.matcher)) {
          return await route.responder(url, init);
        }
        if (route.matcher instanceof RegExp && route.matcher.test(url)) {
          return await route.responder(url, init);
        }
      }
      // Default offline mock response for Gemini / OpenAI
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(JSON.stringify({
          models: [
            { name: 'models/gemini-3.8-flash', displayName: 'Gemini 3.8 Flash', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-1.5-flash', displayName: 'Gemini 1.5 Flash', supportedGenerationMethods: ['generateContent'] }
          ]
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
  }

  public on(matcher: string | RegExp, responder: (url: string, init?: RequestInit) => Response | Promise<Response>) {
    this.routes.push({ matcher, responder });
  }

  public reset() {
    this.routes = [];
  }

  public stop() {
    if (this.originalFetch) {
      globalThis.fetch = this.originalFetch;
      this.originalFetch = null;
    }
  }
}

export const mockNetwork = new MockNetworkEnvironment();
