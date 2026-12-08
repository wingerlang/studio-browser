// Modaler (skicka, namngivet område, anonymisering, cellhistorik, exportrapport) och modalhändelser för Concept | Ark.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml} from '../../suite/tokens.mjs';
import {anonymizeSheet, previewSheetAnonymization} from '../anonymize.mjs';
import {cellKey} from '../formula.mjs';
import {extractArkKpis} from '../model.mjs';
import {arkToCsv, arkToHtml, arkToJson, arkToMarkdown, arkToTsv} from '../report.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function renderModalHtml(host) {
 if (!host.modalKind) return '';
 if (host.modalKind === 'send-target') {
  const rangeRef = host.selectionRangeRef();
  return `<div class="a-modal-backdrop" data-close-modal>
   <div class="a-modal" data-stop-modal>
    <div style="display:flex;justify-content:space-between;align-items:center">
     <h3 style="margin:0">Skicka ${escHtml(rangeRef)} till Concept-verktyg</h3>
     <button type="button" class="a-btn" data-close-modal>Stäng</button>
    </div>
    <p style="margin:0;color:var(--muted);font-size:13px">Välj mottagare i arbetsytan. En enskild cell skickas som värde/KPI, ett område som tabell — med stöd för live-synk.</p>
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px">
     <button type="button" class="a-btn primary" style="justify-content:center;height:40px" data-send-to="notes" data-send-mode="live">${iconSvg('bolt', {size: 14})}<span>Live-länk till Notes</span></button>
     <button type="button" class="a-btn" style="justify-content:center;height:40px" data-send-to="notes">Concept | Notes…</button>
     <button type="button" class="a-btn" style="justify-content:center;height:40px" data-send-to="deck">Concept | Deck</button>
     <button type="button" class="a-btn" style="justify-content:center;height:40px" data-send-to="whiteboard">Concept | Board</button>
    </div>
   </div>
  </div>`;
 }
 if (host.modalKind === 'named-range') {
  const rng = host._pendingNamedRange || host.selectionRangeRef();
  return `<div class="a-modal-backdrop" data-close-modal>
   <div class="a-modal" data-stop-modal>
    <div style="display:flex;justify-content:space-between;align-items:center">
     <h3 style="margin:0">Namnge område (${escHtml(rng)})</h3>
     <button type="button" class="a-btn" data-close-modal>Stäng</button>
    </div>
    <div style="display:grid;gap:8px">
     <input id="a-nr-name" type="text" class="a-fx-input" placeholder="T.ex. Q4_Intakter eller KPI_Marginal" style="width:100%">
     <select id="a-nr-kind" class="a-select" style="width:100%">
      <option value="range">Tabellområde (visas i Magic Finder &amp; @-väljare)</option>
      <option value="kpi">KPI-nyckeltal</option>
     </select>
     <select id="a-nr-vis" class="a-select" style="width:100%">
      <option value="org">Intern (Org — blockeras alltid för QR-gäster)</option>
      <option value="public-approved">Publikt godkänd</option>
     </select>
     <button type="button" class="a-btn primary" data-save-nr style="justify-content:center">Spara område</button>
    </div>
   </div>
  </div>`;
 }
 if (host.modalKind === 'anonymize') {
  const sh = host.activeSheet();
  const prev = previewSheetAnonymization(host.doc, sh?.id);
  const rowsHtml = prev.sampleChanges
   .map(
    ch =>
     `<tr><td><strong>${escHtml(ch.key)}</strong> · ${escHtml(ch.colTitle)}</td><td>${escHtml(ch.before)}</td><td>→</td><td><strong>${escHtml(ch.after)}</strong></td></tr>`
   )
   .join('');
  return `<div class="a-modal-backdrop" data-close-modal>
   <div class="a-modal" data-stop-modal>
    <div style="display:flex;justify-content:space-between;align-items:center">
     <h3 style="margin:0">${iconSvg('mask', {size: 15})} Anonymisera blad · ${escHtml(sh?.name || 'Blad')}</h3>
     <button type="button" class="a-btn" data-close-modal>Stäng</button>
    </div>
    <div style="font-size:12px;color:var(--muted)">${prev.totalChanges} celler pseudonymiseras konsekvent · ${prev.formulaCount} formler bevaras och räknas om automatiskt.</div>
    <div style="max-height:220px;overflow:auto;border:1px solid var(--border);border-radius:6px;padding:6px">
     <table style="width:100%;font-size:12px;border-collapse:collapse">${rowsHtml || '<tr><td>Inga känsliga celler hittades i detta blad.</td></tr>'}</table>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">
     <button type="button" class="a-btn" data-anon-run="copy">${iconSvg('fileText', {size: 13})}<span>Spara anonym kopia (nytt blad)</span></button>
     <button type="button" class="a-btn primary" data-anon-run="in-place" ${prev.totalChanges ? '' : 'disabled'}>${iconSvg('mask', {size: 13})}<span>Anonymisera blad (Ctrl+Z)</span></button>
    </div>
   </div>
  </div>`;
 }
 if (host.modalKind === 'timeline-restore') {
  const draft = host._timelineRestoreDraft;
  if (!draft) return '';
  const timeStr = draft.at
   ? new Date(draft.at).toLocaleString('sv-SE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
     })
   : '';
  return `<div class="a-modal-backdrop" data-close-modal>
   <div class="a-modal" data-stop-modal>
    <div style="display:flex;justify-content:space-between;align-items:center">
     <h3 style="margin:0">${iconSvg('history', {size: 15})} Återgå till steg ${escHtml(String(draft.stepIndex))} av ${escHtml(String(draft.totalSteps))}?</h3>
     <button type="button" class="a-btn" data-close-modal>Avbryt</button>
    </div>
    <p style="margin:0;color:var(--muted);font-size:13px">Arbetsboken återställs till det här läget. Nuvarande version sparas som en ny punkt i tidslinjen och kan ångras med Ctrl+Z.</p>
    <div class="a-hist-item">
     <div class="a-hist-meta"><strong>${escHtml(safeStr(draft.by || 'Deltagare'))}</strong><span style="font-family:ui-monospace,monospace">${escHtml(timeStr)}</span></div>
     <div style="font-size:12.5px;color:var(--text)">${escHtml(safeStr(draft.summary || ''))}</div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">
     <button type="button" class="a-btn" data-close-modal>Avbryt</button>
     <button type="button" class="a-btn primary" data-confirm-timeline-restore>Återgå hit</button>
    </div>
   </div>
  </div>`;
 }
 if (host.modalKind === 'cell-history') {
  const sh = host.activeSheet();
  const key = host.cellHistoryKey || cellKey(host.activeCell.col, host.activeCell.row);
  const rawHist = sh && Array.isArray(sh.cellHistory?.[key]) ? sh.cellHistory[key] : [];
  const curRaw = safeStr(sh?.cells?.[key]?.raw);
  const itemsHtml = rawHist
   .map((entry, idx) => ({entry, idx}))
   .reverse()
   .map(({entry, idx}) => {
    const timeStr = entry?.at
     ? new Date(entry.at).toLocaleString('sv-SE', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
       })
     : '';
    const byStr = safeStr(entry?.by).trim() || 'Användare';
    const fromStr = safeStr(entry?.from);
    const toStr = safeStr(entry?.to);
    return `<div class="a-hist-item">
     <div class="a-hist-meta"><strong>${escHtml(byStr)}</strong><span class="a-hist-ts">${escHtml(timeStr)}</span></div>
     <div class="a-hist-gitdiff">
      <div class="a-hist-diff-line a-hist-diff-del"><span class="a-hist-gutter" aria-hidden="true">-</span><span class="a-hist-code">${fromStr !== '' ? escHtml(fromStr) : '<em class="a-hist-empty-val">(tom)</em>'}</span></div>
      <div class="a-hist-diff-line a-hist-diff-add"><span class="a-hist-gutter" aria-hidden="true">+</span><span class="a-hist-code">${toStr !== '' ? escHtml(toStr) : '<em class="a-hist-empty-val">(tom)</em>'}</span></div>
     </div>
     <div class="a-hist-actions">
      <button type="button" class="a-btn" data-restore-cell-hist="${idx}" data-restore-side="from">Återställ till före</button>
      <button type="button" class="a-btn" data-restore-cell-hist="${idx}" data-restore-side="to">Använd detta värde</button>
     </div>
    </div>`;
   })
   .join('');
  return `<div class="a-modal-backdrop" data-close-modal>
   <div class="a-modal a-cell-hist-modal" data-stop-modal>
    <div style="display:flex;justify-content:space-between;align-items:center">
     <h3 style="margin:0">${iconSvg('history', {size: 15})} Cellhistorik · ${escHtml(sh?.name || 'Blad')}!${escHtml(key)}</h3>
     <button type="button" class="a-btn" data-close-modal>Stäng</button>
    </div>
    <div style="font-size:12px;color:var(--muted)">Nuvarande värde: <strong>${curRaw !== '' ? escHtml(curRaw) : '(tom)'}</strong> · ${rawHist.length} ändringar loggade</div>
    <div class="a-hist-list">${itemsHtml || '<div class="a-hist-empty">Inga tidigare ändringar har registrerats för den här cellen ännu.</div>'}</div>
   </div>
  </div>`;
 }
 if (host.modalKind === 'report') {
  const kpis = extractArkKpis(host.doc);
  const content =
   host.reportTab === 'csv'
    ? arkToCsv(host.doc)
    : host.reportTab === 'tsv'
      ? arkToTsv(host.doc)
      : host.reportTab === 'json'
        ? arkToJson(host.doc, host.activeSheet()?.id)
        : host.reportTab === 'md'
          ? arkToMarkdown(host.doc)
          : arkToHtml(host.doc);
  return `<div class="a-modal-backdrop" data-close-modal>
   <div class="a-modal" data-stop-modal>
    <div style="display:flex;justify-content:space-between;align-items:center">
     <h3 style="margin:0">Rapport & Export · ${escHtml(host.doc.title)}</h3>
     <button type="button" class="a-btn" data-close-modal>Stäng</button>
    </div>
    <div style="font-size:12px;color:var(--muted)">${host.doc.sheetOrder.length} blad · ${kpis.length} KPI-mått · CSV skyddas automatiskt mot Excel-formelinjektion.</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
     <button type="button" class="a-btn${host.reportTab === 'html' ? ' on' : ''}" data-rep-tab="html">HTML</button>
     <button type="button" class="a-btn${host.reportTab === 'md' ? ' on' : ''}" data-rep-tab="md">Markdown</button>
     <button type="button" class="a-btn${host.reportTab === 'csv' ? ' on' : ''}" data-rep-tab="csv">CSV</button>
     <button type="button" class="a-btn${host.reportTab === 'tsv' ? ' on' : ''}" data-rep-tab="tsv">TSV</button>
     <button type="button" class="a-btn${host.reportTab === 'json' ? ' on' : ''}" data-rep-tab="json">JSON</button>
    </div>
    <textarea readonly style="width:100%;height:220px;font-family:monospace;font-size:12px;padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text)">${escHtml(content)}</textarea>
    <div style="display:flex;justify-content:flex-end;gap:8px">
     <button type="button" class="a-btn" data-copy-export>Kopiera</button>
     <button type="button" class="a-btn primary" data-download-export>Ladda ner fil</button>
    </div>
   </div>
  </div>`;
 }
 return '';
}

