// Kontroller för realtid, fritt läge, kroppsinteraktioner, sökning, modaler och kommandon i <emergens-pulse> (noll .innerHTML).

import {connectRealtime} from '../../realtime/client.mjs';
import {flashCopiedElement, pushClipboardEntry, writeClipboardEntryToNative} from '../../suite/clipboardHistory.mjs';
import {bindItemMetaBarDelegation} from '../../suite/itemMetaBar.mjs';
import {bindRemoteBatchUndo, matchesSearchFilter, normalizeStudioThemeId, toggleSelection} from '../../suite/tokens.mjs';
import {applyPulseOp, applyPulsePatch} from '../model.mjs';
import {WAVE_EMOJIS, playPulseTone} from './pulseRenderer.mjs';

export const LOCKED_PULSE_OPS = new Set([
 'response.submit',
 'response.update',
 'response.delete',
 'word.echo',
 'word.vote',
 'duel.vote',
 'annotation.create',
 'annotation.update',
 'annotation.delete',
 'word.color',
 'word.move',
 'checkin.submit',
 'checkin.checkout',
 'checkin.rate'
]);

export function connectPulseRealtime(host) {
 const wsBase = host.server.replace(/^http/, 'ws');
 const ticket = host.getAttribute('ticket') || undefined;
 const adminKey = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || undefined;
 const name = host.getAttribute('name') || localStorage.getItem('emergens.board.name') || 'Deltagare';
 const rt = connectRealtime({
  url: `${wsBase}/ws`,
  room: host.roomId,
  hello: {ticket, adminKey, name},
  reducer: {apply: (doc, op, me) => applyPulseOp(doc, op, me), patch: applyPulsePatch}
 });
 host.rt = rt;
 bindRemoteBatchUndo(rt, host.history, {
  onBatch: info => {
   if (info?.label) host.spawnFloat(`✓ ${info.label}`);
  }
 });
 rt.on('welcome', (msg, initialDoc) => {
  host.me = msg?.me ?? rt.me;
  host.docAccess = msg?.meta?.access ?? host.docAccess;
  host.doc = initialDoc ?? msg?.doc ?? host.doc;
  host.lastReactions = {...(host.doc?.reactions ?? {})};
  host.render();
 });
 rt.on('doc', doc => {
  const nextR = doc?.reactions ?? {};
  for (const em of WAVE_EMOJIS) {
   if ((Number(nextR[em]) || 0) > (Number(host.lastReactions[em]) || 0)) host.spawnFloat(em);
  }
  host.lastReactions = {...nextR};
  host.doc = doc;
  host.render();
  host.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'pulse', room: host.roomId}}));
  host.dispatchEvent(new CustomEvent('studio-source-updated', {bubbles: true, composed: true, detail: {tool: 'pulse', roomId: host.roomId, doc: host.doc}}));
 });
 rt.on('signal', (kind, data) => {
  if (kind === 'access-changed' && data?.access) {
   host.docAccess = data.access;
   host.docBar?.sync();
  }
 });
 rt.on('saveState', st => {
  host.saveState = st || 'saved';
  host.updateSaveUi();
 });
}

export function buildPulseUndoEntry(host, operation) {
 if (!host.doc || !operation?.type) return null;
 const run = o => host.op(o, {skipHistory: true});
 if (operation.type === 'response.update' && operation.id) {
  const prev = (host.doc.responses ?? []).find(r => r.id === operation.id);
  if (!prev) return null;
  return {undo: () => run({type: 'response.update', id: operation.id, value: prev.value}), redo: () => run(operation)};
 }
 if (operation.type === 'word.color' && Array.isArray(operation.words)) {
  const prevColors = {...(host.doc.wordColors ?? {})};
  return {
   undo: async () => {
    for (const w of operation.words) await run({type: 'word.color', words: [w], color: prevColors[String(w).toLowerCase()] ?? null});
    return true;
   },
   redo: () => run(operation)
  };
 }
 if (operation.type === 'layout.set' && operation.vizMode) {
  const prevViz = host.doc.vizMode || 'crossword';
  return {undo: () => run({type: 'layout.set', vizMode: prevViz}), redo: () => run(operation)};
 }
 if (operation.type === 'preview.set' && operation.mode) {
  const prevMode = host.doc.answerPreview || 'all';
  return {undo: () => run({type: 'preview.set', mode: prevMode}), redo: () => run(operation)};
 }
 if (operation.type === 'votes.limit.set' && Number.isFinite(operation.maxVotesPerWord)) {
  const prevLimit = Number.isFinite(host.doc.maxVotesPerWord) ? host.doc.maxVotesPerWord : 1;
  return {undo: () => run({type: 'votes.limit.set', maxVotesPerWord: prevLimit}), redo: () => run(operation)};
 }
 return null;
}

