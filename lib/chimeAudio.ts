/**
 * Pure Web Audio crystalline celesta / winter chime synthesizer
 * Plays delicate bell notes on gesture transitions, photo grabs, and 5201314 unlock steps.
 */

let chimeCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!chimeCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return null;
    chimeCtx = new AudioContextClass();
  }
  if (chimeCtx.state === 'suspended') {
    chimeCtx.resume().catch(() => {});
  }
  return chimeCtx;
}

function playBellNote(freq: number, delay = 0, duration = 1.15, gainPeak = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, now);

  // Ethereal octave-plus-fifth shimmer overtone
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 2.0, now);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.22, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc1.connect(gain);
  osc2.connect(overtoneGain);
  overtoneGain.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + duration + 0.04);
  osc2.stop(now + duration + 0.04);
}

// Ascending romantic pentatonic / major-9 scale for the 7 digits of 5-2-0-1-3-1-4
const SEQUENCE_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];

export function playDigitChime(stepIndex: number) {
  const freq = SEQUENCE_NOTES[Math.min(Math.max(stepIndex, 0), SEQUENCE_NOTES.length - 1)];
  playBellNote(freq, 0, 1.35, 0.085);
  playBellNote(freq * 1.5, 0.06, 1.1, 0.032);
}

export function playModeChime() {
  playBellNote(659.25, 0, 0.85, 0.055);
  playBellNote(987.77, 0.07, 0.95, 0.04);
}

export function playPinchChime() {
  playBellNote(1174.66, 0, 0.55, 0.045);
}

export function playFinaleArpeggio() {
  const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
  notes.forEach((f, idx) => {
    playBellNote(f, idx * 0.085, 2.2, 0.075);
  });
}

export function playHeartThemeChime() {
  // Warm crystalline shimmer chord for two-hand heart color transformation + reindeer run
  const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
  notes.forEach((f, idx) => {
    playBellNote(f, idx * 0.065, 1.55, 0.062);
  });
}

export function playSwipeChime() {
  // Featherlight crisp glass flick when swiping left/right across photos
  playBellNote(1046.5, 0, 0.28, 0.034);
  playBellNote(1318.51, 0.03, 0.32, 0.024);
}
