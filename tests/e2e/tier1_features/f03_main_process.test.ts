// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';
import { loadMainProcess } from '../harness/loadMainProcess';

describe('Feature 3 (Tier 1): real electron/main.cjs process traps and IPC error handling', () => {
  let main: ReturnType<typeof loadMainProcess>;
  afterEach(() => {
    main?.dispose();
    vi.restoreAllMocks();
  });

  it('TC-F03-01: loading main.cjs registers exactly one uncaughtException and one unhandledRejection trap', () => {
    main = loadMainProcess();
    expect(main.registered.uncaught).toHaveLength(1);
    expect(main.registered.unhandled).toHaveLength(1);
  });

  it('TC-F03-02: the uncaughtException trap logs and does not rethrow, for Error and non-Error values', () => {
    main = loadMainProcess();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const trap = main.registered.uncaught[0] as (e: unknown) => void;

    const err = new Error('boom');
    expect(() => trap(err)).not.toThrow();
    expect(() => trap('raw string')).not.toThrow();
    expect(() => trap(undefined)).not.toThrow();
    expect(spy).toHaveBeenCalledWith('Uncaught Exception:', err);
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it('TC-F03-03: the unhandledRejection trap survives a burst of 20 rejections', () => {
    main = loadMainProcess();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const trap = main.registered.unhandled[0] as (r: unknown, p: Promise<unknown>) => void;

    for (let i = 0; i < 20; i++) {
      const p = Promise.reject(`burst-${i}`);
      p.catch(() => {});
      expect(() => trap(`burst-${i}`, p)).not.toThrow();
    }
    expect(spy).toHaveBeenCalledTimes(20);
  });

  it('TC-F03-04: IPC handlers return error payloads for bad input instead of throwing', async () => {
    main = loadMainProcess();
    for (const bad of [undefined, null, 42, {}, '']) {
      const res = await main.invoke('exec-command', bad);
      expect(res.success).toBe(false);
    }
    const agy = await main.invoke('agy-run-turn', { prompt: '' });
    expect(agy.success).toBe(false);
    expect(agy.error).toContain('prompt');

    const mcp = await main.invoke('mcp-call', null, 'tools/list', {});
    expect(mcp.success).toBe(false);
  });

  it('TC-F03-05: get-system-info / get-locale report real values from the host', async () => {
    main = loadMainProcess();
    const info = await main.invoke('get-system-info');
    expect(info.success).toBe(true);
    expect(info.platform).toBe(process.platform);
    expect(info.totalMemMb).toBeGreaterThan(0);
    expect(await main.invoke('get-locale')).toBe('tr-TR');
  });
});
