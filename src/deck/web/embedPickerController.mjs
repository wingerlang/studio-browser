// Inbäddat rum-väljare och inline ref-picker-alternativ för Concept | Deck (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {serializeRichEditable} from '../../suite/conceptChips.mjs';
import {buildDeckSampleOps} from '../../suite/sampleGenerators.mjs';
import {parseEmbedRoomInput} from '../model.mjs';
import {EMBED_TOOL_META, EMBED_TOOL_SET, normalizeEmbedToolId} from './deckConstants.mjs';

export function renderEmbedPickerListHtml(el, rooms = el.getEmbedRoomCandidates()) {
 if (!rooms.length) {
  return `<div class="deck-embed-empty-list">${el._catalogLoading ? 'Hämtar rum…' : 'Inga matchande rum hittades — skapa ett nytt eller klistra in ett rums-ID nedan.'}</div>`;
 }
 return rooms
  .slice(0, 18)
  .map(
   r => `<button type="button" class="deck-embed-room-btn" data-embed-pick-room="${escHtml(r.id)}" data-embed-pick-tool="${escHtml(r.tool)}">
     <span class="deck-embed-room-title">${escHtml(r.title)}</span>
     <span class="deck-embed-room-meta">
      ${r.live ? `<span class="deck-embed-tag live">Öppen flik</span>` : ''}
      <span class="deck-embed-tag">${escHtml(r.toolLabel)}</span>
     </span>
    </button>`
  )
  .join('');
}

export function renderEmbedPickerHtml(el, slide, {isOverlay = false} = {}) {
 const rooms = el.getEmbedRoomCandidates();
 const filters = [{id: 'all', label: 'Alla'}, ...EMBED_TOOL_META.map(t => ({id: t.id, label: t.label}))];
 return `<div class="deck-embed-picker${isOverlay ? ' is-overlay' : ''}" data-embed-picker="${escHtml(slide.id)}">
   <div class="deck-embed-picker-head">
    <strong>Välj eller skapa live-verktyg att bädda in</strong>
    ${isOverlay ? `<button type="button" class="deck-btn sm" data-embed-picker-cancel>Avbryt</button>` : ''}
   </div>
   <div class="deck-embed-picker-search">
    <input type="search" data-embed-picker-search value="${escHtml(el.embedPickerQuery)}" placeholder="Sök befintliga rum eller öppna flikar…" aria-label="Sök rum att bädda in">
    <div class="deck-embed-filters" role="group" aria-label="Filtrera verktyg">
     ${filters.map(f => `<button type="button" class="deck-btn sm ${el.embedPickerTool === f.id ? 'primary' : ''}" data-embed-filter="${escHtml(f.id)}">${escHtml(f.label)}</button>`).join('')}
    </div>
   </div>
   <div class="deck-embed-room-list" data-embed-picker-list>${renderEmbedPickerListHtml(el, rooms)}</div>
   <div class="deck-embed-create-row">
    ${EMBED_TOOL_META.map(t => `<button type="button" class="deck-btn sm" data-embed-create="${escHtml(t.id)}" ${el.embedPickerCreating ? 'disabled' : ''}>${escHtml(t.createLabel)}</button>`).join('')}
   </div>
   <form class="deck-embed-paste-form" data-embed-paste-form>
    <input type="text" data-embed-picker-input value="${escHtml(el.embedPickerInput)}" placeholder="Eller klistra in rums-länk / ID" aria-label="Eller klistra in rums-länk / ID">
    <button type="submit" class="deck-btn sm primary">Koppla</button>
   </form>
   ${el.embedPickerError ? `<div class="deck-embed-error" role="alert">${escHtml(el.embedPickerError)}</div>` : ''}
  </div>`;
}

export function refreshDeckEmbedPickerList(el) {
 const listEl = el.shell?.querySelector?.('[data-embed-picker-list]');
 if (listEl) el._setNodeHtml(listEl, renderEmbedPickerListHtml(el));
 el.shell?.querySelectorAll?.('[data-embed-filter]')?.forEach(btn => {
  btn.classList.toggle('primary', btn.dataset.embedFilter === el.embedPickerTool);
 });
}

