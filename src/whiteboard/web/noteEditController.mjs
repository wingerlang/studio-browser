// Inline-redigering av lappar, rubriker, tickets och sektioner för Concept | Board (0 .innerHTML).

import {parseQrToken} from '../../suite/liveWidgets.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {buildBoardSampleOps} from '../../suite/sampleGenerators.mjs';
import {isEmbeddedBoardHost} from './boardConstants.mjs';
import {dom, openModal} from './panelDom.mjs';

function openBoardQrEditModal(el, note) {
 const rawUrl = String(note.qrUrl || '').trim();
 const isRoomLinked = !rawUrl || rawUrl === 'room';
 const titleInp = dom('input', {type: 'text', value: note.title || '', placeholder: 'Skanna för att gå med', maxlength: 120});
 const linkMode = dom('input', {type: 'checkbox', checked: isRoomLinked});
 const urlInp = dom('input', {
  type: 'url',
  value: isRoomLinked ? '' : rawUrl,
  placeholder: 'https://… (valfri egen länk)',
  disabled: isRoomLinked
 });
 const codeInp = dom('input', {type: 'text', value: note.qrCode || '', placeholder: 'Valfri kort kod', maxlength: 64});
 linkMode.addEventListener('change', () => {
  urlInp.disabled = linkMode.checked;
 });
 const form = dom(
  'form',
  {className: 'qr-edit-form', style: 'display:flex;flex-direction:column;gap:10px'},
  dom('label', {className: 'field'}, dom('span', 'Etikett / rubrik'), titleInp),
  dom('label', {className: 'check', style: 'display:flex;align-items:center;gap:8px;font-size:12.5px'}, linkMode, ' Peka alltid på detta rum (live)'),
  dom('label', {className: 'field'}, dom('span', 'Egen webbadress (om ej detta rum)'), urlInp),
  dom('label', {className: 'field'}, dom('span', 'Kod (valfri)'), codeInp),
  dom(
   'div',
   {className: 'row end', style: 'gap:8px;margin-top:4px'},
   dom('button', {type: 'button', className: 'btn', 'data-qr-cancel': true}, 'Avbryt'),
   dom('button', {type: 'submit', className: 'btn primary'}, 'Spara QR-kort')
  )
 );
 const {el: modalEl, close} = openModal(el, [dom('h2', 'Redigera QR-objekt'), form], {label: 'Redigera QR-objekt'});
 form.querySelector('[data-qr-cancel]')?.addEventListener('click', () => close());
 form.addEventListener('submit', async ev => {
  ev.preventDefault();
  const nextUrl = linkMode.checked ? 'room' : String(urlInp.value || '').trim() || 'room';
  const parsedToken = parseQrToken(nextUrl);
  const resolvedUrl = parsedToken ? (parsedToken.isCurrentRoom ? 'room' : parsedToken.safeTarget) : nextUrl;
  await el.op({
   type: 'note.update',
   id: note.id,
   patch: {
    title: String(titleInp.value || '').trim(),
    qrUrl: resolvedUrl,
    qrCode: String(codeInp.value || '').trim()
   }
  });
  close();
 });
 titleInp.focus();
}

