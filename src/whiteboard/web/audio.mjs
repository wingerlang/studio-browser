// Opt-in pentatonisk Web Audio-ljudbild för Live Board (avstängd som standard).

const KEY = 'emergens.board.sound';

export function isSoundEnabled() {
 try {
  return globalThis.localStorage?.getItem(KEY) === '1';
 } catch {
  return false;
 }
}

export function setSoundEnabled(on) {
 try {
  globalThis.localStorage?.setItem(KEY, on ? '1' : '0');
 } catch {
  // ignoreras i begränsad miljö
 }
}

const CHORDS = {
 note: [523.25],
 vote: [587.33, 783.99],
 merge: [523.25, 659.25, 783.99],
 reveal: [523.25, 659.25, 783.99, 1046.5],
 timer: [587.33, 880]
};

export function playTone(kind = 'note', {force = false} = {}) {
 if (!force && !isSoundEnabled()) return;
 try {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const freqs = CHORDS[kind] ?? CHORDS.note;
  const now = ctx.currentTime;
  freqs.forEach((freq, idx) => {
   const osc = ctx.createOscillator();
   const gain = ctx.createGain();
   const start = now + idx * 0.08;
   osc.type = 'sine';
   osc.frequency.setValueAtTime(freq, start);
   gain.gain.setValueAtTime(0.001, start);
   gain.gain.exponentialRampToValueAtTime(0.055, start + 0.02);
   gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
   osc.connect(gain);
   gain.connect(ctx.destination);
   osc.start(start);
   osc.stop(start + 0.42);
  });
  setTimeout(() => ctx.close?.(), 900);
 } catch {
  // ljud är valfritt
 }
}