export function showDeckEmbedPickerError(el, message) {
 el.embedPickerError = String(message || 'Kunde inte koppla rum.');
 const pickerEl = el.shell?.querySelector?.('[data-embed-picker]');
 if (pickerEl) {
  pickerEl.querySelectorAll?.('[data-embed-create]')?.forEach?.(btn => {
   btn.disabled = el.embedPickerCreating;
  });
  let errEl = pickerEl.querySelector('.deck-embed-error');
  if (!errEl) {
   errEl = document.createElement('div');
   errEl.className = 'deck-embed-error';
   errEl.setAttribute('role', 'alert');
   pickerEl.append(errEl);
  }
  errEl.textContent = el.embedPickerError;
 } else {
  el.render();
 }
}

export async function createAndBindDeckEmbedRoom(el, slide, rawTool) {
 if (!slide || !el.canInteractiveEdit || el.embedPickerCreating) return;
 const tool = normalizeEmbedToolId(rawTool) || 'pulse';
 const meta = EMBED_TOOL_META.find(t => t.id === tool) || EMBED_TOOL_META[0];
 const title = slide.title && slide.title !== 'Live-verktyg' ? `${slide.title} · ${meta.label}` : meta.defaultTitle;
 el.embedPickerCreating = true;
 el.embedPickerError = '';
 let roomId = '';
 let serverError = '';

 let resolved = null;
 const ev = new CustomEvent('studio-create-room', {
  bubbles: true,
  composed: true,
  cancelable: true,
  detail: {tool, title, resolve: res => (resolved = res)}
 });
 el.dispatchEvent(ev);
 if (resolved?.roomId || resolved?.id) roomId = String(resolved.roomId || resolved.id).trim();

 const isLocalOffline = !el.rt || !el.server;
 if (!roomId && el.server && typeof fetch === 'function') {
  try {
   const res = await fetch(`${el.server}/api/tools/rooms`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {...el.graphHeaders(), ...el.csrfHeaders()},
    body: JSON.stringify({tool, title})
   });
   if (res?.ok) {
    const data = await res.json().catch(() => null);
    const candidate = data?.roomId || data?.room_id || data?.id || data?.uuid || '';
    if (candidate) {
     roomId = String(candidate).trim();
     if (data?.adminKey && typeof localStorage !== 'undefined') localStorage.setItem(`emergens.board.admin.${roomId}`, data.adminKey);
    } else {
     serverError = 'Servern returnerade inget rums-ID.';
    }
   } else if (res) {
    const data = await res.json().catch(() => null);
    serverError =
     data?.error ||
     (res.status === 401 || res.status === 403 ? 'Behörighet saknas för att skapa nytt rum.' : `Kunde inte skapa nytt rum (HTTP ${res.status}).`);
   }
  } catch {
   if (!isLocalOffline) serverError = 'Kunde inte nå servern för att skapa nytt rum.';
  }
 }

 if (!roomId && !serverError && isLocalOffline) roomId = `${meta.prefix}_${Date.now().toString(36)}`;
 el.embedPickerCreating = false;
 if (!roomId) {
  showDeckEmbedPickerError(el, serverError || 'Kunde inte skapa nytt rum.');
  return;
 }

 el._embedPickerSlideId = null;
 el.embedPickerError = '';
 el.embedPickerInput = '';
 await el.op({type: 'slide.update', slideId: slide.id, patch: {embedTool: tool, embedRoomId: roomId}});
}

export async function bindDeckEmbedFromInput(el, slide, rawValue) {
 if (!slide || !el.canInteractiveEdit) return;
 const parsed = parseEmbedRoomInput(rawValue);
 if (!parsed.ok) {
  el.embedPickerInput = String(rawValue ?? '');
  showDeckEmbedPickerError(el, parsed.error || 'Ogiltigt rums-ID eller länk.');
  return;
 }
 const embedTool = parsed.tool || (EMBED_TOOL_SET.has(slide.embedTool) ? slide.embedTool : 'pulse');
 el._embedPickerSlideId = null;
 el.embedPickerError = '';
 el.embedPickerInput = '';
 await el.op({type: 'slide.update', slideId: slide.id, patch: {embedTool, embedRoomId: parsed.roomId}});
}

