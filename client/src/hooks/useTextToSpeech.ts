import { useCallback, useEffect, useRef, useState } from 'react';

export type TtsSpeed = 0.75 | 1 | 1.25 | 1.5;

interface UseTextToSpeechOptions {
  language?: 'en' | 'ur' | 'other';
  onChunkStart?: (chunkText: string, index: number) => void;
  onFinish?: () => void;
}

function splitIntoChunks(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const rawSentences = cleaned.match(/[^.!؟۔?\n]+[.!؟۔?\n]*/g) || [cleaned];
  return rawSentences.map((s) => s.trim()).filter((s) => s.length > 0);
}

export function useTextToSpeech({
  language = 'en',
  onChunkStart,
  onFinish,
}: UseTextToSpeechOptions = {}) {
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState<TtsSpeed>(1);
  const [activeChunkText, setActiveChunkText] = useState<string>('');
  const [activeChunkIndex, setActiveChunkIndex] = useState<number>(-1);

  const chunksRef = useRef<string[]>([]);
  const indexRef = useRef<number>(0);
  const speedRef = useRef<TtsSpeed>(speed);
  const cancelledRef = useRef<boolean>(false);

  speedRef.current = speed;

  const stop = useCallback(() => {
    cancelledRef.current = true;
    if (isSupported) {
      window.speechSynthesis.cancel();
    }
    chunksRef.current = [];
    indexRef.current = 0;
    setIsPlaying(false);
    setIsPaused(false);
    setActiveChunkText('');
    setActiveChunkIndex(-1);
  }, [isSupported]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  const speakChunkAt = useCallback(
    (idx: number) => {
      if (!isSupported || cancelledRef.current) return;
      const chunks = chunksRef.current;
      if (idx >= chunks.length) {
        setIsPlaying(false);
        setIsPaused(false);
        setActiveChunkText('');
        setActiveChunkIndex(-1);
        onFinish?.();
        return;
      }

      const chunk = chunks[idx];
      indexRef.current = idx;
      setActiveChunkIndex(idx);
      setActiveChunkText(chunk);
      onChunkStart?.(chunk, idx);

      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = language === 'ur' ? 'ur-PK' : 'en-US';
      utterance.rate = speedRef.current;

      utterance.onend = () => {
        if (!cancelledRef.current) {
          speakChunkAt(idx + 1);
        }
      };

      utterance.onerror = () => {
        if (!cancelledRef.current) {
          setIsPlaying(false);
          setIsPaused(false);
        }
      };

      window.speechSynthesis.speak(utterance);
    },
    [isSupported, language, onChunkStart, onFinish],
  );

  const speak = useCallback(
    (text: string) => {
      if (!isSupported) return;
      const chunks = splitIntoChunks(text);
      if (chunks.length === 0) return;

      window.speechSynthesis.cancel();
      cancelledRef.current = false;
      chunksRef.current = chunks;
      indexRef.current = 0;
      setIsPlaying(true);
      setIsPaused(false);
      speakChunkAt(0);
    },
    [isSupported, speakChunkAt],
  );

  const pause = useCallback(() => {
    if (!isSupported || !isPlaying) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
  }, [isSupported, isPlaying]);

  const resume = useCallback(() => {
    if (!isSupported || !isPlaying) return;
    window.speechSynthesis.resume();
    setIsPaused(false);
  }, [isSupported, isPlaying]);

  const changeSpeed = useCallback(
    (nextSpeed: TtsSpeed) => {
      setSpeed(nextSpeed);
      speedRef.current = nextSpeed;
      if (isPlaying && !isPaused && chunksRef.current.length > 0 && isSupported) {
        const currentIdx = indexRef.current;
        window.speechSynthesis.cancel();
        cancelledRef.current = false;
        speakChunkAt(currentIdx);
      }
    },
    [isPlaying, isPaused, isSupported, speakChunkAt],
  );

  return {
    isSupported,
    isPlaying,
    isPaused,
    speed,
    activeChunkText,
    activeChunkIndex,
    speak,
    pause,
    resume,
    stop,
    changeSpeed,
  };
}
