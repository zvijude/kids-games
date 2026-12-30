export type SoundName = 'select' | 'lock' | 'right' | 'wrong' | 'lifeline' | 'win';

type Note = { frequency: number; start: number; duration: number };

// Our own short tunes, made in the browser so that the game ships no sound files. Times are in seconds.
const NOTES_BY_SOUND: Record<SoundName, Note[]> = {
  select: [{ frequency: 520, start: 0, duration: 0.09 }],
  lock: [
    { frequency: 300, start: 0, duration: 0.2 },
    { frequency: 340, start: 0.3, duration: 0.2 },
    { frequency: 380, start: 0.6, duration: 0.25 },
  ],
  right: [
    { frequency: 523, start: 0, duration: 0.14 },
    { frequency: 659, start: 0.12, duration: 0.14 },
    { frequency: 784, start: 0.24, duration: 0.35 },
  ],
  wrong: [
    { frequency: 330, start: 0, duration: 0.25 },
    { frequency: 262, start: 0.22, duration: 0.5 },
  ],
  lifeline: [
    { frequency: 660, start: 0, duration: 0.1 },
    { frequency: 880, start: 0.09, duration: 0.18 },
  ],
  win: [
    { frequency: 523, start: 0, duration: 0.16 },
    { frequency: 659, start: 0.16, duration: 0.16 },
    { frequency: 784, start: 0.32, duration: 0.16 },
    { frequency: 1047, start: 0.48, duration: 0.3 },
    { frequency: 784, start: 0.8, duration: 0.15 },
    { frequency: 1047, start: 0.96, duration: 0.6 },
  ],
};

const PEAK_VOLUME = 0.25;

let audioContext: AudioContext | null = null;

/** Called only from the flow of a touch: a browser does not let a page make sound before one. */
export function playSound(soundName: SoundName): void {
  try {
    audioContext ??= new AudioContext();
    void audioContext.resume();
    for (const { frequency, start, duration } of NOTES_BY_SOUND[soundName]) {
      const startTime = audioContext.currentTime + start;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(PEAK_VOLUME, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration);
    }
  } catch {
    // A phone without web audio plays in silence.
  }
}
