// Paneler: bjud in, kommentarer, rapport/förhandsgranskning, bekräftelsedialog och facilitatorns kontrollpanel.

import {escHtml, sanitizeUrl} from '../../core/sanitize.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {resolveToolApiBase} from '../../suite/hostAdapter.mjs';
import {openMagicFinder} from '../../suite/tokens.mjs';
import {findOpenSpot, newId} from '../model.mjs';
import {buildReport, reportToCsv, reportToHtml, reportToMarkdown} from '../report.mjs';
import {TEMPLATES} from '../templates.mjs';
import {qrSvg} from '../../qr/qr.mjs';
import {formatQrHostHint, renderUnifiedQrCardHtml, resolveShareInfo} from '../../suite/share.mjs';
import {confetti, toast} from './fx.mjs';
import {icon} from './icons.mjs';

const esc = escHtml;

const CUSTOM_TPL_KEY = 'emergens.board.customTemplates';

function loadCustomTemplates() {
 try {
  const raw = globalThis.localStorage?.getItem(CUSTOM_TPL_KEY);
  const parsed = raw ? JSON.parse(raw) : {};
  return parsed && typeof parsed === 'object' ? parsed : {};
 } catch {
  return {};
 }
}

function saveCustomTemplate(id, tpl) {
 try {
  const all = loadCustomTemplates();
  all[id] = tpl;
  globalThis.localStorage?.setItem(CUSTOM_TPL_KEY, JSON.stringify(all));
 } catch {
  // Ignore quota errors
 }
}

function modal(board, html, {size = '', label = 'Dialog'} = {}) {
 const layer = board.$('.layer');
 layer.innerHTML = `<div class="modal-backdrop"><div class="modal${size ? ` ${size}` : ''}" role="dialog" aria-modal="true" aria-label="${esc(label)}"><button class="mini close" aria-label="Stäng">${icon('x', 18)}</button>${html}</div></div>`;
 const backdrop = layer.firstElementChild;
 const onClose = [];
 let closed = false;
 const onEsc = e => {
  if (e.key === 'Escape' && !closed) {
   e.stopPropagation();
   close();
  }
 };
 const close = () => {
  if (closed) return;
  closed = true;
  globalThis.removeEventListener('keydown', onEsc, true);
  for (const fn of onClose) fn();
  layer.innerHTML = '';
 };
 backdrop.addEventListener('click', e => {
  if (e.target === backdrop || e.target.closest('.close')) close();
 });
 globalThis.addEventListener('keydown', onEsc, true);
 setTimeout(() => backdrop.querySelector('input, textarea, button:not(.close)')?.focus(), 20);
 return {el: backdrop.querySelector('.modal'), close, onClose: fn => onClose.push(fn)};
}

export function confirmDialog(board, {title, body, confirmLabel = 'Bekräfta', cancelLabel = 'Avbryt', danger = false}) {
 return new Promise(resolve => {
  const layer = board.$('.layer');
  layer.innerHTML = `<div class="modal-backdrop"><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title">
 <button class="mini close" aria-label="Stäng">${icon('x', 18)}</button>
 <h2 id="dlg-title">${esc(title)}</h2>
 ${body ? `<p class="muted">${esc(body)}</p>` : ''}
 <div class="row end">
  <button class="btn" data-dlg="cancel">${esc(cancelLabel)}</button>
  <button class="btn ${danger ? 'danger' : 'primary'}" data-dlg="ok">${esc(confirmLabel)}</button>
 </div>
</div></div>`;
  const backdrop = layer.firstElementChild;
  const finish = result => {
   layer.innerHTML = '';
   resolve(result);
  };
  backdrop.addEventListener('click', e => {
   if (e.target === backdrop || e.target.closest('.close') || e.target.closest('[data-dlg="cancel"]')) finish(false);
   else if (e.target.closest('[data-dlg="ok"]')) finish(true);
  });
  backdrop.addEventListener('keydown', e => {
   if (e.key === 'Escape') {
    e.preventDefault();
    finish(false);
   }
  });
  setTimeout(() => backdrop.querySelector('[data-dlg="ok"]')?.focus(), 20);
 });
}

async function copy(board, text, what) {
 try {
  await navigator.clipboard.writeText(text);
  toast(board.boardEl, `${what} kopierad.`);
 } catch {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.append(area);
  area.select();
  const ok = document.execCommand?.('copy');
  area.remove();
  toast(board.boardEl, ok ? `${what} kopierad.` : 'Kunde inte kopiera automatiskt – markera och kopiera texten i fältet.', ok ? {} : {tone: 'warn'});
 }
}

function adminKey(board) {
 return board.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${board.boardId}`);
}

async function api(board, path, init = {}) {
 const headers = {'content-type': 'application/json', ...(init.headers ?? {})};
 const key = adminKey(board);
 if (key) headers['x-admin-key'] = key;
 else {
  const session = sessionStorage.getItem(`emergens.board.session.${board.boardId}`);
  if (session) headers.authorization = `Bearer ${session}`;
 }
 const res = await fetch(`${board.server}/api/boards/${board.boardId}${path}`, {...init, headers});
 if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Fel ${res.status}`);
 return res;
}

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
 const {el} = modal(
  board,
  `<h2>Bjud in till ${esc(board.doc.title)}</h2>
<div class="share-grid">
 <div class="qr-big">${renderUnifiedQrCardHtml({joinUrl, code, hostHint: formatQrHostHint(joinUrl), size: 196, showMeta: false})}</div>
 <div class="share-info">
  <p class="muted">Skanna, öppna länken eller skriv koden på startsidan.</p>
  <div class="bigcode" aria-label="Kod ${esc(code)}">${esc(code).split('').join('<i></i>')}</div>
  <label class="field"><span>Länk</span><div class="row"><input readonly value="${esc(shortUrl)}"><button class="btn" data-copy="link">Kopiera</button></div></label>
  <div class="row wrap">
   <a class="btn" target="_blank" rel="noopener" href="https://teams.microsoft.com/share?href=${encodeURIComponent(joinUrl)}&msgText=${encodeURIComponent(teamsText)}">${icon('messageSquare', 15)} Dela i Teams</a>
   <a class="btn" target="_blank" rel="noopener" href="https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(board.doc.title)}&body=${encodeURIComponent(teamsText)}">${icon('mail', 15)} Gmail</a>
   <a class="btn" href="mailto:?subject=${encodeURIComponent(board.doc.title)}&body=${encodeURIComponent(teamsText)}">${icon('mail', 15)} E-post</a>
   <button class="btn" data-copy="text">${icon('copy', 15)} Kopiera inbjudan</button>
  </div>
  <div class="share-qr-controls">
   <label class="share-qr-pin">
    <input type="checkbox" data-qr-pin ${pinned ? 'checked' : ''}>
    <span>Visa QR-kod på din skärm (flytt- &amp; skalbar)</span>
   </label>
   <div class="share-qr-mode" role="group" aria-label="Bakgrund på hörn-QR">
    <span class="muted small">QR-bakgrund:</span>
    <div class="seg">
     <button type="button" data-qr-backdrop="solid" class="${backdrop === 'solid' ? 'on' : ''}">Solid</button>
     <button type="button" data-qr-backdrop="glass" class="${backdrop === 'glass' ? 'on' : ''}">Halvtransparent</button>
     <button type="button" data-qr-backdrop="blur" class="${backdrop === 'blur' ? 'on' : ''}">Blurrad</button>
    </div>
   </div>
  </div>
  ${adminUrl ? `<details class="admin-link"><summary>Facilitatorlänk (ge till medfacilitatorer)</summary><div class="row"><input readonly value="${esc(adminUrl)}"><button class="btn" data-copy="admin">Kopiera</button></div><p class="muted small">Den som har länken kan styra boardet.</p></details>` : ''}
  <button class="btn ghost" data-present>${icon('maximize', 15)} Visa i helskärm för rummet</button>
 </div>
</div>`,
  {size: 'wide', label: 'Bjud in'}
 );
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
  if (what === 'link') copy(board, shortUrl, 'Länken');
  if (what === 'text') copy(board, teamsText, 'Inbjudan');
  if (what === 'admin') copy(board, adminUrl, 'Facilitatorlänken');
  if (e.target.closest('[data-present]')) {
   el.classList.add('present');
   el.requestFullscreen?.().catch(() => {});
  }
 });
}

