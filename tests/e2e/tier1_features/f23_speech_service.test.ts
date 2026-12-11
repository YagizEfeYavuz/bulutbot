import { describe, it, expect, vi, afterEach } from 'vitest';
import { SpeechService } from '../../../src/services/speechService';

describe('Feature 23 (Tier 1): SpeechService (STT & TTS)', () => {
  afterEach(() => {
    delete (window as any).SpeechRecognition;
    delete (window as any).webkitSpeechRecognition;
    delete (window as any).speechSynthesis;
    delete (globalThis as any).SpeechSynthesisUtterance;
    vi.restoreAllMocks();
  });

  it('TC-F23-01: detects STT and TTS support accurately', () => {
    expect(SpeechService.isSttSupported()).toBe(false);
    (window as any).webkitSpeechRecognition = function () {};
    expect(SpeechService.isSttSupported()).toBe(true);
  });

  it('TC-F23-02: speak cleans markdown/tool tags and invokes speechSynthesis.speak', () => {
    const cancelMock = vi.fn();
    const speakMock = vi.fn();
    (window as any).speechSynthesis = { cancel: cancelMock, speak: speakMock };
    (globalThis as any).SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    };

    SpeechService.speak('**Merhaba** [TOOL:RUN] ls ```js\nconst x=1;\n```', 'tr');
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledTimes(1);
    const utterance = speakMock.mock.calls[0][0];
    expect(utterance.lang).toBe('tr-TR');
    expect(utterance.text).not.toContain('**');
    expect(utterance.text).not.toContain('[TOOL:RUN]');
    expect(utterance.text).not.toContain('const x=1');
  });

  it('TC-F23-03: startListening invokes onError when SpeechRecognition is unavailable', () => {
    const onError = vi.fn();
    const onEnd = vi.fn();
    SpeechService.startListening('tr', () => {}, onError, onEnd);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
