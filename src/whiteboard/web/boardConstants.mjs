// Delade konstanter och små hjälpare för Concept | Board (0 .innerHTML).

import {newId} from '../model.mjs';
import {pickReadableInk, resolveColorTone, THEME_PALETTE_SIZE} from '../../suite/tokens.mjs';

export const STORE = globalThis.localStorage ?? {getItem: () => null, setItem: () => {}, removeItem: () => {}};
export const SESSION = globalThis.sessionStorage ?? STORE;
export const isEmbeddedBoardHost = el =>
 Boolean(el?.hasAttribute?.('embed') || el?.hasAttribute?.('in-studio') || el?.dataset?.view === 'embedded' || el?.getAttribute?.('mode') === 'card');
export const DARK_TEXT_COLORS = ['#18181b', '#1d4ed8', '#b91c1c', '#047857', '#b45309', '#6d28d9', '#475569', '#0f172a'];
export const LIGHT_TEXT_COLORS = ['#18181b', '#38bdf8', '#fb7185', '#34d399', '#fbbf24', '#c084fc', '#cbd5e1', '#f8fafc'];
export const computeChecklistHeight = (itemCount, currentH = 220) => Math.max(Number(currentH) || 220, Math.min(920, 120 + Math.max(1, itemCount) * 34));
export const computeTableHeight = (rowCount, currentH = 260, hasGhost = true) =>
 Math.max(Number(currentH) || 220, Math.min(920, 152 + (Math.max(1, rowCount) + (hasGhost ? 1 : 0)) * 34));

export const STRUCTURED_CLIP_KINDS = new Set([
 'canvas-group',
 'deck-block',
 'deck-slide',
 'board-item',
 'note-card',
 'note-cards',
 'note-block',
 'note-blocks',
 'mindmap-nodes',
 'image'
]);

export const initials = name =>
 String(name ?? '?')
  .split(/\s+/)
  .map(w => w.match(/\p{L}|\p{N}/u)?.[0] ?? '')
  .join('')
  .slice(0, 2)
  .toUpperCase() || '?';

export const formatClock = sec => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

export function applyToneClass(el, color, {fallbackInk = false} = {}) {
 for (let i = 0; i < THEME_PALETTE_SIZE; i++) el.classList.remove(`tone-${i}`);
 delete el.dataset.tone;
 const tone = resolveColorTone(color);
 if (tone !== null) {
  el.classList.add(`tone-${tone}`);
  el.dataset.tone = String(tone);
  el.style.removeProperty('--c');
  el.style.removeProperty('--card-ink');
  return tone;
 }
 const safe = color || '#e2e8f0';
 el.style.setProperty('--c', safe);
 if (fallbackInk) el.style.setProperty('--card-ink', pickReadableInk(safe));
 else el.style.removeProperty('--card-ink');
 return null;
}

export function boardClientId() {
 let id = STORE.getItem('emergens.board.client');
 if (!id) {
  id = newId('c').replace('_', '');
  STORE.setItem('emergens.board.client', id);
 }
 return id;
}

export function playBoardChime() {
 try {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  for (const [freq, delay] of [
   [587.33, 0],
   [880, 0.14]
  ]) {
   const osc = ctx.createOscillator();
   const gain = ctx.createGain();
   osc.type = 'sine';
   osc.frequency.setValueAtTime(freq, now + delay);
   gain.gain.setValueAtTime(0.001, now + delay);
   gain.gain.exponentialRampToValueAtTime(0.08, now + delay + 0.02);
   gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.45);
   osc.connect(gain);
   gain.connect(ctx.destination);
   osc.start(now + delay);
   osc.stop(now + delay + 0.5);
  }
  setTimeout(() => ctx.close?.(), 900);
 } catch {
  // ljud är valfritt
 }
}