const VIS_META = {
 all: {label: 'Alla', ico: 'globe', hint: 'Synlig för alla deltagare och kommer med i rapporten.'},
 author: {label: 'Skaparen', ico: 'user', hint: 'Bara du och den som skapade lappen ser kommentaren.'},
 private: {label: 'Bara jag', ico: 'lock', hint: 'Privat anteckning – bara du ser den här kommentaren.'}
};

export function openComments(board, noteId) {
 const note = board.doc?.notes[noteId];
 if (!note) return;
 let visibility = 'all';
 const {el, onClose} = modal(
  board,
  `<h2>Kommentarer</h2>
<div class="comment-note-preview" style="border-left-color:${esc(note.color === '#18181b' ? 'var(--accent)' : note.color)}">${esc(note.text) || '<span class="muted">(tom)</span>'}</div>
<div class="comment-list" id="cmt-list"></div>
<form class="comment-form" id="cmt-form">
 <div class="vis-seg" role="radiogroup" aria-label="Vem får se kommentaren">
  ${Object.entries(VIS_META)
   .map(
    ([id, m]) => `<button type="button" data-vis="${id}" class="${id === visibility ? 'on' : ''}" title="${esc(m.hint)}">${icon(m.ico, 13)} ${m.label}</button>`
   )
   .join('')}
 </div>
 <p class="muted small" id="cmt-vis-hint">${esc(VIS_META[visibility].hint)}</p>
 <textarea name="text" maxlength="600" placeholder="Skriv en kommentar…" aria-label="Kommentar" required></textarea>
 <div class="row end">
  <button class="btn primary" type="submit">${icon('send', 14)} Skicka</button>
 </div>
</form>`,
  {label: 'Kommentarer'}
 );

 const listEl = el.querySelector('#cmt-list');
 const renderList = () => {
  const cur = board.doc?.notes[noteId];
  const comments = cur?.comments ?? [];
  if (!comments.length) {
   listEl.innerHTML = '<p class="muted small">Inga kommentarer ännu.</p>';
   return;
  }
  listEl.innerHTML = comments
   .map(c => {
    const m = VIS_META[c.visibility] ?? VIS_META.all;
    const canDel = c.authorId === board.me.id || (board.isAdmin && c.visibility !== 'private');
    const hideAuthor = Boolean(board.isAnonymizedView?.() || board.doc?.settings?.anonymous || cur?.anonymous);
    const authorLabel = hideAuthor && c.authorId !== board.me.id ? 'Anonym' : hideAuthor ? `${c.authorName} (du)` : c.authorName;
    const time = new Date(c.createdAt).toLocaleTimeString('sv-SE', {hour: '2-digit', minute: '2-digit'});
    return `<div class="comment-item">
 <div class="comment-head">
  <b>${esc(authorLabel)}</b>
  <span class="vis-badge ${esc(c.visibility)}">${icon(m.ico, 11)} ${m.label}</span>
  <time>${time}</time>
  ${canDel ? `<button type="button" class="mini" data-del-cmt="${esc(c.id)}" aria-label="Ta bort kommentar" title="Ta bort">${icon('trash', 13)}</button>` : ''}
 </div>
 <p class="comment-body">${esc(c.text)}</p>
</div>`;
   })
   .join('');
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
   el.querySelector('#cmt-vis-hint').textContent = VIS_META[visibility].hint;
   return;
  }
  const delId = e.target.closest('[data-del-cmt]')?.dataset.delCmt;
  if (delId) await board.op({type: 'note.comment.delete', id: noteId, commentId: delId});
 });

 const form = el.querySelector('#cmt-form');
 const area = form.querySelector('textarea');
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

function parseCsvRows(csvText) {
 const clean = csvText.replace(/^\uFEFF/, '');
 const rows = [];
 let row = [];
 let cell = '';
 let inQuotes = false;
 for (let i = 0; i < clean.length; i++) {
  const ch = clean[i];
  if (inQuotes) {
   if (ch === '"' && clean[i + 1] === '"') {
    cell += '"';
    i++;
   } else if (ch === '"') inQuotes = false;
   else cell += ch;
  } else if (ch === '"') inQuotes = true;
  else if (ch === ',') {
   row.push(cell);
   cell = '';
  } else if (ch === '\r' && clean[i + 1] === '\n') {
   row.push(cell);
   rows.push(row);
   row = [];
   cell = '';
   i++;
  } else if (ch === '\n') {
   row.push(cell);
   rows.push(row);
   row = [];
   cell = '';
  } else cell += ch;
 }
 if (cell.length || row.length) {
  row.push(cell);
  rows.push(row);
 }
 return rows;
}