export function bindDeckEmbedPickerEvents(el, embedHost, slide) {
 if (!embedHost || !slide) return;
 const stopBubble = e => e.stopPropagation();
 const picker = embedHost.querySelector('[data-embed-picker]');
 if (picker) {
  picker.addEventListener('pointerdown', stopBubble);
  picker.addEventListener('click', e => {
   e.stopPropagation();
   const cancelBtn = e.target?.closest?.('[data-embed-picker-cancel]');
   if (cancelBtn) {
    el._embedPickerSlideId = null;
    el.embedPickerError = '';
    el.render();
    return;
   }
   const filterBtn = e.target?.closest?.('[data-embed-filter]');
   if (filterBtn) {
    el.embedPickerTool = filterBtn.dataset.embedFilter || 'all';
    refreshDeckEmbedPickerList(el);
    return;
   }
   const roomBtn = e.target?.closest?.('[data-embed-pick-room]');
   if (roomBtn) {
    const embedRoomId = roomBtn.dataset.embedPickRoom;
    const embedTool = normalizeEmbedToolId(roomBtn.dataset.embedPickTool) || 'pulse';
    el._embedPickerSlideId = null;
    el.embedPickerError = '';
    void el.op({type: 'slide.update', slideId: slide.id, patch: {embedTool, embedRoomId}});
    return;
   }
   const createBtn = e.target?.closest?.('[data-embed-create]');
   if (createBtn) void createAndBindDeckEmbedRoom(el, slide, createBtn.dataset.embedCreate);
  });
  picker.addEventListener('dblclick', stopBubble);
  picker.querySelector('[data-embed-picker-search]')?.addEventListener('input', e => {
   el.embedPickerQuery = e.target.value;
   refreshDeckEmbedPickerList(el);
  });
  const pasteInp = picker.querySelector('[data-embed-picker-input]');
  pasteInp?.addEventListener('input', e => {
   el.embedPickerInput = e.target.value;
   if (el.embedPickerError) {
    el.embedPickerError = '';
    picker.querySelector('.deck-embed-error')?.remove?.();
   }
  });
  picker.querySelector('[data-embed-paste-form]')?.addEventListener('submit', e => {
   e.preventDefault();
   e.stopPropagation();
   void bindDeckEmbedFromInput(el, slide, pasteInp?.value ?? el.embedPickerInput);
  });
 }
 const switchBtn = embedHost.querySelector('[data-embed-switch]');
 switchBtn?.addEventListener('pointerdown', stopBubble);
 switchBtn?.addEventListener('click', e => {
  e.stopPropagation();
  el._embedPickerSlideId = el._embedPickerSlideId === slide.id ? null : slide.id;
  el.embedPickerError = '';
  if (el._embedPickerSlideId) el.ensureGraphCatalog();
  el.render();
 });
 const openBtn = embedHost.querySelector('[data-embed-open]');
 openBtn?.addEventListener('pointerdown', stopBubble);
 openBtn?.addEventListener('click', e => {
  e.stopPropagation();
  el.openConceptRoom(openBtn.dataset.embedOpen, slide.embedTool);
 });
}

