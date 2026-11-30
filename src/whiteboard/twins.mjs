// Tvilling-tankar: hittar nästan identiska lappar/tickets på boardet utan AI-tjänst.
// Återanvänder samma svenska/engelska stammare som magnetsorteringen.

import {stem, tokenize} from './cluster.mjs';

function stemSet(note) {
 const raw = `${note.title ?? ''} ${note.text ?? ''}`.trim();
 const stems = new Set();
 for (const w of tokenize(raw)) stems.add(stem(w));
 return {raw: raw.toLowerCase().replace(/\s+/g, ' '), stems};
}

/**
 * Hittar par av lappar som handlar om nästan samma sak.
 * @param {Array<{id: string, kind?: string, title?: string, text?: string, masked?: boolean, pinned?: boolean}>} notes
 * @param {{threshold?: number}} [options]
 * @returns {Array<{a: string, b: string, score: number}>}
 */
export function findTwinPairs(notes, {threshold = 0.5} = {}) {
 const list = Array.isArray(notes) ? notes : Object.values(notes ?? {});
 const candidates = list
  .filter(n => !n.masked && !n.pinned && n.kind !== 'heading' && n.kind !== 'text')
  .map(n => ({id: n.id, ...stemSet(n)}))
  .filter(n => n.raw.length >= 4);

 const pairs = [];
 for (let i = 0; i < candidates.length; i++) {
  for (let j = i + 1; j < candidates.length; j++) {
   const x = candidates[i];
   const y = candidates[j];
   if (x.raw === y.raw) {
    pairs.push({a: x.id, b: y.id, score: 1});
    continue;
   }
   if (x.stems.size < 2 || y.stems.size < 2) continue;
   let inter = 0;
   for (const s of x.stems) if (y.stems.has(s)) inter++;
   if (inter < 2) continue;
   const union = x.stems.size + y.stems.size - inter;
   const score = union ? inter / union : 0;
   if (score >= threshold) pairs.push({a: x.id, b: y.id, score: Math.round(score * 100) / 100});
  }
 }
 return pairs.sort((p1, p2) => p2.score - p1.score).slice(0, 40);
}