export async function openExport(board) {
 let info = {sinks: [], autoExport: null};
 try {
  info = await (await api(board, '/settings')).json();
 } catch {
  // Host may not expose /settings; local report preview still works cleanly.
 }
 const sinks = info.sinks
  .map(
   s =>
    `<label class="check"><input type="checkbox" name="sink" value="${esc(s.id)}" ${info.autoExport?.sinks?.includes(s.id) ? 'checked' : ''}> ${esc(s.label)}</label>`
  )
  .join('');
 const boardSections = Object.values(board.doc?.sections ?? {}).sort((a, b) => a.y - b.y || a.x - b.x);
 const hasLooseNotes = Object.values(board.doc?.notes ?? {}).some(n => !n.pinned && n.kind !== 'heading' && !n.sectionId);
 const defaultAnon = Boolean(board.isAnonymizedView?.() || board.doc?.settings?.anonymous);
 const include = {
  highlights: true,
  topPicks: true,
  actions: true,
  openActions: true,
  clusters: true,
  sections: true,
  comments: true,
  participants: true,
  embeds: true,
  timeline: true
 };
 const selectedSections = new Set([...boardSections.map(s => s.id), ...(hasLooseNotes ? ['__loose__'] : [])]);
 let anonymize = defaultAnon;
 const partDefs = [
  ['highlights', 'I korthet'],
  ['topPicks', 'Topplistan'],
  ['actions', 'Ansvariga'],
  ['openActions', 'Öppna actions'],
  ['clusters', 'Teman'],
  ['sections', 'Sektioner & kort'],
  ['comments', 'Kommentarer'],
  ['participants', 'Deltagare'],
  ['embeds', 'Inbäddade'],
  ['timeline', 'Tidslinje']
 ];
 const {el} = modal(
  board,
  `<h2>Rapport och förhandsgranskning</h2>
<div class="preview-bar">
 <div class="preview-tabs" role="tablist" aria-label="Rapportformat">
  <button type="button" role="tab" data-fmt="html" class="on" aria-selected="true">${icon('eye', 14)} HTML</button>
  <button type="button" role="tab" data-fmt="md" aria-selected="false">${icon('fileText', 14)} Markdown</button>
  <button type="button" role="tab" data-fmt="csv" aria-selected="false">${icon('table', 14)} Excel / CSV</button>
  <button type="button" role="tab" data-fmt="json" aria-selected="false">${icon('code', 14)} JSON</button>
 </div>
 <div class="row wrap">
  <button class="btn primary sm" data-dl-active>${icon('download', 14)} Ladda ner</button>
  <button class="btn sm" data-copy-active>${icon('copy', 14)} Kopiera</button>
  <button class="btn sm" data-share="print">${icon('printer', 14)} Skriv ut / PDF</button>
  <button class="btn sm" data-share="gmail">${icon('mail', 14)} Gmail</button>
  <button class="btn sm" data-share="mailto">${icon('mail', 14)} E-post</button>
 </div>
</div>
<details class="report-opts" open>
 <summary style="cursor:pointer;font-size:12px;font-weight:700">Anpassa vad som tas med</summary>
 <div class="report-opts-row" style="margin-top:6px">
  ${partDefs.map(([k, lbl]) => `<label class="check"><input type="checkbox" data-rep-inc="${k}" checked> ${lbl}</label>`).join('')}
  <label class="check"><input type="checkbox" data-rep-anon ${anonymize ? 'checked' : ''}> Anonymisera namn</label>
 </div>
 ${
  boardSections.length || hasLooseNotes
   ? `<div class="report-opts-row" style="margin-top:4px;padding-top:6px;border-top:1px solid var(--line)"><span class="muted small" style="font-weight:700">Sektioner:</span>${boardSections
      .map(s => `<label class="check"><input type="checkbox" data-rep-sec="${esc(s.id)}" checked> ${esc(s.title)}</label>`)
      .join('')}${hasLooseNotes ? '<label class="check"><input type="checkbox" data-rep-sec="__loose__" checked> Utanför sektioner</label>' : ''}</div>`
   : ''
 }
</details>
<div class="preview-stage" id="preview-stage"><p class="muted" style="padding:18px">Laddar förhandsgranskning…</p></div>
${
 info.sinks.length
  ? `<form class="sinks"><h3>Skicka automatiskt</h3>${sinks}
<label class="field"><span>Mottagare (för mejl, kommaseparerat)</span><input name="recipients" placeholder="namn@foretag.se" value="${esc(info.autoExport?.recipients?.join(', ') ?? '')}"></label>
<div class="row wrap"><button class="btn primary" type="submit" data-mode="now">Skicka nu</button><button class="btn" type="submit" data-mode="auto">Skicka när sessionen avslutas</button></div>
<div class="results" aria-live="polite"></div></form>`
  : '<p class="muted small">Tips: konfigurera Teams-kanal, OneDrive eller mejl på servern så kan rapporten skickas automatiskt.</p>'
}`,
  {size: 'xl', label: 'Rapport och förhandsgranskning'}
 );

 const stage = el.querySelector('#preview-stage');
 const cache = new Map();
 let activeFmt = 'html';

 async function fetchFormat(fmt) {
  if (cache.has(fmt)) return cache.get(fmt);
  if (board.doc) {
   const report = buildReport(board.doc, {
    include,
    sectionIds: [...selectedSections],
    anonymize
   });
   const slug =
    (board.doc?.title || 'board')
     .toLowerCase()
     .replace(/[^a-z0-9]+/gi, '-')
     .replace(/^-|-$/g, '') || 'board';
   const text =
    fmt === 'html' ? reportToHtml(report) : fmt === 'md' ? reportToMarkdown(report) : fmt === 'csv' ? reportToCsv(report) : JSON.stringify(report, null, 2);
   const entry = {text, filename: `${slug}.${fmt}`};
   cache.set(fmt, entry);
   return entry;
  }
  const res = await api(board, `/report.${fmt}`);
  const text = await res.text();
  const disp = res.headers.get('content-disposition') ?? '';
  const filename = decodeURIComponent(disp.split("''")[1] ?? `board.${fmt}`);
  const entry = {text, filename};
  cache.set(fmt, entry);
  return entry;
 }

 el.querySelector('.report-opts')?.addEventListener('change', e => {
  const incKey = e.target.dataset?.repInc;
  if (incKey) include[incKey] = Boolean(e.target.checked);
  const secId = e.target.dataset?.repSec;
  if (secId) {
   if (e.target.checked) selectedSections.add(secId);
   else selectedSections.delete(secId);
  }
  if (e.target.hasAttribute('data-rep-anon')) anonymize = Boolean(e.target.checked);
  cache.clear();
  showPreview(activeFmt);
 });

 async function showPreview(fmt) {
  activeFmt = fmt;
  el.querySelectorAll('[data-fmt]').forEach(b => {
   const on = b.dataset.fmt === fmt;
   b.classList.toggle('on', on);
   b.setAttribute('aria-selected', String(on));
  });
  stage.innerHTML = '<p class="muted" style="padding:18px">Laddar förhandsgranskning…</p>';
  try {
   const {text} = await fetchFormat(fmt);
   if (activeFmt !== fmt) return;
   if (fmt === 'html') {
    const frame = document.createElement('iframe');
    frame.className = 'report-frame';
    frame.setAttribute('sandbox', '');
    frame.setAttribute('title', 'HTML-rapport');
    frame.srcdoc = text;
    stage.replaceChildren(frame);
   } else if (fmt === 'csv') {
    const rows = parseCsvRows(text);
    const [head, ...body] = rows;
    const tableHtml = head
     ? `<div class="preview-table-wrap"><table class="preview-table"><thead><tr>${head.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${body
        .map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div>`
     : '<p class="muted" style="padding:18px">Tom CSV-rapport.</p>';
    stage.innerHTML = tableHtml;
   } else {
    const pre = document.createElement('pre');
    pre.className = 'preview-code';
    pre.textContent = text;
    stage.replaceChildren(pre);
   }
  } catch (error) {
   stage.innerHTML = `<p class="muted" style="padding:18px">${esc(error.message)}</p>`;
  }
 }

 showPreview('html');

 async function summaryText() {
  const report = JSON.parse((await fetchFormat('json')).text);
  const lines = [`${report.board.title}`, '', ...report.highlights.map(h => `• ${h}`)];
  if (report.topPicks.length) lines.push('', 'Topplistan:', ...report.topPicks.map((n, i) => `${i + 1}. ${n.text} (${n.picks} röster)`));
  if (report.actions.length) lines.push('', 'Actions:', ...report.actions.map(a => `- ${a.claimedBy}: ${a.text}`));
  if (board.meta?.joinUrl) lines.push('', board.meta.joinUrl);
  return lines.join('\n');
 }

 el.addEventListener('click', async e => {
  const fmt = e.target.closest('[data-fmt]')?.dataset.fmt;
  if (fmt) return showPreview(fmt);
  try {
   if (e.target.closest('[data-dl-active]')) {
    const {text, filename} = await fetchFormat(activeFmt);
    const mime = {html: 'text/html', md: 'text/markdown', csv: 'text/csv', json: 'application/json'}[activeFmt] ?? 'text/plain';
    const blob = new Blob([text], {type: `${mime};charset=utf-8`});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
   }
   if (e.target.closest('[data-copy-active]')) {
    const content = activeFmt === 'html' ? await summaryText() : (await fetchFormat(activeFmt)).text;
    copy(board, content, activeFmt === 'html' ? 'Sammanfattningen' : `${activeFmt.toUpperCase()}-rapporten`);
    return;
   }
   const share = e.target.closest('[data-share]')?.dataset.share;
   if (share === 'gmail')
    window.open(
     `https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(`Sammanfattning: ${board.doc.title}`)}&body=${encodeURIComponent(await summaryText())}`,
     '_blank',
     'noopener'
    );
   if (share === 'mailto')
    location.href = `mailto:?subject=${encodeURIComponent(`Sammanfattning: ${board.doc.title}`)}&body=${encodeURIComponent((await summaryText()).slice(0, 1800))}`;
   if (share === 'print') {
    const html = (await fetchFormat('html')).text;
    const w = window.open('', '_blank');
    if (w) {
     w.document.write(html);
     w.document.close();
     setTimeout(() => w.print(), 300);
    }
   }
  } catch (error) {
   toast(board.boardEl, error.message, {tone: 'warn'});
  }
 });

 el.querySelector('form.sinks')?.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const mode = e.submitter?.dataset.mode;
  const ids = [...form.querySelectorAll('input[name=sink]:checked')].map(i => i.value);
  const recipients = form.recipients.value
   .split(/[,;\s]+/)
   .map(s => s.trim())
   .filter(Boolean);
  const out = form.querySelector('.results');
  out.textContent = 'Skickar…';
  try {
   const body = await (await api(board, '/export', {method: 'POST', body: JSON.stringify({sinks: ids, recipients, auto: mode === 'auto'})})).json();
   if (mode === 'auto') out.textContent = ids.length ? 'Skickas automatiskt när du avslutar sessionen.' : 'Automatisk export avstängd.';
   else
    out.innerHTML = body.results
     .map(r => {
      const safeUrl = sanitizeUrl(r.url);
      return `<div>${esc(r.message ?? r.error)}${safeUrl ? ` – <a href="${esc(safeUrl)}" target="_blank" rel="noopener">öppna</a>` : ''}</div>`;
     })
     .join('');
  } catch (error) {
   out.textContent = error.message;
  }
 });
}

