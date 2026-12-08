// Modaler för delning/QR, kommentarer, mötesuppspelning och sammanslagning av tvillinglappar.

import {resolveShareInfo} from '../../suite/share.mjs';
import {newId} from '../model.mjs';
import {toast} from './fx.mjs';
import {adminKey, copyBoardText, dom, iconNode, openModal, qrCardNode} from './panelDom.mjs';

const VIS_META = {
 all: {label: 'Alla', ico: 'globe', hint: 'Synlig för alla deltagare och kommer med i rapporten.'},
 author: {label: 'Skaparen', ico: 'user', hint: 'Bara du och den som skapade lappen ser kommentaren.'},
 private: {label: 'Bara jag', ico: 'lock', hint: 'Privat anteckning – bara du ser den här kommentaren.'}
};

export function openShare(board) {
 const fallback = resolveShareInfo({
  roomId: board.boardId,
  tool: 'whiteboard',
  server: board.server,
  shareUrl: board.getAttribute('share-url') || '',
  code: board.getAttribute('room-code') || ''
 });
 const joinUrl = board.meta?.joinUrl || fallback.joinUrl;
 const shortUrl = board.meta?.shortUrl || joinUrl;
 const code = board.meta?.code || fallback.code;
 const key = adminKey(board);
 const adminUrl = board.isAdmin && key ? `${joinUrl}#admin=${key}` : null;
 const teamsText = `Häng med på ”${board.doc.title}” — ${joinUrl} (kod ${code})`;
 const pinned = board.isLocalQrVisible?.() ?? board.getQrPinned?.() ?? false;
 const backdrop = board.getQrBackdrop?.() || 'glass';

 const codeNodes = [...String(code)].flatMap((ch, idx) => (idx > 0 ? [dom('i'), ch] : [ch]));
 const backdropModes = [
  ['solid', 'Solid'],
  ['glass', 'Halvtransparent'],
  ['blur', 'Blurrad']
 ];

 const shareGrid = dom(
  'div',
  {className: 'share-grid'},
  dom('div', {className: 'qr-big'}, qrCardNode({joinUrl, size: 196})),
  dom(
   'div',
   {className: 'share-info'},
   dom('p', {className: 'muted'}, 'Skanna, öppna länken eller skriv koden på startsidan.'),
   dom('div', {className: 'bigcode', 'aria-label': `Kod ${code}`}, codeNodes),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Länk'),
    dom(
     'div',
     {className: 'row'},
     dom('input', {readOnly: true, value: shortUrl}),
     dom('button', {type: 'button', className: 'btn', 'data-copy': 'link'}, 'Kopiera')
    )
   ),
   dom(
    'div',
    {className: 'row wrap'},
    dom(
     'a',
     {
      className: 'btn',
      target: '_blank',
      rel: 'noopener',
      href: `https://teams.microsoft.com/share?href=${encodeURIComponent(joinUrl)}&msgText=${encodeURIComponent(teamsText)}`
     },
     iconNode('messageSquare', 15),
     ' Dela i Teams'
    ),
    dom(
     'a',
     {
      className: 'btn',
      target: '_blank',
      rel: 'noopener',
      href: `https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(board.doc.title)}&body=${encodeURIComponent(teamsText)}`
     },
     iconNode('mail', 15),
     ' Gmail'
    ),
    dom(
     'a',
     {className: 'btn', href: `mailto:?subject=${encodeURIComponent(board.doc.title)}&body=${encodeURIComponent(teamsText)}`},
     iconNode('mail', 15),
     ' E-post'
    ),
    dom('button', {type: 'button', className: 'btn', 'data-copy': 'text'}, iconNode('copy', 15), ' Kopiera inbjudan')
   ),
   dom(
    'div',
    {className: 'share-qr-controls'},
    dom(
     'label',
     {className: 'share-qr-pin'},
     dom('input', {type: 'checkbox', 'data-qr-pin': true, checked: pinned}),
     dom('span', 'Visa QR-kod på din skärm (flytt- & skalbar)')
    ),
    dom(
     'div',
     {className: 'share-qr-mode', role: 'group', 'aria-label': 'Bakgrund på hörn-QR'},
     dom('span', {className: 'muted small'}, 'QR-bakgrund:'),
     dom(
      'div',
      {className: 'seg'},
      backdropModes.map(([mode, label]) => dom('button', {type: 'button', 'data-qr-backdrop': mode, className: backdrop === mode ? 'on' : ''}, label))
     )
    )
   ),
   adminUrl
    ? dom(
       'details',
       {className: 'admin-link'},
       dom('summary', 'Facilitatorlänk (ge till medfacilitatorer)'),
       dom(
        'div',
        {className: 'row'},
        dom('input', {readOnly: true, value: adminUrl}),
        dom('button', {type: 'button', className: 'btn', 'data-copy': 'admin'}, 'Kopiera')
       ),
       dom('p', {className: 'muted small'}, 'Den som har länken kan styra boardet.')
      )
    : null,
   dom(
    'div',
    {className: 'row wrap', style: 'gap:8px'},
    dom('button', {type: 'button', className: 'btn', 'data-place-qr': true}, iconNode('qrCode', 15), ' Lägg QR-kod på tavlan'),
    dom('button', {type: 'button', className: 'btn ghost', 'data-present': true}, iconNode('maximize', 15), ' Visa i helskärm för rummet')
   )
  )
 );

 const {el} = openModal(board, [dom('h2', `Bjud in till ${board.doc.title}`), shareGrid], {size: 'wide', label: 'Bjud in'});

 el.addEventListener('change', e => {
  const pinInp = e.target.closest('[data-qr-pin]');
  if (pinInp) {
   const show = Boolean(pinInp.checked);
   if (typeof board.toggleQrCard === 'function') void board.toggleQrCard(show);
   else board.setQrPinned?.(show);
  }
 });
 el.addEventListener('click', e => {
  const modeBtn = e.target.closest('[data-qr-backdrop]');
  if (modeBtn) {
   const mode = modeBtn.dataset.qrBackdrop;
   board.setQrBackdrop?.(mode);
   for (const b of el.querySelectorAll('[data-qr-backdrop]')) b.classList.toggle('on', b.dataset.qrBackdrop === mode);
   return;
  }
  const what = e.target.closest('[data-copy]')?.dataset.copy;
  if (what === 'link') copyBoardText(board, shortUrl, 'Länken');
  if (what === 'text') copyBoardText(board, teamsText, 'Inbjudan');
  if (what === 'admin') copyBoardText(board, adminUrl, 'Facilitatorlänken');
  if (e.target.closest('[data-place-qr]')) {
   void board.createNote({
    kind: 'qr',
    title: board.doc?.title || 'Skanna för att gå med',
    qrUrl: 'room',
    edit: false
   });
   el.closest('.modal-backdrop')?.remove?.();
   toast(board.boardEl, 'Lade QR-kod på tavlan ✓');
   return;
  }
  if (e.target.closest('[data-present]')) {
   el.classList.add('present');
   el.requestFullscreen?.().catch(() => {});
  }
 });
}

