// Rena HTML-mallbyggare och ljudhjälpare för <emergens-pulse> (noll .innerHTML-tilldelning).

import {getFacilitateVisibility} from '../../core/facilitate.mjs';
import {projectItemMeta} from '../../core/itemMeta.mjs';
import {escHtml} from '../../core/sanitize.mjs';
import {renderItemMetaBadgesHtml} from '../../suite/itemMetaBar.mjs';
import {
 describeSaveState,
 formatTimerMs,
 getStudioTheme,
 getThemePalette,
 getThemePaletteHexes,
 renderBulkBarHtml,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 toolFullName
} from '../../suite/tokens.mjs';
import {
 buildConstellationLayout,
 buildCrosswordLayout,
 buildPackedPosterLayout,
 computeChoiceStats,
 computePulseCheckinSummary,
 computeScaleStats,
 computeWordFrequencies,
 getUserWordVoteCount,
 hasUserContributedWord
} from '../model.mjs';

const esc = escHtml;
export const STAGE_PALETTE = ['#38bdf8', '#a855f7', '#34d399', '#fbbf24', '#f472b6', '#fb7185'];
export const CHAOS_ANGLES = [-14, 9, -6, 13, 0, -10, 7, -4, 11];
export const WAVE_EMOJIS = ['🔥', '💡', '🎯', '🚀', '👏'];
export const VIZ_MODES = [
 {id: 'crossword', label: 'Korsord'},
 {id: 'packed', label: 'Vertikal/Horisontell klump'},
 {id: 'chaos', label: 'Ordkaos'},
 {id: 'constellation', label: 'Konstellation'},
 {id: 'free', label: 'Fritt läge'}
];

export function playPulseTone(kind = 'pop') {
 try {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  const notes = kind === 'duel' ? [523.25, 659.25, 783.99] : kind === 'wave' ? [587.33, 880] : [440, 587.33];
  notes.forEach((freq, idx) => {
   const osc = ctx.createOscillator();
   const gain = ctx.createGain();
   osc.type = 'sine';
   osc.frequency.setValueAtTime(freq, now + idx * 0.055);
   gain.gain.setValueAtTime(0.05, now + idx * 0.055);
   gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.16);
   osc.connect(gain);
   gain.connect(ctx.destination);
   osc.start(now + idx * 0.055);
   osc.stop(now + idx * 0.055 + 0.18);
  });
  setTimeout(() => ctx.close().catch(() => {}), 500);
 } catch {
  // Audio blocked; ignore silently.
 }
}

export function buildPulseShellHtml({mode, surface, theme}) {
 return `<div class="pulse has-docbar" data-mode="${esc(mode)}">
 <div class="pulse-backdrop" aria-hidden="true"><div class="pulse-orb a"></div><div class="pulse-orb b"></div></div>
 <div class="pulse-surface-host">${surface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme)}</div>
 <div class="suite-watermark" aria-hidden="true" hidden></div>
 <div class="pulse-floats" aria-hidden="true"></div>
 <div class="suite-docbar"></div>
 <header class="pulse-bar"></header>
 <main class="pulse-body"></main>
 <svg class="pulse-waveform" viewBox="0 0 800 60" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0,35 Q100,10 200,35 T400,35 T600,35 T800,35" fill="none" stroke="url(#pulseWaveGrad)" stroke-width="2.5"/>
  <defs><linearGradient id="pulseWaveGrad" x1="0" x2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#34d399"/></linearGradient></defs>
 </svg>
 <footer class="pulse-foot"></footer>
 <div class="p-bulk-wrap" hidden></div>
 <div class="pulse-layer"></div>
</div>`;
}