function votingDescription(mode, limit, hidden, pointBudget = 100) {
 if (mode === 'off') return 'Röstning är avstängd. Deltagare kan fortfarande reagera på enskilda lappar.';
 if (mode === 'points') {
  const base = `Varje deltagare får ${pointBudget} poäng att fördela fritt över valfria lappar.`;
  return hidden ? `${base} Andras poäng döljs tills du stänger av blinda val.` : base;
 }
 const scope =
  mode === 'board'
   ? `Varje deltagare får lägga upp till ${limit} ${limit === 1 ? 'röst' : 'röster'} fritt över hela boardet.`
   : `Varje deltagare får lägga upp till ${limit} ${limit === 1 ? 'röst' : 'röster'} per sektion (sektioner kan också få ett eget antal i sektionsmenyn).`;
 return hidden ? `${scope} Andras val hålls dolda tills du stänger av blinda val.` : scope;
}

export const DEFAULT_PHASES = [
 {label: 'Tyst skrivande', patch: {allowMemberCreate: true, pickMode: 'off'}},
 {label: 'Avslöja & gruppera', patch: {allowMemberCreate: true}},
 {label: 'Rösta', patch: {pickMode: 'board', allowMemberCreate: false}},
 {label: 'Diskutera topp', patch: {}},
 {label: 'Fördela ansvar', patch: {claimMode: 'multi', spotlight: null}}
];