export function startBoardEdit(el, id, {fresh = false} = {}) {
 if (el.editing && el.editing !== id) stopBoardEdit(el);
 const node = el.noteEls.get(id);
 const note = el.doc?.notes[id];
 if (!node || !note) return;
 if (note.kind === 'qr') {
  openBoardQrEditModal(el, note);
  return;
 }
 el.editing = id;
 el.rt?.presence({editing: id});
 const body = node.querySelector('.note-text');
 if (!body) return;
 let titleInput = null;
 if (note.kind === 'ticket') {
  titleInput = document.createElement('input');
  titleInput.className = 'ticket-title-edit';
  titleInput.value = note.title ?? '';
  titleInput.maxLength = 120;
  titleInput.placeholder = 'Rubrik (valfri)…';
  titleInput.setAttribute('aria-label', 'Ticket-rubrik');
  const existingTitle = node.querySelector('.ticket-title');
  if (existingTitle) existingTitle.replaceWith(titleInput);
  else body.before(titleInput);
 }
 const area = document.createElement('textarea');
 area.className = 'note-edit';
 area.value = note.text;
 area.maxLength = 2000;
 area.setAttribute('aria-label', note.kind === 'heading' ? 'Rubrik' : note.kind === 'text' ? 'Text' : 'Lappens text');
 area.placeholder =
  note.kind === 'ticket' ? 'Beskriv ticketen…' : note.kind === 'heading' ? 'Skriv rubrik…' : note.kind === 'text' ? 'Skriv text…' : 'Skriv något…';
 body.replaceWith(area);
 area.focus({preventScroll: true});
 area.setSelectionRange(area.value.length, area.value.length);
 el.resetContainerScroll();
 if (Array.isArray(el._activeRefDetach)) {
  for (const fn of el._activeRefDetach) fn?.();
  el._activeRefDetach = [];
 }
 const pickerOpts = {
  server: el.server,
  getHeaders: () => el.graphHeaders(),
  shadowRoot: el.root,
  enableSlash: true,
  getExtraItems: mode =>
   mode === '/'
    ? [{kind: 'slash-action', actionId: 'board-sample', payload: 'konsulter', label: '/sample · Generera Consid | Sample-lappar', detail: 'Syntetisk demo'}]
    : [],
  onAction: item => {
   if (item.actionId === 'board-sample') {
    for (const sop of buildBoardSampleOps(el.doc, {schema: item.payload || 'konsulter', count: 4})) el.op(sop);
   }
  },
  onOpenView: view => el.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}})),
  onInsertImage: item => void el.createImageCard(item, note),
  onUploadImage: async file => {
   const uploaded = await el.uploadWorkspaceImage(file);
   if (uploaded) await el.createImageCard(uploaded, note);
  }
 };
 el._activeRefDetach.push(attachRefPicker(area, pickerOpts));
 if (titleInput) el._activeRefDetach.push(attachRefPicker(titleInput, pickerOpts));
 let touched = false;
 let lastCommitAt = 0;
 const commit = () => {
  clearTimeout(el.editTimer);
  el.editTimer = null;
  lastCommitAt = Date.now();
  const current = el.doc?.notes[id];
  if (!current) return;
  const patch = {};
  if (current.text !== area.value) patch.text = area.value;
  if (titleInput && (current.title ?? '') !== titleInput.value) patch.title = titleInput.value;
  if (Object.keys(patch).length) el.op({type: 'note.update', id, patch});
 };
 const onInput = () => {
  el.recordActivity('type');
  if (area.value.length > 0 || (titleInput && titleInput.value.length > 0)) touched = true;
  const wait = Math.max(0, 80 - (Date.now() - lastCommitAt));
  clearTimeout(el.editTimer);
  if (wait === 0) commit();
  else el.editTimer = setTimeout(commit, wait);
 };
 const onKey = e => {
  if (
   el.root.querySelector('.suite-ref-popover') &&
   (e.key === 'Enter' || e.key === 'Escape' || e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Tab')
  )
   return;
  if (e.key === 'Escape') {
   e.preventDefault();
   e.stopPropagation();
   const emptyBoth = area.value.trim() === '' && (!titleInput || titleInput.value.trim() === '');
   stopBoardEdit(el, {discard: fresh && !touched && emptyBoth});
   return;
  }
  if (titleInput && e.target === titleInput && e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
   e.preventDefault();
   e.stopPropagation();
   area.focus({preventScroll: true});
   return;
  }
  const commitEnter = el.getEnterMode() === 'enter';
  if ((e.key === 'Enter' && (e.metaKey || e.ctrlKey || (commitEnter && !e.shiftKey))) || (note.kind === 'heading' && e.key === 'Enter' && !e.shiftKey)) {
   e.preventDefault();
   e.stopPropagation();
   stopBoardEdit(el);
   return;
  }
  e.stopPropagation();
 };
 const onBlur = () => {
  setTimeout(() => {
   if (el.editing !== id) return;
   if (el.root.querySelector('.suite-ref-popover')) return;
   const active = el.root.activeElement;
   if (active === area || (titleInput && active === titleInput)) return;
   stopBoardEdit(el);
  }, 0);
 };
 area.addEventListener('input', onInput);
 area.addEventListener('keydown', onKey);
 area.addEventListener('blur', onBlur);
 if (titleInput) {
  titleInput.addEventListener('input', onInput);
  titleInput.addEventListener('keydown', onKey);
  titleInput.addEventListener('blur', onBlur);
 }
 el.commitEdit = commit;
}