export function openComments(board, noteId) {
 const note = board.doc?.notes[noteId];
 if (!note) return;
 let visibility = 'all';

 const previewEl = dom(
  'div',
  {
   className: 'comment-note-preview',
   style: {borderLeftColor: note.color === '#18181b' ? 'var(--accent)' : note.color}
  },
  note.text || dom('span', {className: 'muted'}, '(tom)')
 );
 const listEl = dom('div', {className: 'comment-list', id: 'cmt-list'});
 const visHintEl = dom('p', {className: 'muted small', id: 'cmt-vis-hint'}, VIS_META[visibility].hint);
 const area = dom('textarea', {
  name: 'text',
  maxlength: 600,
  placeholder: 'Skriv en kommentar…',
  'aria-label': 'Kommentar',
  required: true
 });
 const form = dom(
  'form',
  {className: 'comment-form', id: 'cmt-form'},
  dom(
   'div',
   {className: 'vis-seg', role: 'radiogroup', 'aria-label': 'Vem får se kommentaren'},
   Object.entries(VIS_META).map(([id, m]) =>
    dom('button', {type: 'button', 'data-vis': id, className: id === visibility ? 'on' : '', title: m.hint}, iconNode(m.ico, 13), ` ${m.label}`)
   )
  ),
  visHintEl,
  area,
  dom('div', {className: 'row end'}, dom('button', {className: 'btn primary', type: 'submit'}, iconNode('send', 14), ' Skicka'))
 );

 const {el, onClose} = openModal(board, [dom('h2', 'Kommentarer'), previewEl, listEl, form], {label: 'Kommentarer'});

 const renderList = () => {
  const cur = board.doc?.notes[noteId];
  const comments = cur?.comments ?? [];
  if (!comments.length) {
   listEl.replaceChildren(dom('p', {className: 'muted small'}, 'Inga kommentarer ännu.'));
   return;
  }
  const nodes = comments.map(c => {
   const m = VIS_META[c.visibility] ?? VIS_META.all;
   const canDel = c.authorId === board.me.id || (board.isAdmin && c.visibility !== 'private');
   const hideAuthor = Boolean(board.isAnonymizedView?.() || board.doc?.settings?.anonymous || cur?.anonymous);
   const authorLabel = hideAuthor && c.authorId !== board.me.id ? 'Anonym' : hideAuthor ? `${c.authorName} (du)` : c.authorName;
   const time = new Date(c.createdAt).toLocaleTimeString('sv-SE', {hour: '2-digit', minute: '2-digit'});
   return dom(
    'div',
    {className: 'comment-item'},
    dom(
     'div',
     {className: 'comment-head'},
     dom('b', authorLabel),
     dom('span', {className: `vis-badge ${c.visibility}`}, iconNode(m.ico, 11), ` ${m.label}`),
     dom('time', time),
     canDel
      ? dom('button', {type: 'button', className: 'mini', 'data-del-cmt': c.id, 'aria-label': 'Ta bort kommentar', title: 'Ta bort'}, iconNode('trash', 13))
      : null
    ),
    dom('p', {className: 'comment-body'}, c.text)
   );
  });
  listEl.replaceChildren(...nodes);
 };
 renderList();

 const onChange = () => renderList();
 board.addEventListener('board-change', onChange);
 onClose(() => board.removeEventListener('board-change', onChange));

 el.addEventListener('click', async e => {
  const vBtn = e.target.closest('[data-vis]');
  if (vBtn) {
   visibility = vBtn.dataset.vis;
   el.querySelectorAll('[data-vis]').forEach(b => b.classList.toggle('on', b.dataset.vis === visibility));
   visHintEl.textContent = VIS_META[visibility].hint;
   return;
  }
  const delId = e.target.closest('[data-del-cmt]')?.dataset.delCmt;
  if (delId) await board.op({type: 'note.comment.delete', id: noteId, commentId: delId});
 });

 area.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
   e.preventDefault();
   form.requestSubmit();
  }
 });
 form.addEventListener('submit', async e => {
  e.preventDefault();
  const text = area.value.trim();
  if (!text) return;
  const r = await board.op({type: 'note.comment.add', id: noteId, commentId: newId('cm'), text, visibility});
  if (r.ok) {
   area.value = '';
   renderList();
  }
 });
}