export function openAdminDrawer(board) {
 const layer = board.$('.layer');
 const s = board.doc.settings;
 const wm = s.watermark ?? {preset: 'none', text: '', imageUrl: '', style: 'center', opacity: 0.08};
 let templates = [...Object.values(TEMPLATES), ...Object.values(loadCustomTemplates())];
 fetch(`${board.server}/api/templates`)
  .then(r => (r.ok ? r.json() : null))
  .then(list => {
   if (!Array.isArray(list) || !list.length) return;
   const byId = new Map(templates.map(t => [t.id, t]));
   for (const r of list) if (!byId.has(r.id)) byId.set(r.id, r);
   templates = [...byId.values()];
   const sel = layer.querySelector('select[name=template]');
   if (sel) sel.innerHTML = templates.map(t => `<option value="${esc(t.id)}">${esc(t.emoji ?? '')} ${esc(t.name)}</option>`).join('');
  })
  .catch(() => {});
 const tabs = [
  {id: 'flow', label: 'Flöde'},
  {id: 'rules', label: 'Regler'},
  {id: 'surface', label: 'Yta'},
  {id: 'report', label: 'Rapport'}
 ];
 let activeTab = board._adminTab ?? 'flow';
 const opt = (value, current, label) => `<option value="${value}" ${String(current) === String(value) ? 'selected' : ''}>${label}</option>`;
 const curPhase = s.phase;
 layer.innerHTML = `<div class="drawer-backdrop"><aside class="drawer" role="dialog" aria-label="Facilitatorpanel">
<header><h2>${icon('sliders', 17)} Facilitera</h2><button class="mini close" aria-label="Stäng">${icon('x', 18)}</button></header>
<div class="drawer-tabs" role="tablist" aria-label="Facilitera-flikar">
 ${tabs.map(t => `<button type="button" role="tab" aria-selected="${t.id === activeTab}" data-dtab="${t.id}" class="${t.id === activeTab ? 'on' : ''}">${t.label}</button>`).join('')}
</div>

<div data-dpanel="flow" ${activeTab === 'flow' ? '' : 'hidden'}>
 <section><h3>Körschema</h3>
  <div class="phase-track">
   ${DEFAULT_PHASES.map(
    (p, idx) =>
     `<button type="button" class="phase-step${curPhase?.index === idx ? ' on' : ''}" data-phase="${idx}"><b>${idx + 1}.</b><span>${p.label}</span></button>`
   ).join('')}
  </div>
  <div class="row wrap">
   <button type="button" class="btn primary sm" data-a="phase-next">${icon('arrowRight', 14)} ${curPhase ? 'Nästa fas' : 'Starta körschema'}</button>
   ${curPhase ? '<button type="button" class="btn ghost sm" data-a="phase-clear">Avsluta</button>' : ''}
  </div>
 </section>

 <section><h3>Rundor &amp; samling</h3>
  <div class="row wrap">
   ${s.ghost ? `<button class="btn primary" data-a="reveal">${icon('eye', 15)} Avslöja nu</button>` : `<select name="ghostSeconds" aria-label="Längd på tyst runda">${opt(0, 180, 'Ingen tidsgräns')}${[60, 120, 180, 300, 600].map(v => opt(v, 180, `${v / 60} min`)).join('')}</select><button class="btn primary" data-a="ghost">${icon('eyeOff', 15)} Starta tyst runda</button>`}
  </div>
  <p class="muted small">I en tyst runda ser deltagare bara suddiga kort från andra tills du avslöjar dem.</p>
  <div class="row wrap">
   <button class="btn" data-a="magnet">${icon('magnet', 15)} Gruppera efter tema (Magneter)</button>
   <button class="btn" data-a="unmagnet">Rensa gruppramar</button>
  </div>
  <div class="row wrap">
   <button class="btn" data-a="spotlight">${icon('target', 15)} ${s.spotlight ? 'Avsluta Spotlight' : 'Spotlight på toppval'}</button>
   <button class="btn" data-a="summon">${icon('crosshair', 15)} Samla alla hit</button>
   <button class="btn" data-a="celebrate">${icon('party', 15)} Konfetti</button>
   <button class="btn" data-a="fit">${icon('maximize', 15)} Visa allt</button>
  </div>
 </section>

 <section><h3>Check-in, tidskapsel &amp; tidsresa</h3>
  <div class="row wrap">
   <button class="btn" data-a="checkin-scale">${icon('activity', 15)} Check-in skala</button>
   <button class="btn" data-a="checkin-matrix">${icon('compass', 15)} Check-in 2×2</button>
   <button class="btn" data-a="capsule-create">${icon('archive', 15)} Skapa tidskapsel</button>
   <button class="btn" data-a="replay">${icon('history', 15)} Spela upp 15s</button>
  </div>
  <p class="muted small"><strong>Check-in:</strong> låter alla placera sin markör direkt på ytan.<br><strong>Tidskapsel:</strong> förseglar era 5 högst röstade kort/åtaganden som ett låst paket att öppna vid nästa möte för att stämma av vad som blev gjort.</p>
  ${board.doc?.capsule ? `<div class="info-note" style="margin-top:6px">Aktiv tidskapsel: <strong>${esc(board.doc.capsule.sourceTitle || 'Förseglad')}</strong> (${board.doc.capsule.items?.length ?? 0} punkter)</div>` : ''}
 </section>

 <section><h3>Dela upp i lag &amp; grupper</h3>
  <div class="row wrap" style="align-items:center">
   <label style="display:inline-flex;align-items:center;gap:6px;font-size:12px">Antal lag
    <select name="teamCount" style="padding:4px 8px;border-radius:6px">
     ${[2, 3, 4, 5, 6].map(n => `<option value="${n}">${n} lag</option>`).join('')}
    </select>
   </label>
   <button type="button" class="btn sm" data-a="teams-shuffle">Slumpa lag</button>
  </div>
  <label class="check" style="margin-top:6px"><input type="checkbox" name="teamsHidden" checked> Dölj lagflikar för övriga (endast egna laget + facilitator ser)</label>
  <div id="teams-preview" class="muted small" style="margin:6px 0"></div>
  <div class="row wrap">
   <button type="button" class="btn sm primary" data-a="teams-tabs">Skapa flikar för lagen</button>
   <button type="button" class="btn sm" data-a="teams-sections">Skapa sektioner för lagen</button>
   ${(board.doc?.settings?.tabs?.length ?? 1) > 1 ? `<button type="button" class="btn sm" data-a="teams-merge">Merga tillbaka till Huvudvy</button>` : ''}
  </div>
 </section>
</div>

<div data-dpanel="rules" ${activeTab === 'rules' ? '' : 'hidden'}>
 <section><h3>Röstning</h3>
  <div class="seg" role="radiogroup" aria-label="Röstningsläge">
   <button type="button" data-pickmode="off" class="${s.pickMode === 'off' ? 'on' : ''}">Avstängd</button>
   <button type="button" data-pickmode="board" class="${s.pickMode === 'board' ? 'on' : ''}">Hela boardet</button>
   <button type="button" data-pickmode="section" class="${s.pickMode === 'section' ? 'on' : ''}">Per sektion</button>
   <button type="button" data-pickmode="points" class="${s.pickMode === 'points' ? 'on' : ''}">100 poäng</button>
  </div>
  <p class="muted small" id="voting-desc">${esc(votingDescription(s.pickMode, s.pickLimit, s.picksHidden, s.pointBudget))}</p>
  <div id="voting-options" ${s.pickMode === 'off' ? 'hidden' : ''}>
   <div class="field" id="pick-limit-row" ${s.pickMode === 'points' ? 'hidden' : ''}>
    <span>Röster per deltagare</span>
    <div class="quick-nums">
     ${[1, 2, 3, 5].map(n => `<button type="button" data-pickn="${n}" class="${s.pickLimit === n ? 'on' : ''}">${n}</button>`).join('')}
     <input name="pickLimit" type="number" min="0" max="99" value="${s.pickLimit}" aria-label="Antal röster per deltagare">
    </div>
   </div>
   <div class="field" id="point-budget-row" ${s.pickMode === 'points' ? '' : 'hidden'}>
    <span>Poängbudget per deltagare</span>
    <div class="quick-nums">
     ${[50, 100, 200].map(n => `<button type="button" data-budgetn="${n}" class="${(s.pointBudget ?? 100) === n ? 'on' : ''}">${n}p</button>`).join('')}
     <input name="pointBudget" type="number" min="10" max="1000" value="${s.pointBudget ?? 100}" aria-label="Poängbudget per deltagare">
    </div>
   </div>
   <label class="check" style="margin-top:8px"><input type="checkbox" name="picksHidden" ${s.picksHidden ? 'checked' : ''}> Dölj andras röster tills vi är klara (blinda val)</label>
  </div>
 </section>

 <section><h3>Regler</h3>
  <label class="field"><span>Ansvarsläge (ta ägarskap / lås lapp)</span><select name="claimMode">${opt('multi', s.claimMode, 'Flera per person')}${opt('single', s.claimMode, 'En i taget')}${opt('off', s.claimMode, 'Av')}</select></label>
  <label class="field"><span>Max ansvar per person (0 = obegränsat)</span><input name="claimLimit" type="number" min="0" max="99" value="${s.claimLimit}"></label>
  <label class="field"><span>Färger</span><select name="colorMode">${opt('free', s.colorMode, 'Fritt val per lapp')}${opt('assigned', s.colorMode, 'Tilldelad färg per person')}</select></label>
  <label class="field"><span>Typsnitt (standard)</span><select name="font">${opt('consid', s.font ?? 'consid', 'Consid Sans')}${opt('sans', s.font ?? 'consid', 'Modern Sans')}${opt('serif', s.font ?? 'consid', 'Klassisk Serif')}${opt('mono', s.font ?? 'consid', 'Monospace')}${opt('hand', s.font ?? 'consid', 'Handskriven')}</select></label>
  <label class="check"><input type="checkbox" name="anonymous" ${s.anonymous ? 'checked' : ''}> Anonymt rum för alla (döljer namn, pekare, avatarer &amp; rapport)</label>
  <label class="check"><input type="checkbox" name="blurOthers" ${s.blurOthers ? 'checked' : ''}> Blurra andras lappar för alla deltagare</label>
  <label class="check"><input type="checkbox" name="allowMemberCreate" ${s.allowMemberCreate ? 'checked' : ''}> Deltagare får skapa lappar</label>
  <label class="check"><input type="checkbox" name="allowMemberDelete" ${s.allowMemberDelete ? 'checked' : ''}> Deltagare får ta bort andras lappar</label>
  <label class="field"><span>Max lappar per person (0 = obegränsat)</span><input name="maxNotesPerUser" type="number" min="0" max="999" value="${s.maxNotesPerUser}"></label>
  <label class="check"><input type="checkbox" name="frozen" ${s.frozen ? 'checked' : ''}> ${icon('snowflake', 15)} Frys boardet (bara facilitatorer kan ändra)</label>
 </section>
</div>

<div data-dpanel="surface" ${activeTab === 'surface' ? '' : 'hidden'}>
 <section><h3>Struktur och mallar</h3>
  <div class="row wrap">
   <button class="btn" data-a="section">${icon('layoutSection', 15)} Ny sektion</button>
   <button class="btn" data-a="pinned">${icon('pin', 15)} Instruktionslapp</button>
  </div>
  <label class="field"><span>Ladda mall</span><select name="template">${templates.map(t => `<option value="${esc(t.id)}">${esc(t.emoji ?? '')} ${esc(t.name)}</option>`).join('')}</select></label>
  <div class="row wrap">
   <button class="btn" data-a="tpl-add">Lägg till bredvid</button>
   <button class="btn" data-a="tpl-replace">Ersätt allt</button>
   <button class="btn" data-a="tpl-save">${icon('save', 15)} Spara som mall</button>
  </div>
  <form class="inline-save" id="tpl-save-form" hidden>
   <label class="field"><span>Namn på mallen</span><input name="tplName" maxlength="60" value="${esc(board.doc.title)}" required></label>
   <div class="row end">
    <button class="btn sm" type="button" data-a="tpl-save-cancel">Avbryt</button>
    <button class="btn sm primary" type="submit">Spara mall</button>
   </div>
  </form>
 </section>

 <section><h3>Vattenmärke i bakgrunden</h3>
  <label class="field"><span>Typ</span><select name="wmPreset">${opt('none', wm.preset ?? 'none', 'Egen text')}${opt('consid', wm.preset ?? 'none', 'Consid-logotyp')}${opt('image', wm.preset ?? 'none', 'Egen bild-URL')}</select></label>
  <label class="field"><span>Text (valfri vid logotyp/bild)</span><input name="wmText" maxlength="80" placeholder="T.ex. Konfidentiellt · Sprint 42" value="${esc(wm.text ?? '')}"></label>
  <label class="field"><span>Bild-URL (om bild valts)</span><input name="wmImageUrl" maxlength="500" placeholder="https://…/logo.png" value="${esc(wm.imageUrl ?? '')}"></label>
  <div class="row wrap">
   <label class="field" style="flex:1"><span>Placering</span><select name="wmStyle">${opt('center', wm.style ?? 'center', 'Centrerad')}${opt('diagonal', wm.style ?? 'center', 'Diagonal')}${opt('corner', wm.style ?? 'center', 'Nedre hörnet')}</select></label>
   <label class="field" style="flex:1"><span>Styrka</span><select name="wmOpacity">${opt(0.04, wm.opacity ?? 0.08, 'Diskret')}${opt(0.08, wm.opacity ?? 0.08, 'Normal')}${opt(0.15, wm.opacity ?? 0.08, 'Tydlig')}</select></label>
  </div>
  <div class="row wrap">
   <button class="btn primary sm" data-a="wm-apply">${icon('stamp', 14)} Uppdatera vattenmärke</button>
   <button class="btn ghost sm" data-a="wm-clear">Ta bort</button>
  </div>
 </section>
</div>

<div data-dpanel="report" ${activeTab === 'report' ? '' : 'hidden'}>
 <section><h3>Rapport &amp; avslut</h3>
  <div class="row wrap"><button class="btn primary" data-a="export">${icon('download', 15)} Förhandsgranska &amp; exportera</button><button class="btn" data-a="replay">${icon('history', 15)} Mötestidslinje (15s)</button>${board.doc.closedAt ? '<button class="btn" data-a="reopen">Öppna igen</button>' : `<button class="btn danger" data-a="close">${icon('flag', 15)} Avsluta sessionen</button>`}</div>
  <p class="muted small">När sessionen avslutas låses boardet och automatisk export körs.</p>
 </section>
</div>
</aside></div>`;
 const backdrop = layer.firstElementChild;
 const drawer = backdrop.querySelector('.drawer');
 const close = () => (layer.innerHTML = '');
 backdrop.addEventListener('click', e => {
  if (e.target === backdrop || e.target.closest('.close')) close();
 });

 const refreshVotingUi = () => {
  const cur = board.doc.settings;
  drawer.querySelector('#voting-desc').textContent = votingDescription(cur.pickMode, cur.pickLimit, cur.picksHidden, cur.pointBudget);
  drawer.querySelector('#voting-options').hidden = cur.pickMode === 'off';
  drawer.querySelector('#pick-limit-row').hidden = cur.pickMode === 'points';
  drawer.querySelector('#point-budget-row').hidden = cur.pickMode !== 'points';
  drawer.querySelectorAll('[data-pickmode]').forEach(b => b.classList.toggle('on', b.dataset.pickmode === cur.pickMode));
  drawer.querySelectorAll('[data-pickn]').forEach(b => b.classList.toggle('on', Number(b.dataset.pickn) === cur.pickLimit));
  drawer.querySelectorAll('[data-budgetn]').forEach(b => b.classList.toggle('on', Number(b.dataset.budgetn) === (cur.pointBudget ?? 100)));
 };

 drawer.addEventListener('change', e => {
  const input = e.target;
  if (['template', 'ghostSeconds', 'tplName', 'wmPreset', 'wmText', 'wmImageUrl', 'wmStyle', 'wmOpacity'].includes(input.name)) return;
  const value = input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value;
  board.op({type: 'board.settings', patch: {[input.name]: value}}).then(r => {
   if (r.ok) refreshVotingUi();
  });
 });

 drawer.querySelector('#tpl-save-form').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const name = form.tplName.value.trim();
  if (!name) return;
  const id = `custom_${Date.now().toString(36)}`;
  const tpl = {
   id,
   name,
   emoji: '📌',
   title: name,
   sections: Object.values(board.doc.sections ?? {}).map(s => ({...s})),
   notes: Object.values(board.doc.notes ?? {}).map(n => ({...n})),
   settings: {...(board.doc.settings ?? {})}
  };
  saveCustomTemplate(id, tpl);
  const sel = drawer.querySelector('[name=template]');
  if (sel) {
   const opt = document.createElement('option');
   opt.value = id;
   opt.textContent = `📌 ${name}`;
   sel.append(opt);
   sel.value = id;
  }
  if (board.server) {
   try {
    await fetch(`${board.server}/api/boards/${encodeURIComponent(board.boardId)}/template`, {
     method: 'POST',
     headers: {'content-type': 'application/json'},
     body: JSON.stringify({name})
    });
   } catch {
    // Saved locally even if host has no /template endpoint
   }
  }
  form.hidden = true;
  toast(board.boardEl, `Mallen ”${name}” är sparad.`);
 });

 drawer.addEventListener('click', async e => {
  const dtab = e.target.closest('[data-dtab]')?.dataset.dtab;
  if (dtab) {
   activeTab = dtab;
   board._adminTab = dtab;
   drawer.querySelectorAll('[data-dtab]').forEach(b => {
    const on = b.dataset.dtab === dtab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
   });
   drawer.querySelectorAll('[data-dpanel]').forEach(p => (p.hidden = p.dataset.dpanel !== dtab));
   return;
  }
  const phaseIdx = e.target.closest('[data-phase]')?.dataset.phase;
  if (phaseIdx !== undefined) {
   const idx = Number(phaseIdx);
   await board.applyPhase(idx, DEFAULT_PHASES);
   drawer.querySelectorAll('[data-phase]').forEach(b => b.classList.toggle('on', Number(b.dataset.phase) === idx));
   return;
  }
  const modeBtn = e.target.closest('[data-pickmode]');
  if (modeBtn) {
   const pickMode = modeBtn.dataset.pickmode;
   const r = await board.op({type: 'board.settings', patch: {pickMode}});
   if (r.ok) refreshVotingUi();
   return;
  }
  const nBtn = e.target.closest('[data-pickn]');
  if (nBtn) {
   const pickLimit = Number(nBtn.dataset.pickn);
   drawer.querySelector('input[name="pickLimit"]').value = String(pickLimit);
   const r = await board.op({type: 'board.settings', patch: {pickLimit}});
   if (r.ok) refreshVotingUi();
   return;
  }
  const bBtn = e.target.closest('[data-budgetn]');
  if (bBtn) {
   const pointBudget = Number(bBtn.dataset.budgetn);
   drawer.querySelector('input[name="pointBudget"]').value = String(pointBudget);
   const r = await board.op({type: 'board.settings', patch: {pointBudget}});
   if (r.ok) refreshVotingUi();
   return;
  }
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (!a) return;
  const center = board.viewCenter();
  const tplId = drawer.querySelector('[name=template]')?.value;
  if (a === 'phase-next') {
   const nextIdx = board.doc.settings.phase ? (board.doc.settings.phase.index + 1) % DEFAULT_PHASES.length : 0;
   await board.applyPhase(nextIdx, DEFAULT_PHASES);
   close();
  }
  if (a === 'phase-clear') {
   await board.op({type: 'phase.set', phase: null});
   close();
  }
  if (a === 'spotlight') {
   await board.toggleSpotlight?.();
   close();
  }
  if (a === 'wm-apply') {
   const preset = drawer.querySelector('[name=wmPreset]').value;
   const text = drawer.querySelector('[name=wmText]').value.trim();
   const imageUrl = drawer.querySelector('[name=wmImageUrl]').value.trim();
   const style = drawer.querySelector('[name=wmStyle]').value;
   const opacity = Number(drawer.querySelector('[name=wmOpacity]').value);
   const hasAny = preset === 'consid' || Boolean(text) || (preset === 'image' && Boolean(imageUrl));
   const r = await board.op({
    type: 'board.settings',
    patch: {watermark: hasAny ? {preset, text, imageUrl, style, opacity} : null}
   });
   if (r.ok) toast(board.boardEl, hasAny ? 'Vattenmärke uppdaterat.' : 'Vattenmärke borttaget.');
  }
  if (a === 'wm-clear') {
   drawer.querySelector('[name=wmPreset]').value = 'none';
   drawer.querySelector('[name=wmText]').value = '';
   drawer.querySelector('[name=wmImageUrl]').value = '';
   const r = await board.op({type: 'board.settings', patch: {watermark: null}});
   if (r.ok) toast(board.boardEl, 'Vattenmärke borttaget.');
  }
  if (a === 'ghost') {
   await board.op({type: 'round.ghost', seconds: Number(drawer.querySelector('[name=ghostSeconds]').value)});
   close();
  }
  if (a === 'reveal') {
   await board.op({type: 'round.reveal'});
   close();
  }
  if (a === 'magnet') {
   const r = await board.op({type: 'magnet.run'});
   if (r.ok) {
    close();
    const groups = (board.doc?.clusters ?? []).filter(c => c.label !== 'Övrigt');
    toast(
     board.boardEl,
     groups.length ? `Grupperade lapparna i ${groups.length} teman efter innehåll.` : 'Hittade inga tydliga teman – lägg till fler lappar med text.'
    );
    setTimeout(() => board.fit(), 400);
   }
  }
  if (a === 'unmagnet') board.op({type: 'clusters.clear'});
  if (a === 'summon') board.summonAll?.();
  if (a === 'celebrate') board.celebrateAll?.();
  if (a === 'fit') board.fit();
  if (a === 'section') {
   close();
   await board.createSection();
  }
  if (a === 'pinned') {
   close();
   await board.createNote({text: 'Instruktion: ', color: '#ffffff', pinned: true});
  }
  if (a === 'tpl-add' || a === 'tpl-replace') {
   if (a === 'tpl-replace') {
    const ok = globalThis.confirm ? globalThis.confirm('Ersätta allt med mallen? Alla nuvarande sektioner och lappar på boardet tas bort.') : true;
    if (!ok) return;
   }
   const custom = loadCustomTemplates();
   let tpl = TEMPLATES[tplId] || custom[tplId];
   if (!tpl) {
    try {
     const res = await fetch(`${board.server}/api/templates/${encodeURIComponent(tplId)}`);
     if (res.ok) tpl = await res.json();
    } catch {
     // ignore
    }
   }
   if (!tpl) {
    toast(board.boardEl, 'Kunde inte hitta mallen.', {tone: 'warn'});
    return;
   }
   const boxes = [...Object.values(board.doc.sections), ...Object.values(board.doc.notes)];
   const offsetX = a === 'tpl-add' && boxes.length ? Math.max(...boxes.map(b => b.x + b.w)) + 200 : 0;
   const r = await board.op({type: 'board.load', template: prefix(tpl, a === 'tpl-add'), replace: a === 'tpl-replace', offsetX});
   if (r.ok) {
    close();
    setTimeout(() => board.fit(), 200);
    toast(board.boardEl, a === 'tpl-replace' ? `Laddade mallen ”${tpl.name}”.` : `La till mallen ”${tpl.name}”.`);
   }
  }
  if (a === 'tpl-save') {
   const form = drawer.querySelector('#tpl-save-form');
   form.hidden = false;
   const inp = form.querySelector('input');
   inp.focus();
   inp.select();
  }
  if (a === 'tpl-save-cancel') {
   drawer.querySelector('#tpl-save-form').hidden = true;
  }
  if (a === 'export') openExport(board);
  if (a === 'replay') openReplay(board);
  if (a === 'checkin-scale') {
   close();
   const spot = findOpenSpot(board.doc, board.activeTabId || 'tab_main', 480, 170, center);
   await board.op({
    type: 'checkin.create',
    id: newId('chk'),
    kind: 'scale',
    tabId: board.activeTabId || 'tab_main',
    title: 'Var landar du just nu?',
    leftLabel: 'Tveksam',
    rightLabel: 'Trygg',
    x: spot.x,
    y: spot.y,
    w: 480,
    h: 170
   });
  }
  if (a === 'checkin-matrix') {
   close();
   const spot = findOpenSpot(board.doc, board.activeTabId || 'tab_main', 400, 320, center);
   await board.op({
    type: 'checkin.create',
    id: newId('chk'),
    kind: 'matrix',
    tabId: board.activeTabId || 'tab_main',
    title: 'Energi vs Tydlighet',
    leftLabel: 'Oklar',
    rightLabel: 'Tydlig',
    topLabel: 'Hög energi',
    bottomLabel: 'Låg energi',
    x: spot.x,
    y: spot.y,
    w: 400,
    h: 320
   });
  }
  if (a === 'teams-merge') {
   if (await board.mergeTabsToMain?.()) close();
  }
  if (a === 'teams-shuffle' || a === 'teams-tabs' || a === 'teams-sections') {
   const count = Math.max(2, Math.min(6, Number(drawer.querySelector('[name=teamCount]')?.value) || 2));
   const teamsHidden = Boolean(drawer.querySelector('[name=teamsHidden]')?.checked);
   if (a === 'teams-shuffle') {
    const teams = board.shuffleTeams?.(count) ?? [];
    drawer._teams = teams;
    const prev = drawer.querySelector('#teams-preview');
    if (prev) {
     prev.innerHTML = teams.map(t => `<div><strong>${esc(t.title)}:</strong> ${esc(t.members.join(', ') || 'Öppet lag')}</div>`).join('');
    }
   } else {
    const mode = a === 'teams-tabs' ? 'tabs' : 'sections';
    await board.createTeamGroups?.({count, mode, hidden: teamsHidden, teams: drawer._teams});
    close();
   }
  }
  if (a === 'capsule-create') {
   const topNotes = Object.values(board.doc.notes)
    .filter(n => n.kind === 'note' || n.kind === 'ticket')
    .sort((x, y) => (y.picks?.length ?? 0) - (x.picks?.length ?? 0))
    .slice(0, 5)
    .map(n => ({text: n.title || n.text || 'Åtagande', ownerName: n.claimedBy?.name ?? ''}));
   const items = topNotes.length ? topNotes : [{text: 'Följ upp beslutet i nästa möte', ownerName: ''}];
   const r = await board.op({type: 'capsule.create', sourceTitle: board.doc.title, items});
   if (r.ok) {
    close();
    toast(board.boardEl, 'Tidskapsel förseglad för nästa möte.');
   }
  }
  if (a === 'close') {
   const ok = await confirmDialog(board, {
    title: 'Avsluta sessionen?',
    body: 'Boardet låses för deltagare och automatisk export körs.',
    confirmLabel: 'Avsluta sessionen',
    danger: true
   });
   if (ok) {
    await board.op({type: 'board.close'});
    board.celebrateAll?.();
   }
  }
  if (a === 'reopen') board.op({type: 'board.close', reopen: true});
 });
}