export function buildPulseBarHtml({
 doc,
 timerLeft,
 history,
 saveState,
 view,
 hasDuel,
 compact,
 themeId,
 themePopOpen,
 isAdmin,
 soundOn,
 checkinOpen,
 checkinCount
}) {
 const themeDef = getStudioTheme(themeId);
 const saveUi = describeSaveState(saveState);
 return `<span class="pulse-suite">${esc(toolFullName('pulse'))}</span>
<h2>${esc(doc.title)}</h2>
${doc.timer ? `<span class="suite-timer">${timerLeft > 0 ? `⏱ ${formatTimerMs(timerLeft)}` : '⏱ Klar!'}</span>` : ''}
<span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-pact="undo" ${history.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button><button type="button" class="suite-history-btn" data-pact="redo" ${history.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button></span>
<button type="button" class="suite-save-btn" data-pact="save" data-save-state="${esc(saveState || 'saved')}" title="${esc(saveUi.title)}">💾 <span>${esc(saveUi.label)}</span></button>
<div class="pulse-seg" role="tablist">
 <button type="button" class="${view === 'screen' ? 'on' : ''}" data-pview="screen">Scen</button>
 <button type="button" class="${view === 'participant' ? 'on' : ''}" data-pview="participant">Svara</button>
 ${hasDuel ? `<button type="button" class="${view === 'duel' ? 'on' : ''}" data-pview="duel">Duell ⚡</button>` : ''}
</div>
<button type="button" class="p-btn" data-pact="finder" title="Infoga ord eller data (Ctrl+K)">+ Infoga</button>
<button type="button" class="p-btn${checkinOpen ? ' primary' : ''}" data-pact="checkin" title="1-trycks QR-incheckning och betyg">📍 Incheckning${checkinCount ? ` (${checkinCount})` : ''}</button>
<button type="button" class="p-btn" data-pact="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
<button type="button" class="p-btn" data-pact="qr" title="QR-kod och deltagarlänk">QR</button>
${!compact ? `<button type="button" class="p-btn" data-pact="send" title="Skicka till annan flik eller app">Skicka ↗</button>` : ''}
<div class="suite-theme-wrap">
 <button type="button" class="p-btn${themePopOpen ? ' primary' : ''}" data-pact="theme-pop" aria-haspopup="menu" aria-expanded="${themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${esc(themeDef.shortLabel)}</button>
 ${themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(themeId, {attrName: 'data-pulse-theme-opt'})}</div>` : ''}