/** 15-sekunders animerad uppspelning av mötets tidslinje (history). */
export function openReplay(board) {
 const history = board.doc?.history ?? [];
 const total = Math.max(1, history.length);
 const stage = dom('div', {className: 'replay-stage', 'aria-label': 'Tidslinjevisualisering'});
 const playBtn = dom('button', {type: 'button', className: 'btn primary sm', 'data-r': 'play'}, 'Spela');
 const scrub = dom('input', {
  type: 'range',
  min: 0,
  max: total,
  value: total,
  'data-r': 'scrub',
  'aria-label': 'Position i mötestidslinjen',
  style: 'flex:1'
 });
 const pos = dom('span', {className: 'muted small', 'data-r': 'pos'}, `${history.length}/${history.length}`);
 const log = dom('div', {className: 'comment-list', 'data-r': 'log', style: 'max-height:130px'});
 const doneBtn = dom('button', {type: 'button', className: 'btn', 'data-r': 'done'}, 'Stäng');

 const {close, onClose} = openModal(
  board,
  [
   dom('h2', iconNode('history', 18), ' Mötesuppspelning'),
   dom('p', {className: 'muted small'}, `Spelar upp ${history.length} händelser över 15 sekunder. Dra reglaget för att hoppa i tiden.`),
   stage,
   dom('div', {className: 'row', style: 'align-items:center;margin-bottom:8px'}, playBtn, scrub, pos),
   log,
   dom('div', {className: 'row end'}, doneBtn)
  ],
  {size: 'wide', label: 'Mötesuppspelning'}
 );

 const labelFor = ev => `${ev.actorName}: ${ev.summary || ev.type}`;

 const drawAt = step => {
  const visible = history.slice(0, step);
  pos.textContent = `${step}/${history.length}`;
  const cutoff = visible.at(-1)?.at ?? (history.length ? 0 : Date.now());
  const notesList = Object.values(board.doc?.notes ?? {}).filter(n => (n.createdAt ?? 0) <= cutoff);
  const minX = notesList.length ? Math.min(...notesList.map(c => c.x)) : 0;
  const maxX = notesList.length ? Math.max(...notesList.map(c => c.x + 120)) : 400;
  const minY = notesList.length ? Math.min(...notesList.map(c => c.y)) : 0;
  const maxY = notesList.length ? Math.max(...notesList.map(c => c.y + 80)) : 220;
  const spanX = Math.max(200, maxX - minX);
  const spanY = Math.max(140, maxY - minY);
  stage.replaceChildren(
   ...notesList.map(c => {
    const px = Math.round(((c.x - minX) / spanX) * 82 + 4);
    const py = Math.round(((c.y - minY) / spanY) * 76 + 6);
    const bg = c.color ?? '#fef08a';
    return dom('div', {className: 'replay-dot', style: {left: `${px}%`, top: `${py}%`, background: bg}}, c.text || c.title || 'Lapp');
   })
  );
  const t0 = history[0]?.at ?? 0;
  const logItems = visible
   .slice(-5)
   .reverse()
   .map(ev =>
    dom(
     'div',
     {className: 'comment-item'},
     dom('div', {className: 'comment-meta'}, dom('b', labelFor(ev)), dom('span', `+${Math.max(0, Math.round(((ev.at ?? t0) - t0) / 1000))}s`))
    )
   );
  log.replaceChildren(...(logItems.length ? logItems : [dom('p', {className: 'muted small'}, 'Inga registrerade händelser ännu.')]));
 };

 let timer = null;
 const stop = () => {
  clearInterval(timer);
  timer = null;
  playBtn.textContent = 'Spela';
 };
 onClose(stop);
 drawAt(history.length);

 scrub.addEventListener('input', () => {
  stop();
  drawAt(Number(scrub.value));
 });
 playBtn.addEventListener('click', () => {
  if (timer) return stop();
  if (Number(scrub.value) >= history.length) scrub.value = '0';
  playBtn.textContent = 'Paus';
  const intervalMs = Math.max(120, Math.round(15000 / Math.max(1, history.length)));
  timer = setInterval(() => {
   const next = Number(scrub.value) + 1;
   scrub.value = String(next);
   drawAt(next);
   if (next >= history.length) stop();
  }, intervalMs);
 });
 doneBtn.addEventListener('click', close);
}