/** Ge mallens id:n ett unikt prefix när den läggs bredvid befintligt innehåll. */
function prefix(tpl, unique) {
 if (!unique) return tpl;
 const p = Date.now().toString(36);
 return {
  ...tpl,
  sections: tpl.sections.map(s => ({...s, id: `${s.id}_${p}`})),
  notes: tpl.notes.map(n => ({...n, id: `${n.id}_${p}`}))
 };
}

/** 15-sekunders animerad uppspelning av mötets tidslinje (history). */
export function openReplay(board) {
 const history = board.doc?.history ?? [];
 const total = Math.max(1, history.length);
 const {el, close, onClose} = modal(
  board,
  `<h2>${icon('history', 18)} Mötesuppspelning</h2>
  <p class="muted small">Spelar upp ${history.length} händelser över 15 sekunder. Dra reglaget för att hoppa i tiden.</p>
  <div class="replay-stage" aria-label="Tidslinjevisualisering"></div>
  <div class="row" style="align-items:center;margin-bottom:8px">
   <button type="button" class="btn primary sm" data-r="play">Spela</button>
   <input type="range" min="0" max="${total}" value="${total}" data-r="scrub" aria-label="Position i mötestidslinjen" style="flex:1">
   <span class="muted small" data-r="pos">${history.length}/${history.length}</span>
  </div>
  <div class="comment-list" data-r="log" style="max-height:130px"></div>
  <div class="row end"><button class="btn" data-r="done">Stäng</button></div>`,
  {size: 'wide', label: 'Mötesuppspelning'}
 );
 const stage = el.querySelector('.replay-stage');
 const scrub = el.querySelector('[data-r=scrub]');
 const pos = el.querySelector('[data-r=pos]');
 const log = el.querySelector('[data-r=log]');
 const playBtn = el.querySelector('[data-r=play]');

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
  stage.innerHTML = notesList
   .map(c => {
    const px = Math.round(((c.x - minX) / spanX) * 82 + 4);
    const py = Math.round(((c.y - minY) / spanY) * 76 + 6);
    const bg = c.color ?? '#fef08a';
    return `<div class="replay-dot" style="left:${px}%;top:${py}%;background:${esc(bg)}">${esc(c.text || c.title || 'Lapp')}</div>`;
   })
   .join('');
  const t0 = history[0]?.at ?? 0;
  log.innerHTML =
   visible
    .slice(-5)
    .reverse()
    .map(
     ev =>
      `<div class="comment-item"><div class="comment-meta"><b>${esc(labelFor(ev))}</b><span>+${Math.max(0, Math.round(((ev.at ?? t0) - t0) / 1000))}s</span></div></div>`
    )
    .join('') || '<p class="muted small">Inga registrerade händelser ännu.</p>';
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
 el.querySelector('[data-r=done]').addEventListener('click', close);
}