</div>
${isAdmin && !compact ? `<button type="button" class="p-btn" data-pact="report">Rapport</button><button type="button" class="p-btn" data-pact="facilitate">Facilitera</button>` : ''}
<button type="button" class="p-btn" data-pact="sound" aria-label="Växla ljud">${soundOn ? '🔊' : '🔇'}</button>
${!compact ? `<button type="button" class="p-btn primary" data-pact="convert" title="Konvertera och öppna som ${esc(toolFullName('whiteboard'))}">Konvertera till Board →</button>` : ''}`;
}

export function buildPulseWordStageHtml(host, words, vizMode, compact) {
 if (!words.length && vizMode !== 'free') {
  return '<div class="pulse-stage"><button type="button" class="pulse-empty-cta" data-goto-answer>Väntar på ord… Klicka här för att börja svara →</button></div>';
 }
 if (vizMode === 'crossword') {
  const cw = buildCrosswordLayout(words);
  const cols = cw.bounds.maxX - cw.bounds.minX + 1;
  const rows = cw.bounds.maxY - cw.bounds.minY + 1;
  const cellMap = new Map(cw.cells.map(c => [`${c.x},${c.y}`, c]));
  let cellsHtml = '';
  for (let y = cw.bounds.minY; y <= cw.bounds.maxY; y++) {
   for (let x = cw.bounds.minX; x <= cw.bounds.maxX; x++) {
    const c = cellMap.get(`${x},${y}`);
    if (!c) {
     cellsHtml += '<span></span>';
     continue;
    }
    const uniqueWords = [];
    const seenIdx = new Set();
    for (const wIdx of c.wordIndices || []) {
     if (seenIdx.has(wIdx)) continue;
     seenIdx.add(wIdx);
     const pw = cw.placed.find(p => p.idx === wIdx);
     if (pw) uniqueWords.push(pw);
    }
    const firstWord = uniqueWords[0];
    const col = host.doc?.wordColors?.[firstWord?.word?.toLowerCase()];
    const style = col && !c.isAnchor ? ` style="border-color:${esc(col)};color:${esc(col)}"` : '';
    const keys = uniqueWords.map(w => w.word.toLowerCase());
    const isMatch = Boolean(host.highlightWordKey) && keys.includes(host.highlightWordKey);
    const isMulti = uniqueWords.length > 1;
    const cwAttr = isMulti
     ? ` data-cw-words="${esc(JSON.stringify(uniqueWords.map(w => ({word: w.word, count: w.count, dir: w.dir === 'v' ? '↓' : '→'}))))}"`
     : ` data-echo="${esc(firstWord?.word || '')}"`;
    const wordKeyAttr = firstWord ? ` data-word-key="${esc(firstWord.word.toLowerCase())}"` : '';
    const title = isMulti ? `Korsning: klicka för att välja (${uniqueWords.map(w => w.word).join(' / ')})` : `Klicka för +1 Eko: ${firstWord?.word || ''}`;
    cellsHtml += `<button type="button" class="cw-cell${c.isAnchor ? ' anchor' : ''}${isMulti ? ' is-intersection' : ''}${isMatch ? ' is-dup-match' : ''}"${style}${cwAttr}${wordKeyAttr} title="${esc(title)}">${esc(c.ch)}</button>`;
   }
  }
  const legend = cw.placed
   .slice(0, 10)
   .map(p => {
    const key = p.word.toLowerCase();
    return `<button type="button" class="${host.highlightWordKey === key ? 'is-dup-match' : ''}" data-word-key="${esc(key)}" data-echo="${esc(p.word)}" title="Klicka för +1">${esc(p.word)} (${p.count})</button>`;
   })
   .join('');
  return `<div class="pulse-stage"><div class="viz-crossword-wrap"><div class="viz-crossword" style="grid-template-columns:repeat(${cols},32px);grid-template-rows:repeat(${rows},32px)">${cellsHtml}</div><div class="cw-legend">${legend}</div></div></div>`;
 }
 if (vizMode === 'packed') {
  const poster = buildPackedPosterLayout(words, compact);
  const itemsHtml = poster.items
   .map((it, i) => {
    const key = it.word.toLowerCase();
    return `<button type="button" class="packed-word${it.vertical ? ' vertical' : ''}${host.highlightWordKey === key ? ' is-dup-match' : ''}" data-word-key="${esc(key)}" data-echo="${esc(it.word)}" style="left:${it.x}px;top:${it.y}px;width:${it.w}px;height:${it.h}px;font-size:${it.fontSize}px;--wc:${host.wordColor(it.word, i)};animation-delay:${Math.min(i * 30, 360)}ms" title="Klicka för +1 Eko (${it.count} st)">${esc(it.word)}</button>`;
   })
   .join('');
  return `<div class="pulse-stage" style="overflow:auto"><div class="viz-packed" style="width:${poster.width}px;height:${poster.height}px">${itemsHtml}</div></div>`;
 }
 if (vizMode === 'constellation') {
  const cLayout = buildConstellationLayout(words, compact);
  const center = cLayout.items[0];
  const lines = cLayout.items
   .slice(1)
   .map((p, i) => `<line class="const-line" x1="${center.x}" y1="${center.y}" x2="${p.x}" y2="${p.y}" style="animation-delay:${-i * 0.4}s"/>`)
   .join('');
  const nodes = cLayout.items
   .map((p, i) => {
    const key = p.word.toLowerCase();
    return `<button type="button" class="const-node${host.highlightWordKey === key ? ' is-dup-match' : ''}" data-word-key="${esc(key)}" data-echo="${esc(p.word)}" style="left:${p.x}px;top:${p.y}px;font-size:${p.fontSize}px;--wc:${host.wordColor(p.word, i)}" title="Gyllene vinkel-spiral (137,5°) · Klicka för +1 Eko">${esc(p.word)} <small style="opacity:.7">${p.count}</small></button>`;
   })
   .join('');
  return `<div class="pulse-stage"><div class="viz-constellation" style="width:${cLayout.width}px;height:${cLayout.height}px"><svg viewBox="0 0 ${cLayout.width} ${cLayout.height}" width="${cLayout.width}" height="${cLayout.height}" aria-hidden="true">${lines}</svg>${nodes}</div></div>`;
 }
 if (vizMode === 'free') {
  const posMap = host.doc?.wordPositions ?? {};
  let maxX = 360;
  let maxY = 220;
  const wordsHtml = words
   .map((w, i) => {
    const key = w.word.toLowerCase();
    const pos = posMap[key] || {x: 40 + (i % 4) * 165, y: 40 + Math.floor(i / 4) * 72};
    maxX = Math.max(maxX, Number(pos.x) || 0);
    maxY = Math.max(maxY, Number(pos.y) || 0);
    const size = Math.round(15 + w.weight * (compact ? 14 : 20));
    const sel = host.selectedWords.has(key);
    return `<button type="button" class="free-word${sel ? ' selected' : ''}${host.highlightWordKey === key ? ' is-dup-match' : ''}" data-word-key="${esc(key)}" data-free-word="${esc(key)}" data-word-label="${esc(w.word)}" style="left:${pos.x}px;top:${pos.y}px;font-size:${size}px;--wc:${host.wordColor(w.word, i)}">${esc(w.word)} <small style="opacity:.75">${w.count}</small></button>`;
   })
   .join('');
  const isLightMode = getStudioTheme(host.activeThemeId?.() || host.localTheme || host.getAttribute?.('theme') || 'space').mode === 'light';
  const annsHtml = Object.values(host.doc?.annotations ?? {})
   .map(a => {
    maxX = Math.max(maxX, Number(a.x) || 0);
    maxY = Math.max(maxY, Number(a.y) || 0);
    const rawColor = String(a.color || '').trim();
    const isLightInk = !rawColor || /^#(?:fff(?:fff)?|f8fafc|f1f5f9|e2e8f0)$/i.test(rawColor);
    const annColor = isLightMode && isLightInk ? 'var(--stage-ink, #0f172a)' : rawColor || 'var(--stage-ink, #f8fafc)';
    return `<div class="free-ann ${esc(a.kind)}" data-ann-id="${esc(a.id)}" style="left:${a.x}px;top:${a.y}px;color:${esc(annColor)}">${esc(a.text)}</div>`;
   })
   .join('');
  const freeW = Math.max(480, Math.round(maxX + 220));
  const freeH = Math.max(300, Math.round(maxY + 90));
  const freeAddForm = host.freeAddKind
   ? `<form class="p-free-inline-form" data-free-add-form><input type="text" name="freeAnnText" maxlength="80" placeholder="${host.freeAddKind === 'heading' ? 'Skriv rubrik…' : 'Skriv anteckning…'}" required autocomplete="off"><button type="submit" class="p-btn primary">Lägg till</button><button type="button" class="p-btn" data-free-cancel>✕</button></form>`
   : '';
  return `<div class="free-toolbar">
 <span class="suite-swatches" title="Färga markerade ord">${getThemePalette(host.localTheme || host.getAttribute('theme') || 'space')
  .map(p => `<button type="button" class="suite-swatch" data-swatch="${p.hex}" style="background:${p.hex}" aria-label="${p.label}"></button>`)
  .join('')}</span>
 <button type="button" class="p-btn" data-free-act="heading">+ Rubrik</button>
 <button type="button" class="p-btn" data-free-act="text">+ Text</button>
 ${freeAddForm}
 <span style="font-size:11.5px;opacity:.72">Dra ord, eller dra en ruta över flera ord för att flytta/färga hela gruppen</span>