export function handlePulseCommandCollect(host, e) {
 const collector = e.detail;
 if (!collector || !host.doc) return;
 collector.setCapability('openQr', () => host.openPulseQrModal());
 collector.addLiveAction({
  id: 'pulse-checkin',
  title: '1-trycks QR-incheckning + betyg',
  subtitle: 'Checka in deltagare och samla 1–5 betyg',
  icon: '📍',
  aliases: ['checkin', 'checka-in', 'incheckning', 'närvaro', 'betyg'],
  run: () => {
   host.checkinOpen = !host.checkinOpen;
   host.render();
  }
 });
 collector.addLiveAction({
  id: 'pulse-qr',
  title: 'Deltagar-QR (Svara-läge)',
  subtitle: 'Öppna QR-kod som tar deltagare direkt till Svara',
  icon: '📱',
  aliases: ['qr', 'svara', 'participant'],
  run: () => host.openPulseQrModal()
 });
 if (host.me?.role === 'admin') {
  const visible = Boolean(host.doc.resultsVisible);
  collector.addLiveAction({
   id: 'pulse-results',
   title: visible ? 'Dölj resultat för deltagare' : 'Visa resultat live för deltagare',
   subtitle: 'Styr om deltagare ser live-resultat i Svara-läget',
   icon: visible ? '👁' : '🙈',
   badge: visible ? 'Synlig' : 'Dold',
   active: visible,
   aliases: ['resultat', 'results'],
   run: () => void host.op({type: 'results.toggle'})
  });
 }
 collector.addMoveAction({
  id: 'pulse-to-board-convert',
  title: 'Konvertera Puls till Board',
  subtitle: 'Skapa komplett Board av ordmoln & omröstningar',
  icon: '🧩',
  aliases: ['board', 'konvertera', 'convert'],
  run: () => host.convertToBoard()
 });
 for (const t of [
  {tool: 'whiteboard', label: 'Skicka ord till Board', aliases: ['board', 'whiteboard']},
  {tool: 'notes', label: 'Skicka ord till Notes', aliases: ['notes']},
  {tool: 'mindmap', label: 'Skicka ord till Mind', aliases: ['mind', 'mindmap']},
  {tool: 'deck', label: 'Skicka ord till Deck', aliases: ['deck', 'slides']}
 ]) {
  collector.addMoveAction({
   id: `pulse-send:${t.tool}`,
   title: t.label,
   subtitle: host.doc.title || 'Pulse',
   icon: '↗',
   aliases: t.aliases,
   run: () => host.sendToTarget(t.tool, 'copy')
  });
 }
}

export function applyPulseSearchState(host) {
 if (!host.wrapEl || !host._searchCtrl || !host.doc) return;
 const active = host._searchCtrl.isActive();
 const f = host._searchCtrl.getState();
 host.wrapEl.dataset.searchActive = active ? 'on' : 'off';
 host.wrapEl.dataset.searchMode = f.mode || 'dim';
 const qId = host.doc.activeQuestionId;
 const qResps = (host.doc.responses ?? []).filter(r => r.questionId === qId);
 const els = [...(host.bodyEl?.querySelectorAll('[data-word-key]') ?? [])];
 const matched = [];
 for (const el of els) {
  const key = el.dataset.wordKey;
  el.classList.toggle('p-multi-selected', host.selectedWords.has(key));
  const contribs = qResps
   .filter(
    r =>
     String(r.value || '')
      .trim()
      .toLowerCase() === key
   )
   .map(r => r.userId || r.userName)
   .filter(Boolean);
  const ok = !active || matchesSearchFilter({searchText: el.dataset.wordLabel || el.textContent || key, type: 'word', contributors: contribs}, f);
  el.dataset.searchMatch = ok ? 'true' : 'false';
  delete el.dataset.searchCurrent;
  if (ok) matched.push(el);
 }
 host._searchCtrl.setStats(active ? matched.length : 0, els.length, host._searchCursor);
 if (active && matched.length) matched[Math.min(host._searchCursor, matched.length - 1)].dataset.searchCurrent = 'true';
}