/** Dialog för att slå ihop två tvillinglappar och behålla röster + båda författarna. */
export function openTwinMerge(board, aId, bId) {
 const a = board.doc?.notes[aId];
 const b = board.doc?.notes[bId];
 if (!a || !b) return;
 const combined = a.text.trim() === b.text.trim() ? a.text : `${a.text.trim()}\n+ ${b.text.trim()}`;
 const {el, close} = modal(
  board,
  `<h2>${icon('gitMerge', 18)} Slå ihop tvillinglappar</h2>
  <p class="muted small">Röster, reaktioner, poäng och författare slås samman utan att något går förlorat.</p>
  <form>
   <label class="field"><span>Sammanslagen text</span><textarea name="merged" rows="3" maxlength="2000">${esc(combined)}</textarea></label>
   <div class="row end"><button type="button" class="btn" data-m="cancel">Avbryt</button><button type="submit" class="btn primary">Slå ihop</button></div>
  </form>`,
  {label: 'Slå ihop tvillinglappar'}
 );
 el.querySelector('[data-m=cancel]').addEventListener('click', close);
 el.querySelector('form').addEventListener('submit', async e => {
  e.preventDefault();
  const text = e.currentTarget.merged.value.trim();
  const r = await board.op({type: 'note.merge', keepId: aId, dropId: bId, text});
  if (r.ok) {
   close();
   toast(board.boardEl, 'Tvillinglapparna slogs ihop.');
  }
 });
}

