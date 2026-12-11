export interface CustomTool {
  id: string;
  name: string;
  description: string;
  commandTemplate: string;
  enabled: boolean;
  createdAt: number;
}

const CUSTOM_TOOLS_KEY = 'bulutbot_custom_tools';

export class CustomToolService {
  static getTools(): CustomTool[] {
    try {
      const raw = localStorage.getItem(CUSTOM_TOOLS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  static addTool(data: { name: string; description: string; commandTemplate: string }): CustomTool {
    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '') || `tool_${Date.now()}`;

    const tool: CustomTool = {
      id: slug,
      name: data.name.trim(),
      description: data.description.trim(),
      commandTemplate: data.commandTemplate.trim(),
      enabled: true,
      createdAt: Date.now()
    };

    const list = this.getTools().filter((t) => t.id !== tool.id);
    list.unshift(tool);
    localStorage.setItem(CUSTOM_TOOLS_KEY, JSON.stringify(list));
    return tool;
  }

  static toggleTool(id: string): void {
    const list = this.getTools().map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t));
    localStorage.setItem(CUSTOM_TOOLS_KEY, JSON.stringify(list));
  }

  static deleteTool(id: string): void {
    const list = this.getTools().filter((t) => t.id !== id);
    localStorage.setItem(CUSTOM_TOOLS_KEY, JSON.stringify(list));
  }

  static resolveCommand(toolId: string, rawArg = ''): string | null {
    const tool = this.getTools().find((t) => t.id === toolId && t.enabled);
    if (!tool) return null;
    if (tool.commandTemplate.includes('{{input}}')) {
      return tool.commandTemplate.replace(/\{\{input\}\}/g, rawArg.trim());
    }
    return rawArg.trim() ? `${tool.commandTemplate} ${rawArg.trim()}` : tool.commandTemplate;
  }

  static formatPromptInstructions(): string {
    const enabled = this.getTools().filter((t) => t.enabled);
    if (enabled.length === 0) return '';

    const lines = enabled.map(
      (t) => `- **${t.name}** (\`[TOOL:CUSTOM:${t.id}] parametre\`): ${t.description || t.commandTemplate}`
    );
    return `\n\n[KULLANICI TANIMLI ÖZEL ARAÇLAR]:\nGerektiğinde aşağıdaki özel araçları belirtilen formatta çağırabilirsin:\n${lines.join('\n')}`;
  }
}