export function handlePulseFreePointerDown(host, stage, e) {
 e.stopPropagation();
 const rect = stage.getBoundingClientRect();
 const scale = rect.width / (stage.offsetWidth || rect.width || 1) || 1;
 const wordEl = e.target.closest('[data-free-word]');
 const annEl = e.target.closest('[data-ann-id]');
 if (annEl) {
  const id = annEl.dataset.annId;
  const startX = e.clientX;
  const startY = e.clientY;
  const ox = parseInt(annEl.style.left, 10) || 40;
  const oy = parseInt(annEl.style.top, 10) || 40;
  const move = ev => {
   annEl.style.left = `${Math.max(8, Math.round(ox + (ev.clientX - startX) / scale))}px`;
   annEl.style.top = `${Math.max(8, Math.round(oy + (ev.clientY - startY) / scale))}px`;
  };
  const up = ev => {
   globalThis.removeEventListener('pointermove', move);
   globalThis.removeEventListener('pointerup', up);
   host.op({
    type: 'annotation.update',
    id,
    x: Math.max(8, Math.round(ox + (ev.clientX - startX) / scale)),
    y: Math.max(8, Math.round(oy + (ev.clientY - startY) / scale))
   });
  };
  globalThis.addEventListener('pointermove', move);
  globalThis.addEventListener('pointerup', up);
  return;
 }
 if (wordEl) {
  const key = wordEl.dataset.freeWord;
  if (!e.shiftKey && !host.selectedWords.has(key)) {
   host.selectedWords = new Set([key]);
   stage.querySelectorAll('.free-word').forEach(el => el.classList.toggle('selected', el.dataset.freeWord === key));
  } else if (e.shiftKey) {
   if (host.selectedWords.has(key)) host.selectedWords.delete(key);
   else host.selectedWords.add(key);
   wordEl.classList.toggle('selected', host.selectedWords.has(key));
  }
  const origins = new Map(
   [...host.selectedWords].map(k => {
    const el = stage.querySelector(`[data-free-word="${CSS.escape(k)}"]`);
    return [k, {el, x: parseInt(el?.style.left || '40', 10), y: parseInt(el?.style.top || '40', 10)}];
   })
  );
  const sx = e.clientX;
  const sy = e.clientY;
  let moved = false;
  const move = ev => {
   const dx = (ev.clientX - sx) / scale;
   const dy = (ev.clientY - sy) / scale;
   if (Math.abs(ev.clientX - sx) > 3 || Math.abs(ev.clientY - sy) > 3) moved = true;
   for (const [, info] of origins) {
    if (!info.el) continue;
    info.el.style.left = `${Math.max(8, Math.round(info.x + dx))}px`;
    info.el.style.top = `${Math.max(8, Math.round(info.y + dy))}px`;
   }
  };
  const up = ev => {
   globalThis.removeEventListener('pointermove', move);
   globalThis.removeEventListener('pointerup', up);
   if (!moved) return;
   const dx = (ev.clientX - sx) / scale;
   const dy = (ev.clientY - sy) / scale;
   const moves = {};
   for (const [k, info] of origins) moves[k] = {x: Math.max(8, Math.round(info.x + dx)), y: Math.max(8, Math.round(info.y + dy))};
   host.op({type: 'word.move', moves});
  };
  globalThis.addEventListener('pointermove', move);
  globalThis.addEventListener('pointerup', up);
  return;
 }

 const startX = (e.clientX - rect.left) / scale;
 const startY = (e.clientY - rect.top) / scale;
 const box = document.createElement('div');
 box.className = 'free-marquee';
 stage.append(box);
 const move = ev => {
  const curX = (ev.clientX - rect.left) / scale;
  const curY = (ev.clientY - rect.top) / scale;
  box.style.left = `${Math.min(startX, curX)}px`;
  box.style.top = `${Math.min(startY, curY)}px`;
  box.style.width = `${Math.abs(curX - startX)}px`;
  box.style.height = `${Math.abs(curY - startY)}px`;
 };
 const up = ev => {
  globalThis.removeEventListener('pointermove', move);
  globalThis.removeEventListener('pointerup', up);
  const curX = (ev.clientX - rect.left) / scale;
  const curY = (ev.clientY - rect.top) / scale;
  const minX = Math.min(startX, curX);
  const maxX = Math.max(startX, curX);
  const minY = Math.min(startY, curY);
  const maxY = Math.max(startY, curY);
  box.remove();
  const nextSel = new Set();
  stage.querySelectorAll('.free-word').forEach(el => {
   const hit = el.offsetLeft + el.offsetWidth >= minX && el.offsetLeft <= maxX && el.offsetTop + el.offsetHeight >= minY && el.offsetTop <= maxY;
   el.classList.toggle('selected', hit);
   if (hit) nextSel.add(el.dataset.freeWord);
  });
  host.selectedWords = nextSel;
 };
 globalThis.addEventListener('pointermove', move);
 globalThis.addEventListener('pointerup', up);
}