/** + Infoga-palett (/, Ctrl+K): öppnar Studio Magic Finder med verktyg, andra rum, filer, bilder och datakällor. */
export function openInserter(board) {
 const tabId = board.activeTabId || 'tab_main';
 const unlocked = board.unlockedToolsSet?.() ?? null;
 return openMagicFinder({
  mountEl: board.boardEl,
  targetTool: 'whiteboard',
  apiBase: resolveToolApiBase(board.server, board.getAttribute?.('api-base')),
  unlockedTools: unlocked,
  getSourceDocs: () => {
   const docs = [];
   if (board.doc) docs.push({tool: 'whiteboard', roomId: board.boardId, title: board.doc.title, doc: board.doc});
   const ev = new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}});
   board.dispatchEvent(ev);
   return docs;
  },
  onCreateTool: async item => {
   const center = board.viewCenter();
   if (item.kind === 'create-card') {
    await board.createNote({x: center.x, y: center.y, kind: item.cardKind, edit: false});
    return;
   }
   if (item.kind === 'create-tool' && item.tool === 'mindmap') {
    const created = board.createSubRoom
     ? await board.createSubRoom('mindmap', {title: 'Concept | Mind'})
     : await fetch(`${board.server}/api/mindmaps`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({title: 'Concept | Mind'})
       })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null);
    if (created?.id) {
     const spot = findOpenSpot(board.doc, tabId, 760, 520, center);
     await board.op({
      type: 'embed.create',
      id: newId('emb'),
      kind: 'tool',
      tool: 'mindmap',
      roomId: created.id,
      title: 'Concept | Mind',
      tabId,
      x: spot.x,
      y: spot.y,
      w: 760,
      h: 520
     });
    }
   } else if (item.kind === 'create-tool' && item.tool === 'pulse') {
    const payload = {
     title: item.pulseKind === 'choice' ? 'Concept | Pulse · Omröstning' : 'Concept | Pulse · Ordmoln',
     prompt: item.pulseKind === 'choice' ? 'Vilket spår prioriterar vi?' : 'Vad är viktigast just nu?',
     kind: item.pulseKind || 'wordcloud',
     options: item.pulseKind === 'choice' ? ['Snabb vinst', 'Långsiktig arkitektur', 'Mer analys'] : []
    };
    const created = board.createSubRoom
     ? await board.createSubRoom('pulse', payload)
     : await fetch(`${board.server}/api/pulses`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify(payload)
       })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null);
    if (created?.id) {
     const spot = findOpenSpot(board.doc, tabId, 760, 520, center);
     await board.op({
      type: 'embed.create',
      id: newId('emb'),
      kind: 'tool',
      tool: 'pulse',
      roomId: created.id,
      title: item.title,
      tabId,
      x: spot.x,
      y: spot.y,
      w: 760,
      h: 520
     });
    }
   } else if (item.kind === 'entity-provider') {
    await board.op({
     type: 'embed.create',
     id: newId('emb'),
     kind: 'entity',
     entityType: item.entityType,
     tabId,
     visibility: item.visibility || 'org',
     title: item.title,
     snapshot: {summary: `${item.title} (${item.entityType})`, itemCount: 1},
     x: Math.round(center.x - 200),
     y: Math.round(center.y - 120),
     w: 400,
     h: 240
    });
   }
  },
  onInsert: async (prepared, mode) => {
   const ops = transferItemsToTargetOps('whiteboard', prepared, {
    targetDoc: board.doc,
    tabId,
    liveLink: mode === 'live'
   });
   for (const op of ops) {
    await board.op(op);
   }
   if (ops.length) toast(board.boardEl, `Infogade ${ops.length} objekt.`);
  }
 });
}

/** Fokusläge (full storlek i modal) för en inbäddad Tankekarta, Live-puls eller Entitet. */
export function openEmbedFocus(board, embedId) {
 const emb = board.doc?.embeds?.[embedId];
 if (!emb) return;
 const {el, close} = modal(
  board,
  `<div class="row" style="align-items:center;justify-content:space-between;margin-bottom:8px">
   <h2 style="margin:0">${esc(emb.title)}</h2>
   <div class="row" style="gap:6px">
    ${board.isAdmin ? `<button type="button" class="btn sm" data-ef="freeze">Frys snapshot</button>` : ''}
    ${board.isAdmin || emb.authorId === board.me?.id ? `<button type="button" class="btn danger sm" data-ef="delete">Ta bort</button>` : ''}
   </div>
  </div>
  <div data-ef-host style="height:64vh;min-height:360px;border:1px solid var(--border);border-radius:var(--r-md);overflow:hidden"></div>`,
  {size: 'wide', label: emb.title}
 );
 const host = el.querySelector('[data-ef-host]');
 if (emb.masked) {
  host.innerHTML = `<div class="embed-locked"><b>${esc(emb.title)}</b><span>Endast inloggade organisationsmedlemmar kan se detta innehåll.</span></div>`;
 } else if (emb.tool === 'mindmap' && emb.roomId) {
  const child = document.createElement('emergens-mindmap');
  child.setAttribute('mode', 'focus');
  child.setAttribute('room', emb.roomId);
  child.setAttribute('server', board.server);
  child.setAttribute('name', board.me?.name || 'Deltagare');
  child.addEventListener('tool-export-items', ev => board.importToolItems?.(ev.detail?.items));
  host.append(child);
 } else if (emb.tool === 'pulse' && emb.roomId) {
  const child = document.createElement('emergens-pulse');
  child.setAttribute('mode', 'focus');
  child.setAttribute('room', emb.roomId);
  child.setAttribute('server', board.server);
  child.setAttribute('name', board.me?.name || 'Deltagare');
  child.addEventListener('tool-export-items', ev => board.importToolItems?.(ev.detail?.items));
  host.append(child);
 } else {
  host.innerHTML = `<div style="padding:18px"><p>${esc(emb.snapshot?.summary ?? 'Live-entitet')}</p><pre class="muted small">${esc(JSON.stringify(emb.snapshot ?? {}, null, 2))}</pre></div>`;
 }
 el.querySelector('[data-ef=freeze]')?.addEventListener('click', async () => {
  const r = await board.op({
   type: 'embed.freeze',
   id: embedId,
   snapshot: emb.snapshot ?? {summary: `${emb.title} · fryst ${new Date().toLocaleTimeString('sv-SE')}`, itemCount: 1}
  });
  if (r.ok) toast(board.boardEl, 'Inbäddning fryst som snapshot.');
 });
 el.querySelector('[data-ef=delete]')?.addEventListener('click', async () => {
  const r = await board.op({type: 'embed.delete', id: embedId});
  if (r.ok) close();
 });
}