export function wireModalEvents(host, s, sheet) {
 s.querySelectorAll('[data-close-modal]').forEach(el => {
  el.addEventListener('pointerdown', e => {
   if (el.classList.contains('a-modal-backdrop') && e.target === el) {
    e.preventDefault();
    host.modalKind = null;
    host.render();
   }
  });
  el.addEventListener('click', e => {
   if (el.classList.contains('a-modal-backdrop') && e.target !== el) return;
   host.modalKind = null;
   host.render();
  });
 });
 s.querySelector('[data-stop-modal]')?.addEventListener('click', e => e.stopPropagation());
 s.querySelector('[data-confirm-timeline-restore]')?.addEventListener('click', () => {
  const draft = host._timelineRestoreDraft;
  host.modalKind = null;
  host._timelineRestoreDraft = null;
  if (!draft?.snapshot) {
   host.render();
   return;
  }
  host.exitTimeTravel?.();
  const ok = host.sendOp({
   type: 'ark:restoreSnapshot',
   snapshot: draft.snapshot,
   targetStep: draft.stepIndex,
   summary: draft.summary
  });
  if (ok) {
   host.showToast(`Återställde till steg ${draft.stepIndex} (Ctrl+Z ångrar)`);
  }
 });
 s.querySelectorAll('[data-restore-cell-hist]').forEach(btn => {
  btn.addEventListener('click', () => {
   const idx = Number(btn.dataset.restoreCellHist);
   const side = btn.dataset.restoreSide === 'to' ? 'to' : 'from';
   const key = host.cellHistoryKey || cellKey(host.activeCell.col, host.activeCell.row);
   const entry = sheet?.cellHistory?.[key]?.[idx];
   if (!sheet || !entry) return;
   const rawVal = safeStr(entry[side]);
   host.modalKind = null;
   host.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: rawVal});
   host.showToast(`Återställde ${key} (Ctrl+Z ångrar)`);
  });
 });
 s.querySelectorAll('[data-send-to]').forEach(btn => {
  btn.addEventListener('click', () => host.sendSelectionTo(btn.dataset.sendTo, btn.dataset.sendMode || null));
 });
 s.querySelector('[data-save-nr]')?.addEventListener('click', () => {
  const name = s.querySelector('#a-nr-name')?.value?.trim();
  const kind = s.querySelector('#a-nr-kind')?.value || 'range';
  const visibility = s.querySelector('#a-nr-vis')?.value || 'org';
  if (sheet && name) {
   host.sendOp(
    {
     type: 'range:upsert',
     sheetId: sheet.id,
     name,
     range: host._pendingNamedRange || host.selectionRangeRef(),
     kind,
     visibility
    },
    {recordUndo: false}
   );
   host.modalKind = null;
   host.showToast(`Sparade området "${name}"`);
  }
 });
 s.querySelectorAll('[data-anon-run]').forEach(btn => {
  btn.addEventListener('click', () => {
   const mode = btn.dataset.anonRun === 'copy' ? 'copy' : 'in-place';
   const sh = host.activeSheet();
   const res = anonymizeSheet(host.doc, sh?.id, {mode});
   host.modalKind = null;
   if (res?.ok && res.ops?.length) {
    for (const op of res.ops) host.sendOp(op);
    host.showToast(mode === 'copy' ? 'Skapade anonym kopia som nytt blad' : `Anonymiserade ${res.preview.totalChanges} celler (Ctrl+Z ångrar)`);
   } else {
    host.render();
   }
  });
 });
 s.querySelectorAll('[data-rep-tab]').forEach(btn => {
  btn.addEventListener('click', () => {
   host.reportTab = btn.dataset.repTab;
   host.render();
  });
 });
 s.querySelector('[data-copy-export]')?.addEventListener('click', () => {
  const txt = s.querySelector('.a-modal textarea')?.value || '';
  navigator.clipboard?.writeText?.(txt);
  host.showToast('Exporterad data kopierad!');
 });
 s.querySelector('[data-download-export]')?.addEventListener('click', () => {
  const txt = s.querySelector('.a-modal textarea')?.value || '';
  const ext = host.reportTab === 'md' ? 'md' : host.reportTab;
  const blob = new Blob([txt], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(host.doc.title || 'concept-ark').replace(/[^\p{L}\p{N}_-]+/gu, '-')}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
 });
}
