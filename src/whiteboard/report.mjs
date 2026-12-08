// Rapport och sammanfattning av ett board. Ren funktion: state in, rapport ut.
// Formaten (Markdown, HTML, CSV, JSON, Teams-kort) bygger alla på samma rapportobjekt.
// En värd kan koppla in en AI-sammanfattning via summarize-kroken i servern.

import {escHtml} from '../core/sanitize.mjs';
import {buildCompositeReport, compositeToMarkdown} from '../protocol/contract.mjs';
import {renderLiveWidgetsToPlainText} from '../suite/liveWidgets.mjs';
import {clusterNotes, tokenize} from './cluster.mjs';
import {notePoints} from './model.mjs';

const ACTION_WORDS = /action|åtgärd|todo|att göra|klart|nästa steg/i;

export const DEFAULT_REPORT_INCLUDE = Object.freeze({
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
});

/** @param {import('./model.mjs').BoardState} state */
export function buildReport(
 state,
 {now = Date.now(), activity = [], childReports = [], include = {}, sectionIds = null, anonymize = Boolean(state.settings?.anonymous)} = {}
) {
 const inc = {...DEFAULT_REPORT_INCLUDE, ...include};
 const stateRecord = /** @type {{ timer?: { durationMs?: number, duration?: number } | null }} */ (/** @type {unknown} */ (state));
 const roomTimer = stateRecord?.timer || state?.settings?.timer || null;
 const widgetCtx = {
  doc: state,
  now,
  widgets: state?.liveWidgets && typeof state.liveWidgets === 'object' ? state.liveWidgets : {},
  ...(roomTimer
   ? {
      getRoomTimer: id =>
       id === 'room'
        ? {running: true, durationMs: ('durationMs' in roomTimer ? roomTimer.durationMs : undefined) ?? roomTimer.duration ?? 0, ...roomTimer}
        : null
     }
   : {})
 };
 const plain = val => renderLiveWidgetsToPlainText(val, widgetCtx);
 const secFilter = sectionIds ? new Set(sectionIds) : null;
 const notes = Object.values(state.notes).filter(n => !n.pinned || n.text);
 const userNotes = notes.filter(n => !n.pinned && n.kind !== 'heading');
 const visibleNotes = secFilter ? userNotes.filter(n => secFilter.has(n.sectionId || '__loose__')) : userNotes;
 const sections = Object.values(state.sections)
  .filter(s => !secFilter || secFilter.has(s.id))
  .sort((a, b) => a.y - b.y || a.x - b.x);
 const pickCount = n => n.picks.length;
 const scoreOf = n => pickCount(n) + notePoints(n);
 const reactionCount = n => Object.values(n.reactions).reduce((sum, list) => sum + list.length, 0);
 const maskName = (name, force = false) => (anonymize || force ? 'Anonym' : name);
 const view = n => {
  const hideAuthor = anonymize || Boolean(n.anonymous);
  return {
   id: n.id,
   title: plain(n.title || ''),
   text: plain(n.text),
   kind: n.kind,
   ...(n.kind === 'table'
    ? {
       headers: (n.headers ?? []).map(plain),
       rows: (n.rows ?? []).map(r => (Array.isArray(r) ? r.map(plain) : []))
      }
    : {}),
   ...(n.kind === 'checklist' ? {items: (n.items ?? []).map(it => ({...it, text: plain(it.text)}))} : {}),
   section: n.sectionId ? plain(state.sections[n.sectionId]?.title ?? '') : '',
   author: hideAuthor ? 'Anonym' : n.coAuthors?.length ? n.coAuthors.join(' & ') : n.authorName,
   picks: pickCount(n),
   points: notePoints(n),
   reactions: Object.fromEntries(Object.entries(n.reactions).map(([e, list]) => [e, list.length])),
   comments: inc.comments ? (n.comments ?? []).filter(c => c.visibility === 'all').map(c => ({author: maskName(c.authorName), text: plain(c.text)})) : [],
   claimedBy: n.claimedBy ? maskName(n.claimedBy.name, n.anonymous) : null,
   cluster: n.cluster ? (state.clusters.find(c => c.id === n.cluster)?.label ?? null) : null
  };
 };

 const bySection = sections.map(s => ({
  id: s.id,
  title: plain(s.title),
  notes: visibleNotes
   .filter(n => n.sectionId === s.id)
   .sort((a, b) => scoreOf(b) - scoreOf(a) || a.y - b.y)
   .map(view)
 }));
 const loose = !secFilter || secFilter.has('__loose__') ? visibleNotes.filter(n => !n.sectionId).map(view) : [];
 if (loose.length) bySection.push({id: null, title: 'Utanför sektioner', notes: loose});

 const ranked = visibleNotes.filter(n => scoreOf(n) > 0).sort((a, b) => scoreOf(b) - scoreOf(a) || reactionCount(b) - reactionCount(a));
 const topPicks = ranked.slice(0, 5).map(view);
 const actions = visibleNotes
  .filter(n => n.claimedBy)
  .sort((a, b) => (a.claimedBy.name < b.claimedBy.name ? -1 : 1))
  .map(view);
 const openActions = visibleNotes.filter(n => !n.claimedBy && n.sectionId && ACTION_WORDS.test(state.sections[n.sectionId]?.title ?? '')).map(view);

 const people = new Map();
 const person = (id, name) => {
  if (!people.has(id)) people.set(id, {id, name: state.people[id]?.name ?? name ?? 'Okänd', notes: 0, picks: 0, claims: 0, reactions: 0});
  return people.get(id);
 };
 for (const p of Object.values(state.people)) person(p.id, p.name);
 for (const n of visibleNotes) {
  // Mallens exempellappar skrivs av "system" och räknas inte som en deltagare.
  if (n.authorId !== 'system') person(n.authorId, n.authorName).notes++;
  for (const id of n.picks) person(id).picks++;
  if (n.claimedBy) person(n.claimedBy.id, n.claimedBy.name).claims++;
  for (const list of Object.values(n.reactions)) for (const id of list) person(id).reactions++;
 }
 const participantsRaw = [...people.values()].sort((a, b) => b.notes - a.notes || (a.name < b.name ? -1 : 1));
 const participants = anonymize ? participantsRaw.map((p, idx) => ({...p, name: `Deltagare ${idx + 1}`})) : participantsRaw;

 const clusters = state.clusters.length
  ? state.clusters.map(c => ({label: c.label, count: c.noteIds.length, keywords: c.keywords}))
  : clusterNotes(visibleNotes.filter(n => String(n.text ?? '').trim()))
     .filter(c => c.label !== 'Övrigt')
     .slice(0, 6)
     .map(c => ({label: c.label, count: c.noteIds.length, keywords: c.keywords}));

 const freq = new Map();
 for (const n of visibleNotes) for (const w of tokenize(n.text)) freq.set(w, (freq.get(w) ?? 0) + 1);
 const keywords = [...freq.entries()]
  .filter(([, c]) => c > 1)
  .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  .slice(0, 12)
  .map(([word, count]) => ({word, count}));

 const totals = {
  notes: visibleNotes.length,
  sections: sections.length,
  participants: participants.length,
  picks: visibleNotes.reduce((s, n) => s + pickCount(n), 0),
  points: visibleNotes.reduce((s, n) => s + notePoints(n), 0),
  claims: actions.length,
  reactions: visibleNotes.reduce((s, n) => s + reactionCount(n), 0)
 };
 const durationMin = Math.max(0, Math.round(((state.closedAt ?? now) - state.createdAt) / 60000));

 const highlights = [];
 if (totals.notes) highlights.push(`${totals.participants} deltagare skrev ${totals.notes} lappar${durationMin ? ` på ${formatDuration(durationMin)}` : ''}.`);
 if (topPicks[0]) {
  const metric = topPicks[0].picks > 0 ? `${topPicks[0].picks} ${topPicks[0].picks === 1 ? 'röst' : 'röster'}` : `${topPicks[0].points} poäng`;
  highlights.push(`Starkast stöd: ”${short(topPicks[0].text)}” med ${metric}.`);
 }
 if (clusters[0]) highlights.push(`Största tema: ${clusters[0].label} (${clusters[0].count} lappar).`);
 const busiest = bySection.filter(s => s.id).sort((a, b) => b.notes.length - a.notes.length)[0];
 if (busiest?.notes.length) highlights.push(`Mest aktivitet i ”${busiest.title}” (${busiest.notes.length} lappar).`);
 if (actions.length)
  highlights.push(`${actions.length} saker har en ansvarig: ${anonymize ? 'Anonymiserat' : [...new Set(actions.map(a => a.claimedBy))].join(', ')}.`);
 if (openActions.length) highlights.push(`${openActions.length} actions saknar fortfarande ansvarig.`);
 const allAgree = ranked.find(n => pickCount(n) >= Math.max(3, Math.ceil(participants.length * 0.6)));
 if (allAgree) highlights.push(`Nästan alla är överens om ”${short(plain(allAgree.text))}”.`);

 const fallbackChildren = Object.values(state.embeds ?? {}).map(raw => {
  const e = /** @type {Record<string, unknown> & { snapshot?: Record<string, unknown> }} */ (raw || {});
  return {
   kind: e.tool || e.entityType || e.kind,
   id: e.id,
   title: plain(e.title),
   summary: e.snapshot?.summary ?? (e.frozenAt ? 'Fryst ögonblicksbild' : 'Live-inbäddning'),
   markdown: e.snapshot?.markdown ?? '',
   itemCount: Number(e.snapshot?.itemCount) || 1
  };
 });
 const timeline = (state.history ?? []).map(ev => ({...ev, actorName: maskName(ev.actorName), summary: plain(ev.summary)}));
 return buildCompositeReport(
  {
   board: {id: state.id, title: plain(state.title), createdAt: state.createdAt, closedAt: state.closedAt},
   generatedAt: now,
   durationMin,
   totals,
   include: inc,
   highlights: inc.highlights ? highlights : [],
   topPicks: inc.topPicks ? topPicks : [],
   actions: inc.actions ? actions : [],
   openActions: inc.openActions ? openActions : [],
   clusters: inc.clusters ? clusters : [],
   keywords,
   sections: inc.sections ? bySection : [],
   participants: inc.participants ? participants : [],
   timeline: inc.timeline ? timeline : [],
   activity,
   aiSummary: null
  },
  inc.embeds ? (childReports.length ? childReports : fallbackChildren) : []
 );
}

