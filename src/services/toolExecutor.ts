import { ToolCall } from '../types';
import { SystemService } from './systemService';
import { McpService } from './mcpService';

/**
 * Bir ToolCall'ı gerçekten yürütür ve sonucu (durum, çıktı, hata) nesnenin üzerine yazar.
 * Başarısız bir komut veya MCP çağrısı asla "completed" olarak işaretlenmez.
 */
export class ToolExecutor {
  static async run(tool: ToolCall): Promise<ToolCall> {
    tool.status = 'running';

    if (tool.name === 'run_command') {
      try {
        const res = await SystemService.execCommand(tool.params?.command || '');
        tool.stdout = res.stdout || '';
        tool.stderr = res.stderr || '';
        tool.exitCode = res.code;
        tool.status = res.success ? 'completed' : 'failed';
        tool.result = res.stdout || res.stderr || '(Komut çıktı üretmedi)';
      } catch (err: any) {
        tool.status = 'failed';
        tool.stderr = err?.message || 'Bilinmeyen sistem hatası';
        tool.result = `Yürütme hatası: ${tool.stderr}`;
      }
      return tool;
    }

    try {
      const res = await McpService.callTool(tool.name, tool.params);
      tool.status = res.success ? 'completed' : 'failed';
      tool.result = res.text;
    } catch (err: any) {
      tool.status = 'failed';
      tool.result = `Araç hatası: ${err?.message || 'Bilinmeyen hata'}`;
    }
    return tool;
  }
}
