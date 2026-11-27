import React, { useEffect, useRef } from 'react';
import { AudioData } from '../types';

interface Props {
  isPlaying: boolean;
  audioUrl?: string;
  audioRef: React.MutableRefObject<AudioData>;
  onAutoplayBlocked?: () => void;
}

/**
 * Web Audio Analyser writing directly into a shared ref (zero 60fps React re-renders)
 */
const AudioHandler: React.FC<Props> = ({ isPlaying, audioUrl, audioRef, onAutoplayBlocked }) => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const elementRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const bufferRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    if (!elementRef.current) {
      elementRef.current = new Audio();
      elementRef.current.crossOrigin = 'anonymous';
      elementRef.current.loop = true;
      (window as any).__christmasAudio = elementRef.current;
    }
  }, []);

  const isPlayingRef = useRef(isPlaying);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const unlock = () => {
      const audio = elementRef.current;
      if (!audio) return;
      if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {});
      }
      if (audio.paused) {
        if (!isPlayingRef.current) return;
        audio.muted = false;
        audio.play().catch(() => {
          audio.muted = true;
          audio.play().catch(() => {});
        });
      } else if (audio.muted) {
        audio.muted = false;
      }
    };
    document.addEventListener('pointerdown', unlock);
    return () => document.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    if (elementRef.current && audioUrl) {
      const wasPlaying = !elementRef.current.paused;
      elementRef.current.src = audioUrl;
      if (wasPlaying || isPlayingRef.current) {
        elementRef.current.play().catch((e) => console.warn('Playback failed on src change', e));
      }
    }
  }, [audioUrl]);

  useEffect(() => {
    const audio = elementRef.current;
    if (!audio) return;

    if (isPlaying) {
      if (!audioContextRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        audioContextRef.current = new AudioContextClass();
        analyserRef.current = audioContextRef.current.createAnalyser();
        analyserRef.current.fftSize = 256;
        analyserRef.current.smoothingTimeConstant = 0.82;
        bufferRef.current = new Uint8Array(analyserRef.current.frequencyBinCount);

        sourceRef.current = audioContextRef.current.createMediaElementSource(audio);
        sourceRef.current.connect(analyserRef.current);
        analyserRef.current.connect(audioContextRef.current.destination);
      }

      if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {});
      }

      if (!audio.src && audioUrl) {
        audio.src = audioUrl;
      }

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((error: any) => {
          if (error && error.name === 'NotAllowedError' && !audio.muted) {
            onAutoplayBlocked?.();
            audio.muted = true;
            audio.play().catch(() => {});
          }
        });
      }

      const update = () => {
        if (analyserRef.current && bufferRef.current) {
          analyserRef.current.getByteFrequencyData(bufferRef.current);
          const data = bufferRef.current;
          let sum = 0;
          let bassSum = 0;
          const bassBins = Math.min(18, data.length);
          for (let i = 0; i < data.length; i++) {
            sum += data[i];
            if (i < bassBins) bassSum += data[i];
          }
          audioRef.current.averageFrequency = sum / data.length;
          audioRef.current.bassFrequency = bassSum / bassBins;
          audioRef.current.frequencyData = data;
        }
        rafRef.current = requestAnimationFrame(update);
      };
      update();
    } else {
      audio.pause();
      audioRef.current.averageFrequency = 0;
      audioRef.current.bassFrequency = 0;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, audioRef, audioUrl, onAutoplayBlocked]);

  return null;
};

export default AudioHandler;