/** Dialog för att slå ihop två tvillinglappar och behålla röster + båda författarna. */
export function openTwinMerge(board, aId, bId) {
 const a = board.doc?.notes[aId];
 const b = board.doc?.notes[bId];
 if (!a || !b) return;
 const combined = a.text.trim() === b.text.trim() ? a.text : `${a.text.trim()}\n+ ${b.text.trim()}`;
 const cancelBtn = dom('button', {type: 'button', className: 'btn', 'data-m': 'cancel'}, 'Avbryt');
 const form = dom(
  'form',
  null,
  dom('label', {className: 'field'}, dom('span', 'Sammanslagen text'), dom('textarea', {name: 'merged', rows: 3, maxlength: 2000, value: combined})),
  dom('div', {className: 'row end'}, cancelBtn, dom('button', {type: 'submit', className: 'btn primary'}, 'Slå ihop'))
 );
 const {close} = openModal(
  board,
  [
   dom('h2', iconNode('gitMerge', 18), ' Slå ihop tvillinglappar'),
   dom('p', {className: 'muted small'}, 'Röster, reaktioner, poäng och författare slås samman utan att något går förlorat.'),
   form
  ],
  {label: 'Slå ihop tvillinglappar'}
 );
 cancelBtn.addEventListener('click', close);
 form.addEventListener('submit', async e => {
  e.preventDefault();
  const text = e.currentTarget.merged.value.trim();
  const r = await board.op({type: 'note.merge', keepId: aId, dropId: bId, text});
  if (r.ok) {
   close();
   toast(board.boardEl, 'Tvillinglapparna slogs ihop.');
  }
 });
}