</div>
<div class="pulse-stage" style="padding:0"><div class="viz-free-stage" style="min-width:100%;min-height:100%;width:${freeW}px;height:${freeH}px">${wordsHtml}${annsHtml}</div></div>`;
 }
 return `<div class="pulse-stage"><div class="viz-chaos">${words
  .map((w, i) => {
   const size = Math.round(18 + w.weight * (compact ? 22 : 34));
   const rot = CHAOS_ANGLES[i % CHAOS_ANGLES.length];
   const key = w.word.toLowerCase();
   return `<button type="button" class="chaos-word${host.highlightWordKey === key ? ' is-dup-match' : ''}" data-word-key="${esc(key)}" data-echo="${esc(w.word)}" style="font-size:${size}px;--wc:${host.wordColor(w.word, i)};--rot:${rot}deg;--del:${(i % 6) * -0.7}s" title="Klicka för +1 Eko">${esc(w.word)}<sub>${w.count}</sub></button>`;
  })
  .join('')}</div></div>`;
}

export function buildPulseCheckinCardHtml(host, {showStats = true} = {}) {
 const sum = computePulseCheckinSummary(host.doc, host.me?.id || '');
 const nums = [];
 for (let v = sum.min; v <= sum.max; v++) nums.push(v);
 const starsHtml = nums
  .map(
   v =>
    `<button type="button" class="p-btn pulse-star-btn${sum.myRating === v ? ' on' : ''}" data-prating="${v}" aria-pressed="${sum.myRating === v ? 'true' : 'false'}" title="Ge betyg ${v}/${sum.max}">★ ${v}</button>`
  )
  .join('');
 const statusHtml = sum.myCheckedIn
  ? `<span class="pulse-checkin-badge">✓ Incheckad (${esc(sum.myCheckin?.method === 'qr' ? 'QR' : 'Klick')})</span><button type="button" class="p-btn" data-pcheckout>Checka ut</button>`
  : '<button type="button" class="p-btn primary pulse-checkin-cta" data-pcheckin>📍 Checka in (1 tryck)</button>';
 const statsHtml = showStats
  ? `<span class="pulse-checkin-stats">✓ ${sum.checkinCount} incheckade · ★ ${sum.ratingCount ? `${sum.averageRating}/${sum.max} (${sum.ratingCount})` : `–/${sum.max}`}</span>`
  : '';
 return `<section class="pulse-checkin-card" aria-label="1-trycks QR-incheckning och betyg">
  <div class="pulse-checkin-row">${statusHtml}${statsHtml}</div>
  <div class="pulse-rating-row"><span class="pulse-rating-label">Betyg (${sum.min}–${sum.max}):</span><div class="pulse-rating-stars" role="group" aria-label="Betygsätt aktiviteten">${starsHtml}</div></div>
 </section>`;
}

export function buildPulseBodyHtml(host, q, qResps, contributions, vizMode, compact, isAdmin) {
 const facVis = host.doc?.facilitate && host.doc.facilitate.enabled !== false ? getFacilitateVisibility(host.doc.facilitate) : null;
 const qMeta = q?.meta
  ? projectItemMeta(q.meta, host.me?.id || '', {
     anonymous: Boolean(facVis?.anonymous),
     showVotes: facVis ? facVis.showVotes : true
    })
  : undefined;
 const qMetaHtml = renderItemMetaBadgesHtml(qMeta, {
  targetId: `question:${q.id}`,
  actorId: host.me?.id || '',
  compact: true,
  readOnly: host.me?.role === 'viewer'
 });
 const vizSwitcher =
  host.view === 'screen' && q.kind === 'wordcloud'
   ? `<div class="pulse-viz-switch" role="group" aria-label="Visualisering">${VIZ_MODES.map(v => `<button type="button" class="${vizMode === v.id ? 'on' : ''}" data-viz="${v.id}">${v.label}</button>`).join('')}</div>`
   : '';
 let bodyHtml = `<div class="pulse-stage-head">\n <h3 class="pulse-prompt">${esc(q.prompt)}</h3>\n ${qMetaHtml}\n ${vizSwitcher}\n</div>`;
 const showCheckinPanel = Boolean(host.doc?.checkinConfig?.enabled || host.checkinOpen);
 const showCheckinStats = Boolean(host.doc?.resultsVisible && (!facVis || facVis.showVotes));
 if (q.kind === 'checkin') {
  return `${bodyHtml}${buildPulseCheckinCardHtml(host, {showStats: showCheckinStats || isAdmin})}`;
 }
 if (showCheckinPanel && host.view === 'participant') {
  bodyHtml += buildPulseCheckinCardHtml(host, {showStats: showCheckinStats || isAdmin});
 }

 if (host.view === 'duel') {
  const pair = host.duelCandidates(q);
  if (!pair)
   return `${bodyHtml}<div class="pulse-stage"><span style="opacity:.7">Behöver minst 2 olika svar i ”${esc(q.prompt)}” för Topp-2-duellen!</span></div>`;
  const votes = Object.values(host.doc.duelVotes?.[q.id] ?? {});
  const aCount = votes.filter(v => v === 'a').length;
  const bCount = votes.filter(v => v === 'b').length;
  const tot = Math.max(1, aCount + bCount);
  const aPct = Math.round((aCount / tot) * 100);
  const myVote = host.doc.duelVotes?.[q.id]?.[host.me?.id];
  return `${bodyHtml}<div class="pulse-duel">
 <button type="button" class="duel-card${myVote === 'a' ? ' picked' : ''}" data-duel="a"><span style="font-size:11px;font-weight:700;opacity:.7">ALTERNATIV A</span><strong style="font-size:20px">${esc(pair[0].label)}</strong><span style="font-size:12px;opacity:.8">${esc(pair[0].meta)} · <b>${aCount} duellröster</b></span></button>
 <div class="duel-vs">VS</div>
 <button type="button" class="duel-card${myVote === 'b' ? ' picked' : ''}" data-duel="b"><span style="font-size:11px;font-weight:700;opacity:.7">ALTERNATIV B</span><strong style="font-size:20px">${esc(pair[1].label)}</strong><span style="font-size:12px;opacity:.8">${esc(pair[1].meta)} · <b>${bCount} duellröster</b></span></button>
 <div class="duel-bar"><div class="duel-bar-a" style="width:${aPct}%"></div><div class="duel-bar-b" style="width:${100 - aPct}%"></div></div>
