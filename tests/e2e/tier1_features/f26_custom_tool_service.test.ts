import { describe, it, expect, beforeEach } from 'vitest';
import { CustomToolService } from '../../../src/services/customToolService';
import { ApiService } from '../../../src/services/apiService';

describe('Feature 26 (Tier 1): CustomToolService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('TC-F26-01: addTool, toggleTool, and resolveCommand substitute {{input}} correctly', () => {
    const tool = CustomToolService.addTool({
      name: 'Git Log',
      description: 'Son commitleri gösterir',
      commandTemplate: 'git log -n {{input}} --oneline'
    });

    expect(tool.id).toBe('git_log');
    expect(CustomToolService.resolveCommand('git_log', '5')).toBe('git log -n 5 --oneline');

    CustomToolService.toggleTool('git_log');
    expect(CustomToolService.resolveCommand('git_log', '5')).toBeNull();
  });

  it('TC-F26-02: ApiService.detectToolRequests parses [TOOL:CUSTOM:<id>] into run_command', () => {
    CustomToolService.addTool({
      name: 'Ping Check',
      description: 'Sunucu kontrolü',
      commandTemplate: 'ping -c 1 {{input}}'
    });

    const detected = ApiService.detectToolRequests('Kontrol ediyorum:\n[TOOL:CUSTOM:ping_check] 127.0.0.1');
    expect(detected).toHaveLength(1);
    expect(detected[0].name).toBe('run_command');
    expect(detected[0].params.command).toBe('ping -c 1 127.0.0.1');
    expect(detected[0].params.customToolId).toBe('ping_check');
  });

  it('TC-F26-03: formatPromptInstructions lists enabled tools only', () => {
    CustomToolService.addTool({ name: 'Aktif Arac', description: 'Aciklama', commandTemplate: 'echo 1' });
    const prompt = CustomToolService.formatPromptInstructions();
    expect(prompt).toContain('[TOOL:CUSTOM:aktif_arac');
    expect(prompt).toContain('Aktif Arac');
  });
});
