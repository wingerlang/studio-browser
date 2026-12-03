// Snabbifyllnings-generatorer (/sample) för Board, Deck och Notes byggda ovanpå suite/datasets.mjs.
import {SV_PROJECTS, SV_ROLES, createPrng, generateSampleSchemaRows, pickSyntheticValue} from './datasets.mjs';

/** Generera sticky-notes för Concept | Board utifrån Consid | Sample. */
export function buildBoardSampleOps(doc = {}, {schema = 'konsulter', count = 6, seed = 'board_sample'} = {}) {
 const n = Math.max(1, Math.min(18, Math.trunc(Number(count) || 6)));
 const gen = generateSampleSchemaRows(schema, {rows: n, seed});
 const prng = createPrng(`${seed}::${schema}`);
 const existingCount = Object.keys(doc?.notes || {}).length;
 const colors = ['#fff3a8', '#a5d8ff', '#b2f2bb', '#ffdeeb', '#e5dbff'];
 const ops = [];
 const rows = gen?.rows?.slice(1) || [];
 for (let i = 0; i < n; i++) {
  const row = rows[i] || [pickSyntheticValue('namn', prng), prng.pick(SV_ROLES), pickSyntheticValue('stad', prng)];
  const idx = existingCount + i;
  const col = i % 3;
  const r = Math.floor(i / 3);
  ops.push({
   type: 'note.create',
   id: `n_samp_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 5)}`,
   kind: 'note',
   title: String(row[0] || `Demo ${i + 1}`),
   text: row.slice(1, 4).filter(Boolean).join(' · ') || prng.pick(SV_PROJECTS),
   x: 120 + col * 240,
   y: 120 + r * 170,
   color: colors[idx % colors.length]
  });
 }
 return ops;
}

/** Generera en live demo-slide med svenska KPI:er & exempelrader för Concept | Deck. */
export function buildDeckSampleOps(doc = {}, {schema = 'försäljning', seed = 'deck_sample', afterId = null} = {}) {
 const gen = generateSampleSchemaRows(schema, {rows: 5, seed});
 const rows = gen?.rows || [];
 const headers = gen?.headers || ['Post', 'Värde'];
 const bodyLines = rows.slice(1, 5).map(r => `• ${r.slice(0, 4).join(' — ')}`);
 const slides = Array.isArray(doc?.slides) ? doc.slides : [];
 return [
  {
   type: 'slide.add',
   ...(afterId ? {afterId} : slides.length ? {afterId: slides[slides.length - 1].id} : {}),
   layout: 'bullets',
   title: `${gen?.label || 'Consid | Sample'} (Demo)`,
   subtitle: `SYNTETISK DEMO · ${headers.slice(0, 4).join(' · ')}`,
   body: bodyLines.join('\n'),
   activate: true
  }
 ];
}

/** Generera mötesanteckning + strukturerad demo-tabell för Concept | Notes. */
export function buildNotesSampleOps(doc = {}, {schema = 'konsulter', pageId = null, seed = 'notes_sample'} = {}) {
 const targetPageId = pageId || doc?.activePageId || Object.keys(doc?.pages || {})[0];
 const gen = generateSampleSchemaRows(schema, {rows: 5, seed});
 if (!targetPageId || !gen) return [];
 const prng = createPrng(`${seed}::notes`);
 return [
  {
   type: 'block:add',
   pageId: targetPageId,
   kind: 'heading',
   level: 2,
   text: `${gen.label} · Demoanteckning (${pickSyntheticValue('stad', prng)})`
  },
  {
   type: 'block:add',
   pageId: targetPageId,
   kind: 'table',
   headers: gen.headers,
   rows: gen.rows.slice(1).map(row => row.map(v => (String(v).startsWith('=') ? '125 000 kr' : String(v))))
  }
 ];
}