</div>`;
 }

 if (host.view === 'participant' || !host.doc.resultsVisible) {
  if (q.kind === 'wordcloud') {
   const myWords = contributions.filter(r => r.userId === host.me?.id);
   const cloudWords = computeWordFrequencies(host.doc.responses, q.id);
   const maxVotes = Number.isFinite(host.doc?.maxVotesPerWord) ? host.doc.maxVotesPerWord : 1;
   const previewMode = host.doc.answerPreview || 'all';
   bodyHtml += `<form class="pulse-form" data-pform="word"><input type="text" name="word" maxlength="100" placeholder="Skriv 1–3 ord (t.ex. snabbare CI, fokus)…" required autocomplete="off"><button type="submit" class="p-btn primary">Skicka ord</button></form>`;
   bodyHtml += `<div class="pulse-dup-msg" data-dup-msg ${host.dupWarning ? '' : 'hidden'}>${esc(host.dupWarning)}</div>`;
   if (myWords.length) {
    bodyHtml += `<div class="my-words-list"><div class="my-words-title">Dina bidrag (${myWords.length})</div><div class="my-words-items">${myWords
     .map(r =>
      host.editingRespId === r.id
       ? `<form class="my-word-chip is-editing p-inline-edit" data-inline-edit="${esc(r.id)}"><input type="text" class="p-inline-input" name="editVal" maxlength="100" value="${esc(host.editingDraft || r.value)}" autocomplete="off" aria-label="Ändra ord"><button type="submit" class="mw-btn" title="Spara">✓</button><button type="button" class="mw-btn del" data-edit-cancel title="Avbryt">✕</button></form>`
       : `<span class="my-word-chip" data-word-key="${esc(
          String(r.value || '')
           .trim()
           .toLowerCase()
         )}"><span>${esc(r.value)}</span><button type="button" class="mw-btn" data-edit-resp="${esc(r.id)}" data-cur-val="${esc(r.value)}" title="Redigera ord inline" aria-label="Redigera ${esc(r.value)}">✎</button><button type="button" class="mw-btn del" data-del-resp="${esc(r.id)}" title="Ta bort ord" aria-label="Ta bort ${esc(r.value)}">✕</button></span>`
     )
     .join('')}</div></div>`;
   }
   if (cloudWords.length) {
    bodyHtml += `<div class="p-word-tags"><div class="my-words-title">Ord i molnet — rösta upp (${maxVotes === 0 ? 'obegränsade röster' : `max ${maxVotes} röst${maxVotes === 1 ? '' : 'er'}/ord`})</div><div class="p-word-tag-list">${cloudWords
     .map(w => {
      const key = w.word.toLowerCase();
      const myVotes = getUserWordVoteCount(host.doc, q.id, w.word, host.me?.id);
      const contributed = hasUserContributedWord(host.doc, q.id, w.word, host.me?.id);
      const maxed = maxVotes > 0 && myVotes >= maxVotes;
      return `<span class="p-word-tag${host.highlightWordKey === key ? ' is-dup-match' : ''}${myVotes > 0 ? ' is-voted' : ''}" data-word-key="${esc(key)}"><button type="button" class="p-word-tag-btn" data-echo="${esc(w.word)}" title="${maxed ? `Max ${maxVotes} nått` : `Klicka för +1 röst på ${w.word}`}"${maxed ? ' aria-disabled="true"' : ''}><span>${esc(w.word)}</span><span class="p-word-tag-count">${w.count}</span>${contributed ? '<span class="p-word-tag-own" title="Ditt eget bidrag">★</span>' : ''}<span class="p-word-tag-up">${maxed ? `✓${myVotes ? ` ${myVotes}` : ''}` : '+1'}</span></button>${myVotes > 0 ? `<button type="button" class="p-word-tag-unvote" data-unecho="${esc(w.word)}" title="Ta bort din röst" aria-label="Ta bort röst på ${esc(w.word)}">−1</button>` : ''}</span>`;
     })
     .join('')}</div></div>`;
   }
   if (host.view === 'participant' && (previewMode !== 'off' || isAdmin)) {
    const previewWords = previewMode === 'mine' ? computeWordFrequencies(myWords, q.id) : computeWordFrequencies(host.doc.responses, q.id);
    const previewLabel =
     previewMode === 'mine'
      ? 'Scen-förhandsvisning · Bara dina ord'
      : previewMode === 'off'
        ? 'Scen-förhandsvisning (Avstängd)'
        : 'Scen-förhandsvisning · Alla ord';
    bodyHtml += `<section class="pulse-answer-preview"><div class="pulse-answer-preview-head"><span>${previewLabel}</span>${
     isAdmin
      ? `<div class="pulse-preview-toggle" role="group" aria-label="Visa i Svara-förhandsvisning"><button type="button" class="${previewMode === 'all' ? 'on' : ''}" data-preview-mode="all">Alla</button><button type="button" class="${previewMode === 'mine' ? 'on' : ''}" data-preview-mode="mine">Egna</button><button type="button" class="${previewMode === 'off' ? 'on' : ''}" data-preview-mode="off">Av</button></div>`
      : ''
    }</div>${previewMode !== 'off' ? (previewWords.length ? buildPulseWordStageHtml(host, previewWords, vizMode, true) : '<div class="pulse-stage" style="min-height:110px;opacity:.65">Inga ord i förhandsvisningen ännu…</div>') : ''}</section>`;
   }
  } else if (q.kind === 'choice') {
   const myChoice = qResps.find(r => r.userId === host.me?.id)?.value;
   bodyHtml += `<div class="pulse-bars">${q.options.map(o => `<button type="button" class="p-btn choice${myChoice === o.id ? ' voted' : ''}" data-pchoice="${esc(o.id)}"><span>${esc(o.label)}</span>${myChoice === o.id ? '<span>✓ Vald</span>' : ''}</button>`).join('')}</div>`;
  } else if (q.kind === 'scale') {
   const nums = [];
   for (let v = q.min; v <= q.max; v++) nums.push(v);
   bodyHtml += `<div class="pulse-scale">${nums.map(v => `<button type="button" class="p-btn" data-pscale="${v}">${v}</button>`).join('')}</div>`;
  }
 }

 if (host.view === 'screen' && host.doc.resultsVisible) {
  if (q.kind === 'wordcloud') {
   bodyHtml += buildPulseWordStageHtml(host, computeWordFrequencies(host.doc.responses, q.id), vizMode, compact);
   if (compact) {
    bodyHtml += `<form class="pulse-form pulse-card-quick-form" data-pform="word"><input type="text" name="word" maxlength="100" placeholder="Lägg till ord direkt…" required autocomplete="off"><button type="submit" class="p-btn primary">+</button></form><div class="pulse-dup-msg" data-dup-msg ${host.dupWarning ? '' : 'hidden'}>${esc(host.dupWarning)}</div>`;
   } else {
    const latest = qResps.slice(-3).reverse();
    if (latest.length)
     bodyHtml += `<div class="pulse-ticker"><span>Senaste:</span>${latest.map(r => `<span><strong>${esc(r.value)}</strong> (${esc(r.userName || 'Kollega')})</span>`).join(' · ')}</div>`;
   }
  } else if (q.kind === 'choice') {
   bodyHtml += `<div class="pulse-bars">${computeChoiceStats(q, host.doc.responses)
    .map(
     (c, idx) =>
      `<div class="pulse-row"><div class="pulse-row-head"><span>#${idx + 1} · ${esc(c.label)}</span><span>${c.count} (${c.pct}%)</span></div><div class="pulse-track"><div class="pulse-fill" style="width:${c.pct}%"></div></div></div>`
    )
    .join('')}</div>`;
  } else if (q.kind === 'scale') {
   const st = computeScaleStats(host.doc.responses, q.id, q.min, q.max);
   bodyHtml += `<div class="pulse-scale-hero"><div><div style="font-size:12px;opacity:.7;font-weight:700">GENOMSNITT</div><div class="pulse-gauge">${st.avg} / ${q.max}</div></div><div style="font-size:13px;font-weight:700">${st.count} svar</div></div>`;
  }
  if (showCheckinPanel) {
   const ci = computePulseCheckinSummary(host.doc, host.me?.id || '');
   bodyHtml += `<div class="pulse-ticker"><span>📍 Incheckade: <strong>${ci.checkinCount} st</strong></span> · <span>★ Betyg: <strong>${ci.ratingCount ? `${ci.averageRating}/${ci.max}` : `–/${ci.max}`}</strong> (${ci.ratingCount} st)</span></div>`;
  }
 }
 return bodyHtml;
}

export function buildPulseBulkBarHtml(words, isAdmin, themeId) {
 const actions = [
  {id: 'to-board', label: '-> Board', title: 'Skicka markerade ord till Board'},
  ...(isAdmin ? [{id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade ord'}] : [])
 ];
 return `<div class="suite-bulk-bar">${renderBulkBarHtml({
  count: words.length,
  unitLabel: 'ord markerade',
  palette: getThemePaletteHexes(themeId),
  actions
 })}</div>`;
}

export function buildPulseFacilitatorHtml(doc) {
 const wm = doc.watermark ?? {preset: 'none', text: '', style: 'center', opacity: 0.08};
 const cur = Number.isFinite(doc?.maxVotesPerWord) ? doc.maxVotesPerWord : 1;
 return `<div class="p-fac-sec"><h4>Vattenmärke</h4><div class="p-fac-grid"><select name="wmPreset" class="p-btn"><option value="none"${wm.preset === 'none' ? ' selected' : ''}>Inget</option><option value="consid"${wm.preset === 'consid' ? ' selected' : ''}>Consid-logotyp</option></select><input name="wmText" type="text" placeholder="Valfri text…" value="${esc(wm.text || '')}" class="p-btn"></div><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="p-btn primary" data-fa="wm-save">Spara vattenmärke</button><button type="button" class="p-btn" data-fa="wm-clear">Ta bort</button></div></div>
 <div class="p-fac-sec"><h4>Röster per ord</h4><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${[
  {v: 1, label: '1 röst'},
  {v: 2, label: '2 röster'},
  {v: 3, label: '3 röster'},
  {v: 5, label: '5 röster'},
  {v: 0, label: 'Obegränsat'}
 ]
  .map(opt => `<button type="button" class="p-btn${cur === opt.v ? ' primary' : ''}" data-fa="limit-${opt.v}">${opt.label}</button>`)
  .join('')}</div></div>
