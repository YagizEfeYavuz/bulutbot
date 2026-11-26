import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApiService } from '../../../src/services/apiService';
import { McpService } from '../../../src/services/mcpService';
import { mockStorage } from '../harness/mockStorage';

describe('Feature 19 (Tier 1): Tools & Model Integrations (Ollama & Dynamic MCP)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('TC-F19-01: McpService allows dynamically adding, listing and removing custom MCP servers', () => {
    const initialServers = McpService.getServers();
    expect(initialServers.length).toBeGreaterThanOrEqual(1);

    const customServer = McpService.addServer({
      name: 'Test Database MCP',
      transport: 'stdio',
      command: 'npx -y @modelcontextprotocol/server-sqlite',
      enabled: true,
      tools: [
        { name: 'db_query', description: 'SQL sorgusu çalıştırır' },
        { name: 'db_schema', description: 'Tablo şemasını listeler' }
      ]
    });

    expect(customServer.id).toBeDefined();
    const updatedServers = McpService.getServers();
    expect(updatedServers.some((s) => s.name === 'Test Database MCP')).toBe(true);

    // Toggle server state
    McpService.toggleServer(customServer.id);
    const toggled = McpService.getServers().find((s) => s.id === customServer.id);
    expect(toggled?.enabled).toBe(false);

    // Delete custom server
    McpService.deleteServer(customServer.id);
    const finalServers = McpService.getServers();
    expect(finalServers.some((s) => s.id === customServer.id)).toBe(false);
  });

  it('TC-F19-02: ApiService parses Ollama models correctly', async () => {
    const mockOllamaResponse = {
      models: [
        { name: 'llama3:latest', details: { parameter_size: '8B', family: 'llama' } },
        { name: 'mistral:latest', details: { parameter_size: '7B', family: 'mistral' } }
      ]
    };

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockOllamaResponse
    } as any);

    try {
      const models = await ApiService.fetchOllamaModels('http://localhost:11434');
      expect(models.length).toBe(2);
      expect(models[0].id).toBe('llama3:latest');
      expect(models[0].description).toContain('8B');
      expect(models[1].id).toBe('mistral:latest');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('TC-F19-03: ApiService handles Ollama network disconnection gracefully', async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockRejectedValue(new Error('Connection refused'));

    try {
      await expect(ApiService.fetchOllamaModels('http://localhost:11434')).rejects.toThrow(
        'Ollama servisine bağlanılamadı'
      );
    } finally {
      global.fetch = originalFetch;
    }
  });
});