export function wirePulseBodyAfterRender(host, q, qResps, {typingWord, typingInline, typingFree}) {
 host._metaDetach?.();
 host._metaDetach = bindItemMetaBarDelegation(host.bodyEl, {
  getPopoverHost: () => host.layerEl || host.root || host.bodyEl,
  getActorId: () => host.me?.id || 'anon',
  getActorRole: () => host.me?.role || 'member',
  canEdit: () => host.me?.role === 'admin',
  isReadOnly: () => host.me?.role === 'viewer',
  getMeta: targetId => {
   const tid = String(targetId || '');
   if (tid.startsWith('question:')) return host.doc?.questions?.[tid.slice(9)]?.meta;
   if (tid.startsWith('response:')) return (host.doc?.responses || []).find(r => r.id === tid.slice(9))?.meta;
   if (tid.startsWith('annotation:')) return host.doc?.annotations?.[tid.slice(11)]?.meta;
   if (tid.startsWith('word:')) return host.doc?.wordMeta?.[tid.slice(5)];
   return host.doc?.questions?.[q?.id]?.meta;
  },
  onOp: async op => {
   await host.op(op);
   const tid = String(op?.targetId || '');
   if (tid.startsWith('question:')) return host.doc?.questions?.[tid.slice(9)]?.meta;
   if (tid.startsWith('response:')) return (host.doc?.responses || []).find(r => r.id === tid.slice(9))?.meta;
   if (tid.startsWith('annotation:')) return host.doc?.annotations?.[tid.slice(11)]?.meta;
   if (tid.startsWith('word:')) return host.doc?.wordMeta?.[tid.slice(5)];
   return undefined;
  }
 });
 const inlineEditForm = host.bodyEl.querySelector('[data-inline-edit]');
 if (inlineEditForm) {
  const editInput = inlineEditForm.querySelector('input[name="editVal"]');
  if (editInput) {
   if (typingInline) {
    editInput.value = typingInline.val;
    editInput.focus();
    if (typingInline.start !== null) editInput.setSelectionRange(typingInline.start, typingInline.end);
   } else {
    editInput.focus();
    editInput.select();
   }
   editInput.oninput = () => {
    host.editingDraft = editInput.value;
   };
   editInput.onkeydown = ev => {
    if (ev.key === 'Escape') {
     ev.preventDefault();
     ev.stopPropagation();
     host.editingRespId = null;
     host.editingDraft = '';
     host.render();
    }
   };
  }
  inlineEditForm.onsubmit = async ev => {
   ev.preventDefault();
   const id = inlineEditForm.dataset.inlineEdit;
   const nextVal = (editInput ? editInput.value : '').trim().replace(/\s+/g, ' ');
   if (!nextVal) return;
   const res = await host.op({type: 'response.update', id, value: nextVal});
   if (res && res.ok === false) {
    host.dupWarning = res.error || `”${nextVal}” finns redan i dina bidrag.`;
    return void host.highlightMatchingWord(nextVal.toLowerCase());
   }
   host.dupWarning = '';
   host.editingRespId = null;
   host.editingDraft = '';
   host.render();
  };
 }

 const freeAddForm = host.bodyEl.querySelector('[data-free-add-form]');
 if (freeAddForm) {
  const freeInp = freeAddForm.querySelector('input[name="freeAnnText"]');
  if (freeInp) {
   if (typingFree) {
    freeInp.value = typingFree.val;
    freeInp.focus();
    if (typingFree.start !== null) freeInp.setSelectionRange(typingFree.start, typingFree.end);
   } else freeInp.focus();
  }
  freeAddForm.onsubmit = ev => {
   ev.preventDefault();
   const txt = (freeInp ? freeInp.value : '').trim();
   const kind = host.freeAddKind || 'heading';
   host.freeAddKind = null;
   if (txt) void host.op({type: 'annotation.create', kind, text: txt, x: 60, y: 60});
   else host.render();
  };
 }

 const wordForm = host.bodyEl.querySelector('[data-pform=word]');
 if (wordForm) {
  const input = wordForm.querySelector('input[name="word"]');
  if (typingWord && input) {
   input.value = typingWord.val;
   input.focus();
   if (typingWord.start !== null) input.setSelectionRange(typingWord.start, typingWord.end);
  }
  const existingSet = new Set(
   qResps
    .map(r =>
     String(r.value || '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase()
    )
    .filter(Boolean)
  );
  if (input) {
   input.oninput = () => {
    const norm = input.value.trim().replace(/\s+/g, ' ').toLowerCase();
    input.classList.remove('is-duplicate');
    const lastToken = norm.split(',').pop()?.trim() || '';
    if (lastToken && existingSet.has(lastToken)) host.syncWordHighlights(lastToken);
    else {
     host.syncWordHighlights(host.highlightWordKey);
     if (host.dupWarning) {
      host.dupWarning = '';
      const msgEl = host.bodyEl.querySelector('[data-dup-msg]');
      if (msgEl) msgEl.hidden = true;
     }
    }
   };
  }
  wordForm.onsubmit = async e => {
   e.preventDefault();
   const val = (input ? input.value : wordForm.word.value).trim().replace(/\s+/g, ' ');
   if (!val) return;
   const enteredParts = val
    .split(',')
    .map(s => s.trim().replace(/\s+/g, ' '))
    .filter(Boolean);
   const dupWord = enteredParts.find(w => existingSet.has(w.toLowerCase()));
   if (dupWord) {
    host.dupWarning = `”${dupWord}” finns redan i molnet — rösta upp den markerade taggen nedan i stället!`;
    const msgEl = host.bodyEl.querySelector('[data-dup-msg]');
    if (msgEl) {
     msgEl.textContent = host.dupWarning;
     msgEl.hidden = false;
    }
    if (input) {
     input.classList.remove('is-duplicate');
     void input.offsetWidth;
     input.classList.add('is-duplicate');
     input.focus();
     input.select();
    }
    return void host.highlightMatchingWord(dupWord.toLowerCase());
   }
   host.dupWarning = '';
   if (input) {
    input.classList.remove('is-duplicate');
    input.value = '';
    input.focus();
   }
   const res = await host.op({type: 'response.submit', questionId: q.id, value: val});
   if (res && res.ok === false) {
    const matched = res.duplicateWord || val;
    host.dupWarning = res.error || `”${matched}” finns redan — rösta upp i stället!`;
    const msgEl = host.bodyEl.querySelector('[data-dup-msg]');
    if (msgEl) {
     msgEl.textContent = host.dupWarning;
     msgEl.hidden = false;
    }
    return void host.highlightMatchingWord(matched.toLowerCase());
   }
   if (host.soundOn) playPulseTone('pop');
  };
 }

 host.bodyEl.oncontextmenu = e => {
  if (e.target.closest('input, textarea, select')) return;
  e.preventDefault();
  e.stopPropagation();
  const wordHolder = e.target.closest('[data-echo], [data-word-key], [data-free-word]');
  host.openPulseContextMenu(e.clientX, e.clientY, wordHolder?.dataset.echo || wordHolder?.dataset.wordLabel || wordHolder?.dataset.wordKey || '');
 };

 host.bodyEl.onclick = e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
   if (e.target.closest?.('input, textarea, select, a[href]')) return;
   const selText = host.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
   if (selText.trim()) return;
   const copyEl = e.target.closest('[data-word-key], [data-echo], [data-pchoice], [data-free-word], .p-resp-item, .p-q-prompt');
   const txt =
    copyEl?.dataset?.echo || copyEl?.dataset?.wordLabel || copyEl?.dataset?.pchoice || copyEl?.dataset?.wordKey || copyEl?.textContent?.trim?.() || '';
   if (copyEl && txt) {
    e.preventDefault();
    e.stopPropagation();
    const entry = pushClipboardEntry({kind: 'text', sourceTool: 'pulse', sourceTitle: host.doc?.title || 'Pulse', preview: txt.slice(0, 140), plainText: txt});
    if (entry) writeClipboardEntryToNative(entry, null);
    flashCopiedElement(copyEl);
    return void host.spawnFloat('Kopierade ✓');
   }
  }
  const shiftWord = e.shiftKey ? e.target.closest('[data-word-key]')?.dataset.wordKey : null;
  if (shiftWord) {
   e.preventDefault();
   e.stopPropagation();
   host.selectedWords = toggleSelection(host.selectedWords, shiftWord, {additive: true});
   return void host.render();
  }
  if (e.target.closest('[data-goto-answer]')) {
   host.view = 'participant';
   host.render();
   return void requestAnimationFrame(() => host.bodyEl?.querySelector('input[name="word"]')?.focus());
  }
  const pvMode = e.target.closest('[data-preview-mode]')?.dataset.previewMode;
  if (pvMode) return host.op({type: 'preview.set', mode: pvMode});
  const vizBtn = e.target.closest('[data-viz]')?.dataset.viz;
  if (vizBtn) {
   host.localViz = vizBtn;
   const opRes = host.op({type: 'layout.set', vizMode: vizBtn});
   if (!host.rt) return void opRes;
   if (host.me?.role !== 'admin') host.render();
   return;
  }
  const swatch = e.target.closest('[data-swatch]')?.dataset.swatch;
  if (swatch) {
   const targets = [...host.selectedWords];
   if (targets.length) host.op({type: 'word.color', words: targets, color: swatch});
   return;
  }
  const freeAct = e.target.closest('[data-free-act]')?.dataset.freeAct;
  if (freeAct === 'heading' || freeAct === 'text') {
   host.freeAddKind = freeAct;
   return void host.render();
  }
  if (e.target.closest('[data-free-cancel]')) {
   host.freeAddKind = null;
   return void host.render();
  }
  const cwCell = e.target.closest('[data-cw-words]');
  if (cwCell) return void host.openCrosswordChooser(cwCell, q.id, cwCell.dataset.cwWords);
  const echoWord = e.target.closest('[data-echo]')?.dataset.echo;
  if (echoWord) return void host.tryEchoWord(q.id, echoWord, 1);
  const unechoWord = e.target.closest('[data-unecho]')?.dataset.unecho;
  if (unechoWord) return void host.tryEchoWord(q.id, unechoWord, -1);
  const ch = e.target.closest('[data-pchoice]')?.dataset.pchoice;
  if (ch) {
   if (host.soundOn) playPulseTone('pop');
   return host.op({type: 'response.submit', questionId: q.id, value: ch});
  }
  const sc = e.target.closest('[data-pscale]')?.dataset.pscale;
  if (sc) {
   if (host.soundOn) playPulseTone('pop');
   return host.op({type: 'response.submit', questionId: q.id, value: Number(sc)});
  }
  const duel = e.target.closest('[data-duel]')?.dataset.duel;
  if (duel) {
   if (host.soundOn) playPulseTone('duel');
   return host.op({type: 'duel.vote', questionId: q.id, side: duel});
  }
  if (e.target.closest('[data-pcheckin]')) {
   if (host.soundOn) playPulseTone('wave');
   return host.op({type: 'checkin.submit', method: host.checkinQrMode ? 'qr' : 'click'});
  }
  if (e.target.closest('[data-pcheckout]')) {
   return host.op({type: 'checkin.checkout'});
  }
  const ratingVal = e.target.closest('[data-prating]')?.dataset.prating;
  if (ratingVal !== undefined) {
   if (host.soundOn) playPulseTone('pop');
   return host.op({type: 'checkin.rate', rating: Number(ratingVal), autoCheckin: true, method: host.checkinQrMode ? 'qr' : 'click'});
  }
  const editRespBtn = e.target.closest('[data-edit-resp]');
  if (editRespBtn) {
   host.editingRespId = editRespBtn.dataset.editResp;
   host.editingDraft = editRespBtn.dataset.curVal || '';
   return void host.render();
  }
  if (e.target.closest('[data-edit-cancel]')) {
   host.editingRespId = null;
   host.editingDraft = '';
   return void host.render();
  }
  const delRespBtn = e.target.closest('[data-del-resp]');
  if (delRespBtn) {
   if (host.editingRespId === delRespBtn.dataset.delResp) {
    host.editingRespId = null;
    host.editingDraft = '';
   }
   return host.op({type: 'response.delete', id: delRespBtn.dataset.delResp});
  }
 };
}