function short(text, max = 80) {
 const t = String(text).replace(/\s+/g, ' ').trim();
 return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function formatDuration(min) {
 if (min < 60) return `${min} min`;
 return `${Math.floor(min / 60)} h ${min % 60} min`;
}

function date(ts) {
 return new Date(ts).toLocaleString('sv-SE', {timeZone: 'Europe/Stockholm', dateStyle: 'medium', timeStyle: 'short'});
}

const md = text =>
 String(text)
  .replace(/\s+/g, ' ')
  .replace(/([\\`*_[\]|<>])/g, '\\$1');

export function reportToMarkdown(report) {
 const lines = [
  `# ${md(report.board.title)}`,
  '',
  `*${date(report.generatedAt)} · ${report.totals.participants} deltagare · ${report.totals.notes} lappar*`,
  ''
 ];
 if (report.aiSummary) lines.push('## Sammanfattning', '', report.aiSummary, '');
 if (report.highlights.length) lines.push('## I korthet', '', ...report.highlights.map(h => `- ${md(h)}`), '');
 if (report.topPicks.length)
  lines.push(
   '## Topplistan',
   '',
   ...report.topPicks.map((n, i) => `${i + 1}. **${md(n.text)}** – ${n.picks} ${n.picks === 1 ? 'röst' : 'röster'}${n.section ? ` (${md(n.section)})` : ''}`),
   ''
  );
 if (report.actions.length) {
  lines.push('## Actions med ägare', '', '| Ansvarig | Action | Sektion |', '| --- | --- | --- |');
  for (const a of report.actions) lines.push(`| ${md(a.claimedBy)} | ${md(a.text)} | ${md(a.section)} |`);
  lines.push('');
 }
 if (report.openActions.length) lines.push('## Actions utan ägare', '', ...report.openActions.map(a => `- [ ] ${md(a.text)}`), '');
 if (report.clusters.length) lines.push('## Teman', '', ...report.clusters.map(c => `- **${md(c.label)}** · ${c.count} lappar`), '');
 for (const s of report.sections) {
  if (!s.notes.length) continue;
  lines.push(`## ${md(s.title)}`, '');
  for (const n of s.notes) {
   const meta = [
    n.picks ? `${n.picks} ${n.picks === 1 ? 'röst' : 'röster'}` : '',
    n.points ? `${n.points} p` : '',
    n.claimedBy ? `Ansvarig: ${md(n.claimedBy)}` : '',
    ...Object.entries(n.reactions).map(([e, c]) => `${e}${c}`)
   ]
    .filter(Boolean)
    .join(' · ');
   const body = n.title ? `**${md(n.title)}**${n.text ? `: ${md(n.text)}` : ''}` : md(n.text) || '*(tom)*';
   lines.push(`- ${body}${meta ? ` — ${meta}` : ''}`);
   if (n.kind === 'table' && n.headers?.length) {
    lines.push('', `  | ${n.headers.map(md).join(' | ')} |`, `  | ${n.headers.map(() => '---').join(' | ')} |`);
    for (const row of n.rows ?? []) lines.push(`  | ${n.headers.map((_, i) => md(row[i] ?? '')).join(' | ')} |`);
    lines.push('');
   } else if (n.kind === 'checklist' && n.items?.length) {
    for (const it of n.items) lines.push(`  - [${it.done ? 'x' : ' '}] ${md(it.text)}${it.owner ? ` _(${md(it.owner)})_` : ''}`);
   }
   for (const c of n.comments ?? []) lines.push(`  - *${md(c.author)}:* ${md(c.text)}`);
  }
  lines.push('');
 }
 if (report.participants.length) {
  lines.push('## Deltagare', '', '| Namn | Lappar | Röster | Ansvar |', '| --- | ---: | ---: | ---: |');
  for (const p of report.participants) lines.push(`| ${md(p.name)} | ${p.notes} | ${p.picks} | ${p.claims} |`);
 }
 if (report.embeds?.length) {
  lines.push('', '## Inbäddade verktyg', '', compositeToMarkdown(report));
 }
 return `${lines.join('\n')}\n`;
}

const esc = escHtml;

export function reportToHtml(report) {
 const card = (title, body) => (body ? `<section><h2>${esc(title)}</h2>${body}</section>` : '');
 const list = items => (items.length ? `<ul>${items.join('')}</ul>` : '');
 const noteBodyHtml = n => {
  if (n.kind === 'table' && n.headers?.length) {
   return `<table><tr>${n.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${(n.rows ?? []).map(r => `<tr>${n.headers.map((_, i) => `<td>${esc(r[i] ?? '')}</td>`).join('')}</tr>`).join('')}</table>`;
  }
  if (n.kind === 'checklist' && n.items?.length) {
   return `<ul>${n.items.map(it => `<li>${it.done ? '✅' : '⬜'} ${esc(it.text)}${it.owner ? ` <small>(${esc(it.owner)})</small>` : ''}</li>`).join('')}</ul>`;
  }
  return '';
 };
 const noteRow = n =>
  `<li><div class="row"><span class="t">${n.title ? `<b>${esc(n.title)}</b>${n.text ? `: ${esc(n.text)}` : ''}` : esc(n.text) || '<em>(tom)</em>'}</span>${n.picks ? `<b class="pill vote">${n.picks} ${n.picks === 1 ? 'röst' : 'röster'}</b>` : ''}${n.points ? `<b class="pill vote">${n.points} p</b>` : ''}${n.claimedBy ? `<b class="pill own">${esc(n.claimedBy)}</b>` : ''}${Object.entries(
   n.reactions
  )
   .map(([e, c]) => `<b class="pill">${e} ${c}</b>`)
   .join('')}</div>${noteBodyHtml(n)}${
   n.comments?.length ? `<ul class="cmts">${n.comments.map(c => `<li><b>${esc(c.author)}:</b> ${esc(c.text)}</li>`).join('')}</ul>` : ''
  }</li>`;
 const t = report.totals;
 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(report.board.title)} – rapport</title>
<style>
:root{--ink:#18181b;--muted:#57534e;--line:#e4e1d9;--accent:#1d4ed8;--vote-bg:#fef3c7;--vote-ink:#92400e}
*{box-sizing:border-box}body{font:14.5px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--ink);margin:0;background:#f5f4f0;font-variant-numeric:tabular-nums}
main{max-width:860px;margin:0 auto;padding:32px 20px}
header h1{font-size:26px;margin:0 0 4px;letter-spacing:-0.02em}header p{color:var(--muted);margin:0 0 20px;font-size:13.5px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-bottom:18px}
.stat{background:#fff;border:1px solid var(--line);border-radius:6px;padding:12px 14px}.stat b{display:block;font-size:24px;line-height:1.15}.stat span{color:var(--muted);font-size:12.5px}
section{background:#fff;border:1px solid var(--line);border-radius:6px;padding:16px 20px;margin-bottom:12px;break-inside:avoid}
h2{font-size:15.5px;margin:0 0 10px;letter-spacing:-0.01em}ul,ol{margin:0;padding-left:18px}li{margin:6px 0}
.row{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px}
.pill{display:inline-block;font-weight:600;font-size:11.5px;background:#f4f4f5;border:1px solid var(--line);border-radius:4px;padding:1px 7px}.own{background:#eff6ff;color:var(--accent);border-color:#bfdbfe}.vote{background:var(--vote-bg);color:var(--vote-ink);border-color:#fde68a}
.cmts{margin-top:4px;padding-left:14px;border-left:2px solid var(--line);list-style:none;color:var(--muted);font-size:13px}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:7px 6px;border-bottom:1px solid var(--line)}th{color:var(--muted);font-weight:600;font-size:12.5px}
.hl li{list-style:'–  '}
@media print{body{background:#fff}section,.stat{border-color:#ccc}}
</style></head><body><main>
<header><h1>${esc(report.board.title)}</h1><p>${esc(date(report.generatedAt))} · ${report.durationMin ? `${esc(formatDuration(report.durationMin))} · ` : ''}rapport från Concept | Board</p></header>
<div class="stats">${[
  ['Deltagare', t.participants],
  ['Lappar', t.notes],
  ['Röster', t.picks],
  ['Ägda actions', t.claims],
  ['Reaktioner', t.reactions]
 ]
  .map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`)
  .join('')}</div>
${report.aiSummary ? card('Sammanfattning', `<p>${esc(report.aiSummary).replace(/\n/g, '<br>')}</p>`) : ''}
${card('I korthet', report.highlights.length ? `<ul class="hl">${report.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : '')}
${card('Topplistan', report.topPicks.length ? `<ol>${report.topPicks.map(noteRow).join('')}</ol>` : '')}
${card('Actions med ägare', report.actions.length ? `<table><tr><th>Ansvarig</th><th>Action</th><th>Sektion</th></tr>${report.actions.map(a => `<tr><td><b>${esc(a.claimedBy)}</b></td><td>${esc(a.text)}</td><td>${esc(a.section)}</td></tr>`).join('')}</table>` : '')}
${card('Actions utan ägare', list(report.openActions.map(a => `<li>${esc(a.text)}</li>`)))}
${card('Teman', list(report.clusters.map(c => `<li><b>${esc(c.label)}</b> <span class="pill">${c.count} lappar</span></li>`)))}
${report.sections
 .filter(s => s.notes.length)
 .map(s => card(s.title, list(s.notes.map(noteRow))))
 .join('\n')}
${
 report.participants.length
  ? card(
     'Deltagare',
     `<table><tr><th>Namn</th><th>Lappar</th><th>Röster</th><th>Ansvar</th></tr>${report.participants.map(p => `<tr><td>${esc(p.name)}</td><td>${p.notes}</td><td>${p.picks}</td><td>${p.claims}</td></tr>`).join('')}</table>`
    )
  : ''
}
${
 report.embeds?.length
  ? card('Inbäddade verktyg', `<ul>${report.embeds.map(e => `<li><b>${esc(e.title)}</b>${e.summary ? ` – ${esc(e.summary)}` : ''}</li>`).join('')}</ul>`)
  : ''
}
${
 report.timeline?.length
  ? card(
     'Mötestidslinje',
     `<ul>${report.timeline
      .slice(-25)
      .map(e => `<li><b>${esc(e.actorName)}:</b> ${esc(e.summary)}</li>`)
      .join('')}</ul>`
    )
  : ''
}
</main></body></html>`;
}

const csvCell = value => {
 const s = String(value ?? '');
 // Skydda mot formelinjektion när filen öppnas i Excel.
 const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
 return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function reportToCsv(report) {
 const rows = [['Sektion', 'Text', 'Typ', 'Författare', 'Röster', 'Ansvarig', 'Tema', 'Reaktioner']];
 for (const s of report.sections) {
  for (const n of s.notes) {
   rows.push([
    s.title,
    n.title ? `${n.title}: ${n.text}` : n.text,
    n.kind,
    n.author,
    n.picks,
    n.claimedBy ?? '',
    n.cluster ?? '',
    Object.entries(n.reactions)
     .map(([e, c]) => `${e}${c}`)
     .join(' ')
   ]);
  }
 }
 return `﻿${rows.map(r => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

/** Adaptive Card för Teams (inkommande webhook / Workflows). */
export function reportToAdaptiveCard(report, {boardUrl = ''} = {}) {
 const facts = [
  {title: 'Deltagare', value: String(report.totals.participants)},
  {title: 'Lappar', value: String(report.totals.notes)},
  {title: 'Röster', value: String(report.totals.picks)},
  {title: 'Actions med ägare', value: String(report.totals.claims)}
 ];
 /** @type {Array<Record<string, unknown>>} */
 const body = [
  {type: 'TextBlock', size: 'Large', weight: 'Bolder', text: report.board.title, wrap: true},
  {type: 'TextBlock', isSubtle: true, spacing: 'None', text: `Rapport ${date(report.generatedAt)}`, wrap: true},
  {type: 'FactSet', facts}
 ];
 if (report.highlights.length) body.push({type: 'TextBlock', text: report.highlights.map(h => `- ${h}`).join('\n'), wrap: true});
 if (report.topPicks.length) {
  body.push({type: 'TextBlock', weight: 'Bolder', text: 'Topplistan', spacing: 'Medium'});
  body.push({type: 'TextBlock', text: report.topPicks.map((n, i) => `${i + 1}. ${short(n.text)} (${n.picks} röster)`).join('\n'), wrap: true});
 }
 if (report.actions.length) {
  body.push({type: 'TextBlock', weight: 'Bolder', text: 'Actions', spacing: 'Medium'});
  body.push({type: 'FactSet', facts: report.actions.slice(0, 15).map(a => ({title: a.claimedBy, value: short(a.text, 120)}))});
 }
 /** @type {Record<string, unknown>} */
 const card = {$schema: 'http://adaptivecards.io/schemas/adaptive-card.json', type: 'AdaptiveCard', version: '1.4', body};
 if (boardUrl) card.actions = [{type: 'Action.OpenUrl', title: 'Öppna boardet', url: boardUrl}];
 return {type: 'message', attachments: [{contentType: 'application/vnd.microsoft.card.adaptive', content: card}]};
}

export const REPORT_FORMATS = {
 md: {type: 'text/markdown; charset=utf-8', ext: 'md', render: reportToMarkdown},
 html: {type: 'text/html; charset=utf-8', ext: 'html', render: reportToHtml},
 csv: {type: 'text/csv; charset=utf-8', ext: 'csv', render: reportToCsv},
 json: {type: 'application/json; charset=utf-8', ext: 'json', render: r => `${JSON.stringify(r, null, 2)}\n`}
};
