export class SpeechService {
  private static activeRecognition: any = null;

  static isSttSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }

  static isTtsSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return 'speechSynthesis' in window && typeof window.speechSynthesis?.speak === 'function';
  }

  /**
   * Mikrofon üzerinden konuşmayı metne çevirmeyi başlatır.
   */
  static startListening(
    lang: 'tr' | 'en',
    onResult: (transcript: string) => void,
    onError?: (error: string) => void,
    onEnd?: () => void
  ): () => void {
    const Recognition =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (!Recognition) {
      onError?.('Tarayıcı/ortam ses tanımayı desteklemiyor.');
      onEnd?.();
      return () => {};
    }

    this.stopListening();

    const recognition = new Recognition();
    recognition.lang = lang === 'en' ? 'en-US' : 'tr-TR';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        onResult(transcript.trim());
      }
    };

    recognition.onerror = (event: any) => {
      onError?.(event?.error || 'Ses tanıma hatası');
    };

    recognition.onend = () => {
      if (this.activeRecognition === recognition) {
        this.activeRecognition = null;
      }
      onEnd?.();
    };

    this.activeRecognition = recognition;
    recognition.start();

    return () => this.stopListening();
  }

  static stopListening(): void {
    if (this.activeRecognition) {
      try {
        this.activeRecognition.stop();
      } catch {
        // Zaten durmuşsa yoksay
      }
      this.activeRecognition = null;
    }
  }

  /**
   * Verilen metni sesli olarak okur.
   */
  static speak(text: string, lang: 'tr' | 'en', onEnd?: () => void): void {
    if (!this.isTtsSupported()) {
      onEnd?.();
      return;
    }

    window.speechSynthesis.cancel();
    const cleaned = text
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/\[TOOL:[^\]]+\]/g, ' ')
      .replace(/[*_`#>]/g, '')
      .trim();

    if (!cleaned) {
      onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = lang === 'en' ? 'en-US' : 'tr-TR';
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  }

  static stopSpeaking(): void {
    if (this.isTtsSupported()) {
      window.speechSynthesis.cancel();
    }
  }
}