export function stopBoardEdit(el, {discard = false} = {}) {
 if (!el.editing) return;
 const id = el.editing;
 el.editing = null;
 if (Array.isArray(el._activeRefDetach)) {
  for (const fn of el._activeRefDetach) fn?.();
  el._activeRefDetach = [];
 }
 if (discard) {
  clearTimeout(el.editTimer);
  el.editTimer = null;
  el.commitEdit = null;
  el.rt?.presence({editing: null});
  if (el.selected === id) el.selected = null;
  el.op({type: 'note.delete', id});
  el.queueRender();
  el.viewport.focus({preventScroll: true});
  return;
 }
 el.commitEdit?.();
 el.commitEdit = null;
 el.rt?.presence({editing: null});
 if (el.doc?.notes?.[id] && el.selected !== id && !el.selectedIds.has(id)) {
  el.selected = id;
  el.selectedIds = new Set([id]);
 }
 const node = el.noteEls.get(id);
 if (node) node._note = null;
 el.queueRender();
 el.viewport.focus({preventScroll: true});
}

export function startBoardTitleEdit(el) {
 if (!el.isAdmin || el.editingTitle) return;
 const titleEl = el.$('.topbar .title');
 if (!titleEl) return;
 el.editingTitle = true;
 const original = el.doc.title;
 const input = document.createElement('input');
 input.className = 'title-edit';
 input.value = original;
 input.maxLength = 140;
 input.setAttribute('aria-label', 'Boardets namn');
 titleEl.replaceWith(input);
 input.focus();
 input.select();
 let finished = false;
 const finish = save => {
  if (finished) return;
  finished = true;
  el.editingTitle = false;
  const next = input.value.trim();
  if (save && next && next !== original) {
   el.op({type: 'board.title', title: next});
   if (!isEmbeddedBoardHost(el)) document.title = next;
   el.dispatchEvent(new CustomEvent('board-title-change', {detail: {title: next, boardId: el.boardId}, bubbles: true, composed: true}));
  }
  el.$('.topbar')._sig = null;
  el.renderTopbar();
  el.renderTabs();
  el.viewport.focus({preventScroll: true});
 };
 input.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
   e.preventDefault();
   finish(true);
  } else if (e.key === 'Escape') {
   e.preventDefault();
   finish(false);
  }
  e.stopPropagation();
 });
 input.addEventListener('blur', () => finish(true));
}

export function startBoardSectionEdit(el, id, field = 'title') {
 if (!el.isAdmin || el.editingSection) return;
 const s = el.doc?.sections[id];
 const node = el.sectionEls.get(id);
 if (!s || !node) return;
 el.editingSection = id;
 const target = field === 'hint' ? node.querySelector('.section-hint') : node.querySelector('.section-title');
 const input = document.createElement('input');
 input.className = field === 'hint' ? 'section-hint-edit' : 'section-title-edit';
 input.value = field === 'hint' ? s.hint : s.title;
 input.maxLength = field === 'hint' ? 400 : 140;
 input.placeholder = field === 'hint' ? 'Beskrivning för deltagarna (valfri)…' : 'Sektionens rubrik…';
 input.setAttribute('aria-label', field === 'hint' ? 'Sektionens beskrivning' : 'Sektionens rubrik');
 if (target) target.replaceWith(input);
 else node.querySelector('.section-header')?.append(input);
 input.focus({preventScroll: true});
 input.select();
 el.resetContainerScroll();
 let finished = false;
 const finish = save => {
  if (finished) return;
  finished = true;
  el.editingSection = null;
  if (save) {
   const next = field === 'hint' ? input.value.trim() : input.value.trim() || s.title;
   if (next !== s[field]) el.op({type: 'section.update', id, patch: {[field]: next}});
  }
  node._sig = null;
  el.queueRender();
  el.viewport.focus({preventScroll: true});
 };
 input.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
   e.preventDefault();
   finish(true);
  } else if (e.key === 'Escape') {
   e.preventDefault();
   finish(false);
  }
  e.stopPropagation();
 });
 input.addEventListener('blur', () => finish(true));
}
