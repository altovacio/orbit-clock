import React, { useRef, useCallback, createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { BASE_NOTES, SCALE_PATTERNS } from "@/config/orbitConfig";

function generateScaleFrequencies(
  rootNote: string,
  scaleType: keyof typeof SCALE_PATTERNS,
  octaves: number = 3
): number[] {
  // Split note into name and octave (e.g. "C#4" -> ["C#", "4"])
  const [notePart, octaveStr] = rootNote.split(/(\d+)/);
  const octave = parseInt(octaveStr) || 4;

  // Convert note name to match BASE_NOTES keys (C# -> CSharp)
  const noteName = notePart.replace(/#/g, 'Sharp') as keyof typeof BASE_NOTES;
  const baseFreq = BASE_NOTES[noteName] * Math.pow(2, octave - 4);

  const pattern = SCALE_PATTERNS[scaleType];
  const frequencies: number[] = [];

  for (let octave = 0; octave < octaves; octave++) {
    pattern.forEach(interval => {
      // Add 12 semitones for each octave
      const totalInterval = interval + (12 * octave);
      frequencies.push(baseFreq * Math.pow(2, totalInterval / 12));
    });
  }

  return frequencies;
}

interface AudioContextType {
  isMuted: boolean;
  toggleMute: () => void;
  playSound: (orbitIndex: number) => void;
  setScale: (rootNote: string, scaleType: keyof typeof SCALE_PATTERNS) => void;
  currentScale: {
    rootNote: string;
    scaleType: keyof typeof SCALE_PATTERNS;
  };
}

const AudioContext = createContext<AudioContextType | null>(null);

interface AudioProviderProps {
  children: ReactNode;
}

export function AudioProvider({ children }: AudioProviderProps) {
  const [isContextReady, setIsContextReady] = useState(false);
  const audioContextRef = useRef<AudioContext>();
  const [isMuted, setIsMuted] = useState(true);
  const [currentScale, setCurrentScale] = useState({
    rootNote: 'C4',
    scaleType: 'majorPentatonic' as keyof typeof SCALE_PATTERNS,
  });

  // Persistent master gain node — all oscillators connect here instead of destination
  const masterGainRef = useRef<GainNode>();
  // Cached frequency table — only regenerated when scale changes
  const frequenciesRef = useRef<number[]>([]);

  // Recompute cached frequencies when scale changes
  useEffect(() => {
    frequenciesRef.current = generateScaleFrequencies(
      currentScale.rootNote, currentScale.scaleType, 3
    );
  }, [currentScale.rootNote, currentScale.scaleType]);

  const initializeAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      setIsContextReady(true);

      // Create persistent master gain node
      masterGainRef.current = audioContextRef.current.createGain();
      masterGainRef.current.gain.value = 1;
      masterGainRef.current.connect(audioContextRef.current.destination);

      // Create and connect a silent oscillator to unlock audio on iOS
      const oscillator = audioContextRef.current.createOscillator();
      const gainNode = audioContextRef.current.createGain();
      gainNode.gain.value = 0;
      oscillator.connect(gainNode);
      gainNode.connect(audioContextRef.current.destination);
      oscillator.start();
      setTimeout(() => oscillator.stop(), 100);
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (!audioContextRef.current) {
      initializeAudioContext();
      setIsMuted(false);
      return;
    }

    if (isMuted) {
      audioContextRef.current.resume();
    } else {
      audioContextRef.current.suspend();
    }
    setIsMuted(!isMuted);
  }, [initializeAudioContext, isMuted]);

  useEffect(() => {
    const handleFirstInteraction = () => {
      initializeAudioContext();
      window.removeEventListener('touchstart', handleFirstInteraction);
      window.removeEventListener('click', handleFirstInteraction);
    };

    window.addEventListener('touchstart', handleFirstInteraction, { once: true });
    window.addEventListener('click', handleFirstInteraction, { once: true });

    return () => {
      window.removeEventListener('touchstart', handleFirstInteraction);
      window.removeEventListener('click', handleFirstInteraction);
    };
  }, [initializeAudioContext]);

  const playSound = useCallback((orbitIndex: number) => {
    if (!audioContextRef.current || !masterGainRef.current || isMuted) return;

    try {
      const frequencies = frequenciesRef.current;
      if (!frequencies.length) return;

      const freq = frequencies[orbitIndex % frequencies.length];
      if (typeof freq !== 'number' || !isFinite(freq)) return;

      const ctx = audioContextRef.current;
      const now = ctx.currentTime;

      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = freq;

      // Quick attack, slow release for a star-like shimmer
      gainNode.gain.setValueAtTime(0, now);
      gainNode.gain.linearRampToValueAtTime(0.15, now + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

      // Connect to master gain instead of destination directly
      oscillator.connect(gainNode);
      gainNode.connect(masterGainRef.current);

      oscillator.start(now);
      oscillator.stop(now + 0.5);

      oscillator.onended = () => {
        oscillator.disconnect();
        gainNode.disconnect();
      };
    } catch (error) {
      console.error('Audio playback error:', error);
    }
  }, [isMuted]);

  const setScale = useCallback((rootNote: string, scaleType: keyof typeof SCALE_PATTERNS) => {
    setCurrentScale({ rootNote, scaleType });
  }, []);

  const value = {
    isMuted,
    toggleMute,
    playSound,
    setScale,
    currentScale,
  };

  return React.createElement(AudioContext.Provider, { value }, children);
}

export function useAudioContext() {
  const context = useContext(AudioContext);
  if (!context) {
    throw new Error('useAudioContext must be used within an AudioProvider');
  }
  return context;
}
