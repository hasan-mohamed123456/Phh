import { useCallback, useEffect, useRef, useState } from 'react';

export type NarrationEngine = 'ai' | 'browser';

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

export function useVoiceNarration() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const cleanupAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
      audioRef.current = null;
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    cleanupAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setLoadingId(null);
  }, [cleanupAudio]);

  useEffect(() => () => stop(), [stop]);

  const speakBrowser = useCallback(
    (id: string, text: string) => {
      stop();
      setError(null);
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setError('المتصفح الحالي لا يدعم القراءة الصوتية المحلية.');
        return false;
      }
      try {
        window.speechSynthesis.resume();
        const utter = new SpeechSynthesisUtterance(text.slice(0, 900));
        utter.lang = 'ar-SA';
        utter.rate = 0.95;
        const voices = window.speechSynthesis.getVoices();
        const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
        if (arVoice) utter.voice = arVoice;
        utter.onstart = () => setSpeakingId(id);
        utter.onend = () => setSpeakingId(null);
        utter.onerror = () => {
          setSpeakingId(null);
          setError('تعذّر تشغيل القراءة الصوتية في هذا المتصفح.');
        };
        setSpeakingId(id);
        window.speechSynthesis.speak(utter);
        return true;
      } catch {
        setSpeakingId(null);
        setError('تعذّر تشغيل القراءة الصوتية في هذا المتصفح.');
        return false;
      }
    },
    [stop]
  );

  const speakAi = useCallback(
    async (id: string, text: string) => {
      stop();
      setError(null);
      setNotice(null);
      setLoadingId(id);

      // Synchronously create the Audio element inside the user gesture for mobile autoplay compatibility
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      audioRef.current = audio;

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: text.slice(0, 800) }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || 'تعذّر توليد الشرح الصوتي السحابي.');
        }

        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        blobUrlRef.current = url;
        audio.src = url;
        audio.onended = () => {
          cleanupAudio();
          setSpeakingId(null);
        };
        audio.onerror = () => {
          cleanupAudio();
          setSpeakingId(null);
          // Smoothly try browser voice if WebView fails to decode WAV
          const ok = speakBrowser(id, text);
          if (ok) {
            setNotice('تم التحويل تلقائياً لقارئ الجهاز المحلي.');
          } else {
            setError('تعذّر تشغيل الملف الصوتي على هذا الجهاز.');
          }
        };

        setLoadingId(null);
        setSpeakingId(id);
        await audio.play();
      } catch (err) {
        cleanupAudio();
        setLoadingId(null);
        // Mobile autoplay or network failure -> transparent fallback to browser Arabic TTS
        const fallbackOk = speakBrowser(id, text);
        if (fallbackOk) {
          setNotice(
            err instanceof Error && /notallowed|play|gesture/i.test(err.message)
              ? 'حظر المتصفح تشغيل الصوت السحابي — يتم استخدام قارئ الجهاز.'
              : 'تعذّر الاتصال بالصوت السحابي — يتم استخدام قارئ الجهاز.'
          );
        } else {
          setSpeakingId(null);
          setError(err instanceof Error ? err.message : 'تعذّر توليد الصوت.');
        }
      }
    },
    [stop, cleanupAudio, speakBrowser]
  );

  return {
    speakingId,
    loadingId,
    error,
    notice,
    clearError: () => {
      setError(null);
      setNotice(null);
    },
    speakAi,
    speakBrowser,
    stop,
  };
}