export function buildDeckInlinePickerOptions(el, slide, freeBlock = null) {
 return {
  server: el.server,
  getHeaders: () => el.graphHeaders(),
  shadowRoot: el.root,
  enableSlash: true,
  preserveContextTokens: true,
  resolveToken: raw => {
   const idx = Math.max(
    0,
    (el.doc?.slides ?? []).findIndex(s => s.id === slide?.id)
   );
   return el.tok(raw, slide, idx);
  },
  onOpenFinder: () => el.openFinder(),
  onOpenView: view => el.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}})),
  onInsertImage: item => {
   void el.insertImageFreeBlock(slide, item);
  },
  onUploadImage: async file => {
   const uploaded = await el.uploadWorkspaceImage(file);
   if (uploaded) await el.insertImageFreeBlock(slide, uploaded);
  },
  getExtraItems: mode => {
   const curIdx = Math.max(
    0,
    (el.doc?.slides ?? []).findIndex(s => s.id === slide?.id)
   );
   const tokPreview = t => el.tok(t, slide, curIdx);
   if (mode === '{{') {
    return [
     {
      kind: 'deck-token',
      label: '{{office.name}}',
      detail: tokPreview('{{office.name}}'),
      previewDisplay: tokPreview('{{office.name}}'),
      insertText: '{{office.name}}'
     },
     {
      kind: 'deck-token',
      label: '{{today.long}}',
      detail: tokPreview('{{today.long}}'),
      previewDisplay: tokPreview('{{today.long}}'),
      insertText: '{{today.long}}'
     },
     {kind: 'deck-token', label: '{{today}}', detail: tokPreview('{{today}}'), previewDisplay: tokPreview('{{today}}'), insertText: '{{today}}'},
     {
      kind: 'deck-token',
      label: '{{today.weekday}}',
      detail: tokPreview('{{today.weekday}}'),
      previewDisplay: tokPreview('{{today.weekday}}'),
      insertText: '{{today.weekday}}'
     },
     {
      kind: 'deck-token',
      label: '{{meeting.date.long}}',
      detail: tokPreview('{{meeting.date.long}}'),
      previewDisplay: tokPreview('{{meeting.date.long}}'),
      insertText: '{{meeting.date.long}}'
     },
     {
      kind: 'deck-token',
      label: '{{meeting.month}}',
      detail: tokPreview('{{meeting.month}}'),
      previewDisplay: tokPreview('{{meeting.month}}'),
      insertText: '{{meeting.month}}'
     },
     {
      kind: 'deck-token',
      label: '{{period.range}}',
      detail: tokPreview('{{period.range}}'),
      previewDisplay: tokPreview('{{period.range}}'),
      insertText: '{{period.range}}'
     },
     {kind: 'deck-token', label: '{{slide.number}}', detail: String(curIdx + 1), previewDisplay: String(curIdx + 1), insertText: '{{slide.number}}'},
     {
      kind: 'deck-token',
      label: '{{slide.total}}',
      detail: String((el.doc?.slides ?? []).length || 1),
      previewDisplay: String((el.doc?.slides ?? []).length || 1),
      insertText: '{{slide.total}}'
     },
     ...(Array.isArray(el.doc?.dataSources) ? el.doc.dataSources : []).flatMap(ds => [
      {
       kind: 'deck-token',
       label: `{{data:${ds.name}}}`,
       detail: tokPreview(`{{data:${ds.name}}}`),
       previewDisplay: tokPreview(`{{data:${ds.name}}}`),
       insertText: `{{data:${ds.name}}}`
      },
      {
       kind: 'deck-token',
       label: `{{data:${ds.name}.count}}`,
       detail: tokPreview(`{{data:${ds.name}.count}}`),
       previewDisplay: tokPreview(`{{data:${ds.name}.count}}`),
       insertText: `{{data:${ds.name}.count}}`
      }
     ])
    ];
   }
   if (mode === '/') {
    const freeItems = freeBlock
     ? [
        {kind: 'slash-action', actionId: 'fb-kind', payload: 'heading', label: '/rubrik · Stor rubrik', detail: 'Stil på block'},
        {kind: 'slash-action', actionId: 'fb-kind', payload: 'subheading', label: '/underrubrik · Mellanrubrik', detail: 'Stil på block'},
        {kind: 'slash-action', actionId: 'fb-kind', payload: 'text', label: '/text · Brödtext', detail: 'Stil på block'},
        {kind: 'slash-action', actionId: 'fb-kind', payload: 'bullet', label: '/punkt · Punktblock', detail: 'Stil på block'},
        {kind: 'slash-action', actionId: 'fb-kind', payload: 'quote', label: '/citat · Citatblock', detail: 'Stil på block'},
        {kind: 'slash-action', actionId: 'fb-kind', payload: 'badge', label: '/badge · Etikett / Tag', detail: 'Stil på block'}
       ]
     : [];
    return [
     ...freeItems,
     {kind: 'slash-action', actionId: 'add-slide', payload: 'upcoming', label: '/kommande · Kommande aktiviteter', detail: 'Smart slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'toc', label: '/agenda · Auto-TOC', detail: 'Smart slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'kpi-digest', label: '/kpi · Siffror & KPI-kort', detail: 'Smart slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'spotlight', label: '/spotlight · Event-spotlight', detail: 'Smart slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'qa-live', label: '/qa · Frågor? Live Q&A', detail: 'Smart slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'source-view', label: '/source · Live Source-vy', detail: 'Smart slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'embed', label: '/embed · Inbäddat rum', detail: 'Smart slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'split', label: '/split · Två kolumner', detail: 'Ny slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'quote', label: '/quote · Citat / Highlight', detail: 'Ny slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'bullets', label: '/bullets · Punktlista / Text', detail: 'Ny slide'},
     {kind: 'slash-action', actionId: 'add-slide', payload: 'title', label: '/titel · Titelsida', detail: 'Ny slide'},
     {kind: 'deck-token', label: '/tid · Klockslag (HH:MM)', detail: el.tok('@const.tid', slide, curIdx), insertText: '@const.tid'},
     {kind: 'deck-token', label: '/klocka · Tid med sekunder', detail: el.tok('@const.hhmmss', slide, curIdx), insertText: '@const.hhmmss'},
     {kind: 'deck-token', label: '/idag · Dagens datum', detail: el.tok('{{today.long}}', slide, curIdx), insertText: '{{today.long}}'},
     {kind: 'deck-token', label: '/man · Månad (@const.man)', detail: el.tok('@const.man', slide, curIdx), insertText: '@const.man'},
     {kind: 'deck-token', label: '/dag · Dag (@const.dag)', detail: el.tok('@const.dag', slide, curIdx), insertText: '@const.dag'},
     {kind: 'deck-token', label: '/vecka · Vecka (@const.vecka)', detail: el.tok('@const.vecka', slide, curIdx), insertText: '@const.vecka'},
     {kind: 'deck-token', label: '/kvartal · Kvartal (@const.kvartal)', detail: el.tok('@const.kvartal', slide, curIdx), insertText: '@const.kvartal'},
     {kind: 'deck-token', label: '/möte · Mötesdatum', detail: el.tok('{{meeting.date.long}}', slide, curIdx), insertText: '{{meeting.date.long}}'},
     {kind: 'deck-token', label: '/kontor · Kontorets namn', detail: el.tok('{{office.name}}', slide, curIdx), insertText: '{{office.name}}'},
     {kind: 'deck-token', label: '/period · Periodintervall', detail: el.tok('{{period.range}}', slide, curIdx), insertText: '{{period.range}}'},
     {kind: 'deck-token', label: '/sidnummer · Slidens nummer', detail: String(curIdx + 1), insertText: '{{slide.number}}'},
     {kind: 'slash-action', actionId: 'open-finder', label: '/finder · Öppna Magic Finder', detail: 'Infoga från flikar & källor'},
     {kind: 'slash-action', actionId: 'insert-sample', payload: 'försäljning', label: '/sample · Infoga Consid | Sample-slide', detail: 'Syntetisk demo'},
     {kind: 'slash-action', actionId: 'deck-tool', payload: 'context', label: '/kontext · Möteskontext & tokens', detail: 'Öppna verktyg'},
     {kind: 'slash-action', actionId: 'deck-tool', payload: 'master', label: '/master · Header, footer & sidnummer', detail: 'Öppna panel'},
     {kind: 'slash-action', actionId: 'deck-tool', payload: 'toggle-fx', label: '/effekter · Animationer & avslöjande', detail: 'Växla verktyg'},
     {
      kind: 'slash-action',
      actionId: 'deck-tool',
      payload: 'freeze',
      label: el.deckContext.frozenAt ? '/frys · Lås upp ögonblicksbild' : '/frys · Lås ögonblicksbild',
      detail: 'Arkivläge'
     },
     {kind: 'slash-action', actionId: 'deck-tool', payload: 'present', label: '/presentera · Starta presentation', detail: 'Helskärm'}
    ];
   }
   return [];
  },
  onAction: (item, {el: targetEl}) => {
   if (item.actionId === 'fb-kind' && freeBlock && slide) {
    const raw = targetEl?.isContentEditable ? serializeRichEditable(targetEl).trim() : freeBlock.text;
    el.pendingFocusFreeBlockId = freeBlock.id;
    el.activeFreeBlockId = freeBlock.id;
    void el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: freeBlock.id, patch: {kind: item.payload, text: raw}});
   } else if (item.actionId === 'add-slide') {
    void el.addSmartSlidePreset(item.payload, slide?.id);
   } else if (item.actionId === 'open-finder') {
    el.openFinder();
   } else if (item.actionId === 'insert-sample') {
    for (const sop of buildDeckSampleOps(el.doc, {schema: item.payload || 'försäljning', afterId: slide?.id})) void el.op(sop);
   } else if (item.actionId === 'deck-tool') {
    if (item.payload === 'context' && el.canInteractiveEdit) {
     el.modalKind = 'context';
     el.render();
    } else if (item.payload === 'master' && el.canInteractiveEdit) {
     el.modalKind = 'master';
     el.render();
    } else if (item.payload === 'toggle-fx' && el.canInteractiveEdit) {
     el.showEffectsBar = !el.showEffectsBar;
     el.render();
    } else if (item.payload === 'freeze' && el.canInteractiveEdit) {
     void el.op({type: 'deck.context.set', action: el.deckContext.frozenAt ? 'unfreeze' : 'freeze'});
    } else if (item.payload === 'present') {
     el.presenting = true;
     el.modalKind = null;
     el.render();
    }
   }
  }
 };
}