<div class="p-fac-sec"><h4>Timer &amp; Synlighet</h4><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="p-btn" data-fa="t1">⏱ 1 min</button><button type="button" class="p-btn" data-fa="t3">⏱ 3 min</button><button type="button" class="p-btn" data-fa="t5">⏱ 5 min</button>${doc.timer ? `<button type="button" class="p-btn" data-fa="tstop">Stoppa timer</button>` : ''}<button type="button" class="p-btn" data-fa="vis">${doc.resultsVisible ? 'Dölj resultat' : 'Visa resultat'}</button></div></div>
<div class="p-fac-sec"><h4>Förhandsvisning av Scen i ”Svara”-läget</h4><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="p-btn ${(doc.answerPreview || 'all') === 'all' ? 'primary' : ''}" data-fa="pv-all">Visa allas ord</button><button type="button" class="p-btn ${doc.answerPreview === 'mine' ? 'primary' : ''}" data-fa="pv-mine">Visa bara egna ord</button><button type="button" class="p-btn ${doc.answerPreview === 'off' ? 'primary' : ''}" data-fa="pv-off">Stäng av förhandsvisning</button></div></div>
<div class="p-fac-sec"><h4>1-trycks QR-incheckning &amp; betyg</h4><div style="display:flex;gap:8px;align-items:center"><button type="button" class="p-btn ${doc.checkinConfig?.enabled ? 'primary' : ''}" data-fa="checkin-toggle">${doc.checkinConfig?.enabled ? '✓ Incheckning aktiv (stäng av)' : 'Aktivera 1-trycks incheckning'}</button></div></div>`;
}

export function buildPulseCrosswordChooserHtml(doc, questionId, choices, meId) {
 return `<div class="p-cw-chooser-head">Vilket ord vill du rösta på?</div>${choices
  .map(c => {
   const myVotes = getUserWordVoteCount(doc, questionId, c.word, meId);
   const maxV = Number.isFinite(doc?.maxVotesPerWord) ? doc.maxVotesPerWord : 1;
   const maxed = maxV > 0 && myVotes >= maxV;
   return `<button type="button" class="p-cw-pick${maxed ? ' is-maxed' : ''}" data-pick-word="${esc(c.word)}"><span>${esc(c.dir)} <strong>${esc(c.word)}</strong></span><span class="p-cw-meta">${c.count} st${myVotes ? ` · din: ${myVotes}` : ''}</span></button>`;
  })
  .join('')}`;
}
