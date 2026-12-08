// Rapport-, förhandsgransknings- och exportdialog för Concept | Board.

import {sanitizeUrl} from '../../core/sanitize.mjs';
import {buildReport, reportToCsv, reportToHtml, reportToMarkdown} from '../report.mjs';
import {toast} from './fx.mjs';
import {boardApi, copyBoardText, dom, iconNode, openModal} from './panelDom.mjs';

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

function buildCsvPreviewNode(text) {
 const rows = parseCsvRows(text);
 const [head, ...body] = rows;
 if (!head) return dom('p', {className: 'muted', style: 'padding:18px'}, 'Tom CSV-rapport.');
 return dom(
  'div',
  {className: 'preview-table-wrap'},
  dom(
   'table',
   {className: 'preview-table'},
   dom(
    'thead',
    null,
    dom(
     'tr',
     null,
     head.map(c => dom('th', c))
    )
   ),
   dom(
    'tbody',
    null,
    body.map(r =>
     dom(
      'tr',
      null,
      r.map(c => dom('td', c))
     )
    )
   )
  )
 );
}

export async function openExport(board) {
 let info = {sinks: [], autoExport: null};
 try {
  info = await (await boardApi(board, '/settings')).json();
 } catch {
  // Host may not expose /settings; local report preview still works cleanly.
 }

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

 const fmtTabs = [
  ['html', 'eye', 'HTML'],
  ['md', 'fileText', 'Markdown'],
  ['csv', 'table', 'Excel / CSV'],
  ['json', 'code', 'JSON']
 ];

 const stage = dom(
  'div',
  {className: 'preview-stage', id: 'preview-stage'},
  dom('p', {className: 'muted', style: 'padding:18px'}, 'Laddar förhandsgranskning…')
 );
 const reportOpts = dom(
  'details',
  {className: 'report-opts', open: true},
  dom('summary', {style: 'cursor:pointer;font-size:12px;font-weight:700'}, 'Anpassa vad som tas med'),
  dom(
   'div',
   {className: 'report-opts-row', style: 'margin-top:6px'},
   partDefs.map(([k, lbl]) => dom('label', {className: 'check'}, dom('input', {type: 'checkbox', 'data-rep-inc': k, checked: true}), ` ${lbl}`)),
   dom('label', {className: 'check'}, dom('input', {type: 'checkbox', 'data-rep-anon': true, checked: anonymize}), ' Anonymisera namn')
  ),
  boardSections.length || hasLooseNotes
   ? dom(
      'div',
      {className: 'report-opts-row', style: 'margin-top:4px;padding-top:6px;border-top:1px solid var(--line)'},
      dom('span', {className: 'muted small', style: 'font-weight:700'}, 'Sektioner:'),
      boardSections.map(s => dom('label', {className: 'check'}, dom('input', {type: 'checkbox', 'data-rep-sec': s.id, checked: true}), ` ${s.title}`)),
      hasLooseNotes
       ? dom('label', {className: 'check'}, dom('input', {type: 'checkbox', 'data-rep-sec': '__loose__', checked: true}), ' Utanför sektioner')
       : null
     )
   : null
 );

 const sinksSection = info.sinks.length
  ? dom(
     'form',
     {className: 'sinks'},
     dom('h3', 'Skicka automatiskt'),
     info.sinks.map(s =>
      dom(
       'label',
       {className: 'check'},
       dom('input', {type: 'checkbox', name: 'sink', value: s.id, checked: Boolean(info.autoExport?.sinks?.includes(s.id))}),
       ` ${s.label}`
      )
     ),
     dom(
      'label',
      {className: 'field'},
      dom('span', 'Mottagare (för mejl, kommaseparerat)'),
      dom('input', {name: 'recipients', placeholder: 'namn@foretag.se', value: info.autoExport?.recipients?.join(', ') ?? ''})
     ),
     dom(
      'div',
      {className: 'row wrap'},
      dom('button', {className: 'btn primary', type: 'submit', 'data-mode': 'now'}, 'Skicka nu'),
      dom('button', {className: 'btn', type: 'submit', 'data-mode': 'auto'}, 'Skicka när sessionen avslutas')
     ),
     dom('div', {className: 'results', 'aria-live': 'polite'})
    )
  : dom('p', {className: 'muted small'}, 'Tips: konfigurera Teams-kanal, OneDrive eller mejl på servern så kan rapporten skickas automatiskt.');

 const previewBar = dom(
  'div',
  {className: 'preview-bar'},
  dom(
   'div',
   {className: 'preview-tabs', role: 'tablist', 'aria-label': 'Rapportformat'},
   fmtTabs.map(([fmt, ico, label]) =>
    dom(
     'button',
     {
      type: 'button',
      role: 'tab',
      'data-fmt': fmt,
      className: fmt === 'html' ? 'on' : '',
      'aria-selected': fmt === 'html' ? 'true' : 'false'
     },
     iconNode(ico, 14),
     ` ${label}`
    )
   )
  ),
  dom(
   'div',
   {className: 'row wrap'},
   dom('button', {type: 'button', className: 'btn primary sm', 'data-dl-active': true}, iconNode('download', 14), ' Ladda ner'),
   dom('button', {type: 'button', className: 'btn sm', 'data-copy-active': true}, iconNode('copy', 14), ' Kopiera'),
   dom('button', {type: 'button', className: 'btn sm', 'data-share': 'print'}, iconNode('printer', 14), ' Skriv ut / PDF'),
   dom('button', {type: 'button', className: 'btn sm', 'data-share': 'gmail'}, iconNode('mail', 14), ' Gmail'),
   dom('button', {type: 'button', className: 'btn sm', 'data-share': 'mailto'}, iconNode('mail', 14), ' E-post')
  )
 );

 const {el} = openModal(board, [dom('h2', 'Rapport och förhandsgranskning'), previewBar, reportOpts, stage, sinksSection], {
  size: 'xl',
  label: 'Rapport och förhandsgranskning'
 });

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
  const res = await boardApi(board, `/report.${fmt}`);
  const text = await res.text();
  const disp = res.headers.get('content-disposition') ?? '';
  const filename = decodeURIComponent(disp.split("''")[1] ?? `board.${fmt}`);
  const entry = {text, filename};
  cache.set(fmt, entry);
  return entry;
 }

 reportOpts.addEventListener('change', e => {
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
  stage.replaceChildren(dom('p', {className: 'muted', style: 'padding:18px'}, 'Laddar förhandsgranskning…'));
  try {
   const {text} = await fetchFormat(fmt);
   if (activeFmt !== fmt) return;
   if (fmt === 'html') {
    const frame = dom('iframe', {className: 'report-frame', sandbox: '', title: 'HTML-rapport'});
    frame.srcdoc = text;
    stage.replaceChildren(frame);
   } else if (fmt === 'csv') {
    stage.replaceChildren(buildCsvPreviewNode(text));
   } else {
    stage.replaceChildren(dom('pre', {className: 'preview-code', text}));
   }
  } catch (error) {
   stage.replaceChildren(dom('p', {className: 'muted', style: 'padding:18px'}, error.message));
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
    const a = dom('a', {href: URL.createObjectURL(blob), download: filename});
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
   }
   if (e.target.closest('[data-copy-active]')) {
    const content = activeFmt === 'html' ? await summaryText() : (await fetchFormat(activeFmt)).text;
    copyBoardText(board, content, activeFmt === 'html' ? 'Sammanfattningen' : `${activeFmt.toUpperCase()}-rapporten`);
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

 if (info.sinks.length) {
  sinksSection.addEventListener('submit', async e => {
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
    const body = await (await boardApi(board, '/export', {method: 'POST', body: JSON.stringify({sinks: ids, recipients, auto: mode === 'auto'})})).json();
    if (mode === 'auto') out.textContent = ids.length ? 'Skickas automatiskt när du avslutar sessionen.' : 'Automatisk export avstängd.';
    else
     out.replaceChildren(
      ...body.results.map(r => {
       const safeUrl = sanitizeUrl(r.url);
       return dom(
        'div',
        null,
        String(r.message ?? r.error ?? ''),
        safeUrl ? [' – ', dom('a', {href: safeUrl, target: '_blank', rel: 'noopener'}, 'öppna')] : null
       );
      })
     );
   } catch (error) {
    out.textContent = error.message;
   }
  });
 }
}