export function wirePulseBarClick(host) {
 host.barEl.onclick = e => {
  const pickedTheme = e.target.closest('[data-pulse-theme-opt]')?.dataset.pulseThemeOpt;
  if (pickedTheme) {
   e.stopPropagation();
   host.localTheme = normalizeStudioThemeId(pickedTheme);
   host.themePopOpen = false;
   host.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: host.localTheme}}));
   return void host.render();
  }
  const pv = e.target.closest('[data-pview]')?.dataset.pview;
  if (pv) {
   host.view = pv;
   return void host.render();
  }
  const actBtn = e.target.closest('[data-pact]');
  const act = actBtn?.dataset.pact;
  if (act === 'undo') return void host.undo();
  if (act === 'redo') return void host.redo();
  if (act === 'save') return void host.saveNow();
  if (act === 'theme-pop') {
   e.stopPropagation();
   host.themePopOpen = !host.themePopOpen;
   return void host.render();
  }
  if (act === 'sound') {
   host.soundOn = !host.soundOn;
   return void host.render();
  }
  if (act === 'finder') host.openFinder();
  if (act === 'checkin') {
   host.checkinOpen = !host.checkinOpen;
   if (host.checkinOpen && host.me?.role === 'admin' && !host.doc?.checkinConfig?.enabled) {
    void host.op({type: 'checkin.config', enabled: true});
   }
   return void host.render();
  }
  if (act === 'search') host.openSearch();
  if (act === 'qr') host.openPulseQrModal();
  if (act === 'send' && actBtn) {
   const r = actBtn.getBoundingClientRect();
   host.openPulseContextMenu(r.left, r.bottom + 6);
  }
  if (act === 'report') host.openPulseReport();
  if (act === 'facilitate') host.openPulseFacilitator();
  if (act === 'convert') host.convertToBoard();
  if (act === 'export') host.exportTop5();
  if (act === 'frameless') host.dispatchEvent(new CustomEvent('pulse-toggle-frameless', {bubbles: true, composed: true, detail: {room: host.roomId}}));
  if (act === 'expand') host.dispatchEvent(new CustomEvent('tool-expand', {bubbles: true, composed: true, detail: {tool: 'pulse', room: host.roomId}}));
 };
}
