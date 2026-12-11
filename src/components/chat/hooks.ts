import { useEffect, useRef, useState } from 'react';
import { AttachedImage } from '../../types';

export interface AttachedDoc {
  id: string;
  name: string;
  content: string;
  size: number;
}

const MAX_DOC_BYTES = 2 * 1024 * 1024;

/** Sohbet girişine eklenen görsel ve metin/kod belgelerinin durumu ve dosya okuma mantığı. */
export function useAttachments(onNotify: (message: string) => void) {
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [attachedDocs, setAttachedDocs] = useState<AttachedDoc[]>([]);

  const handleDocFiles = (files: FileList | File[]) => {
    Array.from(files).forEach((file) => {
      if (file.size > MAX_DOC_BYTES) {
        onNotify(`${file.name} çok büyük (maksimum 2 MB).`);
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        if (typeof text === 'string') {
          setAttachedDocs((prev) => [
            ...prev,
            {
              id: 'doc-' + Date.now() + '-' + Math.random().toString(36).substring(7),
              name: file.name,
              content: text,
              size: file.size
            }
          ]);
        }
      };
      reader.readAsText(file);
    });
  };

  const removeDoc = (id: string) => {
    setAttachedDocs((prev) => prev.filter((d) => d.id !== id));
  };

  const handleImageFiles = (files: FileList | File[]) => {
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          const base64Data = result.split(',')[1];
          setAttachedImages((prev) => [
            ...prev,
            {
              id: 'img-' + Date.now() + '-' + Math.random().toString(36).substring(7),
              url: result,
              mimeType: file.type,
              base64Data,
              name: file.name
            }
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (id: string) => {
    setAttachedImages((prev) => prev.filter((img) => img.id !== id));
  };

  return { attachedImages, setAttachedImages, attachedDocs, setAttachedDocs, handleDocFiles, removeDoc, handleImageFiles, removeImage };
}

interface DictationOptions {
  language: string;
  t: (key: string) => string;
  onNotify: (message: string) => void;
  onTranscript: (text: string) => void;
}

/** Tarayıcı SpeechRecognition ile sesli dikte (aç/kapat ve temizlik). */
export function useSpeechDictation({ language, t, onNotify, onTranscript }: DictationOptions) {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const toggleSpeechRecognition = () => {
    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      onNotify(t('chat.voiceNotSupported') || 'Ses tanıma desteklenmiyor.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = language === 'tr' ? 'tr-TR' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsListening(true);
        onNotify(t('chat.voiceListening') || 'Dinleniyor... Konuşun');
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          onTranscript(transcript);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsListening(false);
        if (event.error !== 'no-speech') {
          onNotify(t('chat.voiceError') || 'Ses tanıma hatası.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error('Speech recognition start error:', err);
      setIsListening(false);
      onNotify(t('chat.voiceNotSupported') || 'Mikrofon başlatılamadı.');
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  return { isListening, toggleSpeechRecognition };
}
