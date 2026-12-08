// Gemensam dokumentstatistik, sparningsspårning, idle-footer-text och universella modaler
// för /about ("Om nuvarande dokument") och /revisions ("Revisioner & historik") i hela Concept-sviten.

import {escHtml} from '../core/sanitize.mjs';
import {normalizeBrandToolKey, toolFullName} from './brand.mjs';
import {syncOverlayThemeMode} from './themes.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay, trackOpenSuiteModal} from './toolElementBase.mjs';

const esc = escHtml;

function formatRelSv(ts, now = Date.now()) {
 const num = typeof ts === 'number' ? ts : ts ? Date.parse(String(ts)) : NaN;
 if (!Number.isFinite(num) || num <= 0) return '';
 const diffSec = Math.max(0, Math.round((now - num) / 1000));
 if (diffSec < 12) return 'just nu';
 if (diffSec < 60) return `${diffSec} s sedan`;
 const diffMin = Math.round(diffSec / 60);
 if (diffMin < 60) return `${diffMin} min sedan`;
 const d = new Date(num);
 const cur = new Date(now);
 const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
 if (d.toDateString() === cur.toDateString()) return hhmm;
 const yest = new Date(cur);
 yest.setDate(yest.getDate() - 1);
 if (d.toDateString() === yest.toDateString()) return `igår ${hhmm}`;
 return `${d.getDate()}/${d.getMonth() + 1} ${hhmm}`;
}

function registerModalOpen(el, open) {
 trackOpenSuiteModal(el, open);
}

/** Räknar läsbara ord i en råtextsträng efter att ha rensat Concept-tokens och markdown-markeringar. */
export function countWords(str) {
 const cleaned = String(str ?? '')
  .replace(/\[\[(?:ref|link|img):[^\]]+\]\]/gi, ' ')
  .replace(/\{\{[\s\S]*?\}\}/g, ' ')
  .replace(/[*_~`#>]+/g, ' ')
  .trim();
 if (!cleaned) return 0;
 return cleaned.split(/\s+/).filter(Boolean).length;
}

function addTextMetrics(acc, text) {
 const s = String(text ?? '');
 if (!s.trim()) return;
 acc.words += countWords(s);
 acc.chars += s.length;
}

/**
 * Beräknar levande dokumentstatistik och sammanfattning för valfritt Concept-verktyg.
 */
export function computeDocumentStats(rawTool, doc) {
 const tool = normalizeBrandToolKey(rawTool || 'whiteboard') || 'whiteboard';
 const toolLabel = toolFullName(tool);
 const title = String(doc?.title || doc?.nodes?.[doc?.rootId]?.text || toolLabel).trim() || toolLabel;
 const acc = {words: 0, chars: 0};
 const metrics = [];
 let primaryLabel = '0 ord';

 if (!doc || typeof doc !== 'object') {
  return {title, tool, toolLabel, words: 0, chars: 0, primaryLabel, metrics, updatedAt: null, version: null};
 }

 if (tool === 'ark') {
  const sheets = Object.values(doc.sheets || {});
  let cellCount = 0;
  let formulaCount = 0;
  let tableCount = 0;
  let chartCount = 0;
  for (const sh of sheets) {
   tableCount += Object.keys(sh?.tables || {}).length;
   chartCount += Object.keys(sh?.charts || {}).length;
   for (const cell of Object.values(sh?.cells || {})) {
    const raw = String(cell?.raw ?? '');
    if (!raw.trim()) continue;
    cellCount++;
    if (raw.startsWith('=')) formulaCount++;
    else addTextMetrics(acc, raw);
   }
  }
  primaryLabel = `${cellCount} celler · ${formulaCount} formler · ${acc.words} ord`;
  metrics.push(
   {label: 'Blad', value: String(sheets.length)},
   {label: 'Fyllda celler', value: String(cellCount)},
   {label: 'Formler', value: String(formulaCount)},
   {label: 'Ord i text', value: String(acc.words)}
  );
  if (tableCount || chartCount) {
   metrics.push({label: 'Tabeller / Diagram', value: `${tableCount} / ${chartCount}`});
  }
 } else if (tool === 'notes') {
  const pages = Object.values(doc.pages || {});
  const cards = Object.values(doc.notes || {});
  let blockCount = 0;
  for (const p of pages) {
   addTextMetrics(acc, p?.title);
   for (const blk of p?.blocks || []) {
    blockCount++;
    addTextMetrics(acc, blk?.text || blk?.code || '');
    for (const it of blk?.items || []) addTextMetrics(acc, it?.text);
   }
  }
  for (const n of cards) {
   addTextMetrics(acc, n?.title);
   addTextMetrics(acc, n?.text || n?.body || '');
   for (const it of n?.items || []) addTextMetrics(acc, it?.text);
  }
  const readMin = Math.max(1, Math.ceil(acc.words / 200));
  primaryLabel = `${acc.words} ord · ${pages.length || cards.length} ${pages.length ? 'sidor' : 'kort'}`;
  metrics.push(
   {label: 'Ord', value: String(acc.words)},
   {label: 'Tecken', value: String(acc.chars)},
   {label: 'Sidor / Kort', value: `${pages.length} / ${cards.length}`},
   {label: 'Block', value: String(blockCount)},
   {label: 'Lästid', value: acc.words ? `~${readMin} min` : '0 min'}
  );
 } else if (tool === 'deck') {
  const slides = Array.isArray(doc.slides) ? doc.slides : Object.values(doc.slides || {});
  let freeBlocks = 0;
  for (const sl of slides) {
   addTextMetrics(acc, sl?.title);
   addTextMetrics(acc, sl?.subtitle);
   addTextMetrics(acc, sl?.body);
   addTextMetrics(acc, sl?.notes);
   for (const b of sl?.bullets || []) addTextMetrics(acc, typeof b === 'string' ? b : b?.text);
   for (const fb of sl?.freeBlocks || []) {
    freeBlocks++;
    addTextMetrics(acc, fb?.text || fb?.caption);
   }
  }
  primaryLabel = `${slides.length} slides · ${acc.words} ord`;
  metrics.push(
   {label: 'Slides', value: String(slides.length)},
   {label: 'Ord', value: String(acc.words)},
   {label: 'Fria block', value: String(freeBlocks)},
   {label: 'Tecken', value: String(acc.chars)}
  );
 } else if (tool === 'whiteboard') {
  const notes = Object.values(doc.notes || {});
  const groups = Object.keys(doc.groups || doc.frames || {}).length;
  const edges = Object.keys(doc.edges || {}).length;
  for (const n of notes) {
   addTextMetrics(acc, n?.title);
   addTextMetrics(acc, n?.text);
   for (const it of n?.items || []) addTextMetrics(acc, it?.text);
  }
  primaryLabel = `${notes.length} objekt · ${acc.words} ord`;
  metrics.push(
   {label: 'Lappar / Objekt', value: String(notes.length)},
   {label: 'Ord', value: String(acc.words)},
   {label: 'Grupper', value: String(groups)},
   {label: 'Kopplingar', value: String(edges)}
  );
 } else if (tool === 'mindmap') {
  const nodes = Object.values(doc.nodes || {});
  for (const n of nodes) {
   addTextMetrics(acc, n?.text);
   addTextMetrics(acc, n?.note);
  }
  primaryLabel = `${nodes.length} noder · ${acc.words} ord`;
  metrics.push({label: 'Noder', value: String(nodes.length)}, {label: 'Ord', value: String(acc.words)}, {label: 'Tecken', value: String(acc.chars)});
 } else if (tool === 'pulse') {
  const questions = Array.isArray(doc.questions) ? doc.questions : Object.values(doc.questions || {});
  const words = Object.values(doc.words || doc.responses || {});
  for (const q of questions) addTextMetrics(acc, q?.title || q?.prompt);
  for (const w of words) addTextMetrics(acc, w?.text || w?.word);
  primaryLabel = `${words.length} svar · ${questions.length} frågor`;
  metrics.push(
   {label: 'Frågor', value: String(questions.length)},
   {label: 'Svar / Bidrag', value: String(words.length)},
   {label: 'Ord', value: String(acc.words)}
  );
 } else if (tool === 'source') {
  const items = Object.values(doc.items || doc.sources || {});
  for (const it of items) {
   addTextMetrics(acc, it?.title || it?.name);
   addTextMetrics(acc, it?.body || it?.description || it?.url);
  }
  primaryLabel = `${items.length} källor · ${acc.words} ord`;
  metrics.push({label: 'Källobjekt', value: String(items.length)}, {label: 'Ord', value: String(acc.words)}, {label: 'Tecken', value: String(acc.chars)});
 } else if (tool === 'studio') {
  const tabs = Array.isArray(doc.tabs) ? doc.tabs : Object.values(doc.tabs || {});
  for (const t of tabs) addTextMetrics(acc, t?.title);
  primaryLabel = `${tabs.length} flikar · ${acc.words} ord`;
  metrics.push({label: 'Flikar', value: String(tabs.length)}, {label: 'Ord', value: String(acc.words)});
 }

 const updatedAt = doc.updatedAt || doc.savedAt || doc.modifiedAt || null;
 const version = doc.rev ?? doc.version ?? null;
 return {
  title,
  tool,
  toolLabel,
  words: acc.words,
  chars: acc.chars,
  primaryLabel,
  metrics,
  updatedAt,
  version
 };
}

/** Sparar en lokal revisionspunkt i localStorage vid sparning/checkpoint (max 25 per rum). */
export function recordLocalRevision(roomId, {tool = 'whiteboard', title = '', label = 'Sparad version', summary = '', snapshot = null} = {}) {
 const rid = String(roomId || '').trim();
 if (!rid || typeof globalThis.localStorage === 'undefined') return null;
 const key = `emergens.revisions.${rid}`;
 const now = Date.now();
 let list = [];
 try {
  const raw = globalThis.localStorage.getItem(key);
  if (raw) list = JSON.parse(raw);
  if (!Array.isArray(list)) list = [];
 } catch {
  list = [];
 }
 const latest = list[0];
 if (latest && now - (latest.at || 0) < 8000 && latest.summary === summary && latest.label === label) {
  return latest;
 }
 const entry = {
  id: `rev_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  at: now,
  tool,
  title: String(title || '').slice(0, 80),
  label: String(label || 'Sparad version').slice(0, 80),
  summary: String(summary || '').slice(0, 120),
  snapshot: snapshot ? JSON.parse(JSON.stringify(snapshot)) : null
 };
 const next = [entry, ...list].slice(0, 25);
 try {
  globalThis.localStorage.setItem(key, JSON.stringify(next));
 } catch {
  // Om snapshot är för stort för localStorage, spara åtminstone metadata-posten
  try {
   const slim = [{...entry, snapshot: null}, ...list.map((x, idx) => (idx > 4 ? {...x, snapshot: null} : x))].slice(0, 25);
   globalThis.localStorage.setItem(key, JSON.stringify(slim));
  } catch {
   // Ignorera lagringsfel
  }
 }
 return entry;
}

/** Hämtar sparade lokala revisionspunkter för ett rum (nyast först). */
export function listLocalRevisions(roomId) {
 const rid = String(roomId || '').trim();
 if (!rid || typeof globalThis.localStorage === 'undefined') return [];
 try {
  const raw = globalThis.localStorage.getItem(`emergens.revisions.${rid}`);
  const parsed = raw ? JSON.parse(raw) : [];
  return Array.isArray(parsed) ? parsed : [];
 } catch {
  return [];
 }
}

/** Formaterar sparningsstatus och tidpunkt för idle-footer. */
export function formatSaveStatusSummary(saveState, lastSavedAt) {
 const st = String(saveState || 'saved');
 if (st === 'saving') return 'Sparar…';
 const rel = lastSavedAt ? formatRelSv(lastSavedAt) : '';
 if (st === 'dirty') return rel ? `Osparad · ${rel}` : 'Osparade ändringar';
 if (st === 'local') return rel ? `Sparad lokalt · ${rel}` : 'Sparad lokalt';
 return rel ? `Sparad ${rel}` : 'Sparad ✓';
}

/** Formaterar kompakt målgrupps-/åtkomstetikett (Bara jag, Krets, Kontor, C3) för verktygets footer. */
export function describeDocumentAudienceScope({access = null, doc = null, officeFallback = ''} = {}) {
 const raw = String(doc?.accessScope || access?.scope || access?.visibilityPartition || access?.visibility || access?.mode || '')
  .trim()
  .toLowerCase();
 const officeName = String(doc?.context?.officeName || access?.officeName || officeFallback || '').trim();
 const circleName = String(access?.circleName || doc?.circleName || '').trim();
 const inviteCount = Number(access?.inviteCount ?? (Array.isArray(access?.invites) ? access.invites.length : 0));

 if (!raw || raw === 'private' || raw === 'personal' || raw === 'self') {
  return {scope: 'private', icon: '🔒', label: 'Bara jag', title: 'Endast du har tillgång till dokumentet'};
 }
 if (raw === 'circle' || raw === 'krets' || raw === 'invite') {
  const lbl = circleName ? `Krets · ${circleName}` : inviteCount > 0 ? `Krets / Inbjudna (${inviteCount})` : 'Krets';
  return {scope: 'circle', icon: '👥', label: lbl, title: 'Delad med vald krets eller inbjudna kollegor'};
 }
 if (raw === 'office' || raw === 'kontor') {
  return {
   scope: 'office',
   icon: '🏢',
   label: officeName ? `Kontor · ${officeName}` : 'Kontor',
   title: 'Tillgänglig för medarbetare på kontoret'
  };
 }
 if (raw === 'org' || raw === 'company' || raw === 'c3') {
  return {scope: 'org', icon: '🌐', label: 'C3 · Organisation', title: 'Tillgänglig i C3 / hela organisationen'};
 }
 if (raw === 'public' || raw === 'shared') {
  return {
   scope: 'public',
   icon: '🌍',
   label: access?.code ? `Publik · ${access.code}` : 'Publik · C3',
   title: 'Öppen för hela organisationen / publik länk'
  };
 }
 return {scope: 'private', icon: '🔒', label: 'Bara jag', title: 'Privat / lokal visning'};
}

function mountInfoModal(hostRoot, {title, subtitle, bodyHtml, onBind}) {
 const root = hostRoot || globalThis.document?.body;
 if (!root) return null;
 root.querySelectorAll?.('.suite-info-backdrop')?.forEach?.(el => {
  registerModalOpen(el, false);
  el.remove();
 });

 const backdrop = globalThis.document.createElement('div');
 backdrop.className = 'suite-info-backdrop';
 syncOverlayThemeMode(backdrop, hostRoot);
 backdrop.setAttribute('role', 'dialog');
 backdrop.setAttribute('aria-modal', 'true');
 backdrop.setAttribute('aria-label', title || 'Dokumentinformation');
 backdrop.innerHTML = `
  <div class="suite-info-dialog">
   <header class="suite-info-head">
    <div>
     <div class="suite-info-title">${esc(title)}</div>
     ${subtitle ? `<div class="suite-info-sub">${esc(subtitle)}</div>` : ''}
    </div>
    <button type="button" class="suite-mv-btn suite-mv-close" data-info-close aria-label="Stäng (Esc)">×</button>
   </header>
   <div class="suite-info-body">${bodyHtml}</div>
  </div>
 `;

 const close = () => {
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onEsc, true);
  backdrop.remove();
 };
 const onEsc = e => {
  if (backdrop.isConnected === false) return close();
  if (e.key === 'Escape') {
   handleTopSuiteOverlayEscape(e, backdrop, close);
  }
 };

 backdrop.addEventListener('click', e => {
  const target = e.target instanceof Element ? e.target : null;
  if (e.target === backdrop || target?.closest('[data-info-close]')) close();
 });
 globalThis.addEventListener?.('keydown', onEsc, true);
 pushSuiteOverlay({el: backdrop, kind: 'suite-info', close});
 root.append(backdrop);
 onBind?.({backdrop, close});
 return {close, backdrop};
}

/**
 * Öppnar den gemensamma `/about`-modalen som speglar live-info om nuvarande dokument.
 */
export function openDocAboutModal(
 hostRoot,
 {tool = 'whiteboard', doc = null, roomId = '', saveState = 'saved', lastSavedAt = null, shareUrl = '', metadata = null, onOpenRevisions = null} = {}
) {
 const stats = computeDocumentStats(tool, doc);
 const meta = metadata && typeof metadata === 'object' ? metadata : {};
 const savedLabel = formatSaveStatusSummary(saveState, lastSavedAt || stats.updatedAt);
 const effectiveRoomId = String(roomId || doc?.id || '—');
 const infoRows = [
  ['Verktyg', stats.toolLabel],
  ['Dokument-ID', effectiveRoomId],
  ['Sparstatus', savedLabel],
  ...(stats.version !== null && stats.version !== undefined ? [['Revision / v', `v${stats.version}`]] : []),
  ...(meta.creatorName ? [['Skapad av', String(meta.creatorName)]] : []),
  ...(meta.officeName ? [['Kontor', String(meta.officeName)]] : []),
  ...(meta.visibility ? [['Synlighet', String(meta.visibility)]] : []),
  ...(meta.section ? [['Sektion', String(meta.section)]] : []),
  ...(meta.updatedAt ? [['Uppdaterad (värd)', formatRelSv(meta.updatedAt) || String(meta.updatedAt)]] : [])
 ];
 const effectiveUrl = String(shareUrl || meta.shareUrl || globalThis.location?.href || '');

 const bodyHtml = `
  <div class="suite-info-grid">
   ${stats.metrics
    .map(
     m => `<div class="suite-info-card">
      <div class="suite-info-k">${esc(m.label)}</div>
      <div class="suite-info-v">${esc(m.value)}</div>
     </div>`
    )
    .join('')}
  </div>
  <div class="suite-info-section">
   <div class="suite-info-sec-title">Detaljer &amp; metadata</div>
   <div class="suite-info-kv">
    ${infoRows.map(([k, v]) => `<div class="suite-info-kv-row"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')}
   </div>
  </div>
  ${
   effectiveUrl
    ? `<div class="suite-info-section">
      <div class="suite-info-sec-title">Länk till dokument</div>
      <div class="suite-info-link-row">
       <input type="text" class="suite-info-url" readonly value="${esc(effectiveUrl)}" aria-label="Dokumentlänk">
       <button type="button" class="c-rev-btn" data-about-copy>Kopiera</button>
      </div>
     </div>`
    : ''
  }
  <div class="suite-info-foot">
   ${typeof onOpenRevisions === 'function' ? '<button type="button" class="c-rev-btn primary" data-about-revisions>🕒 Visa revisioner (/revisions)</button>' : ''}
   <button type="button" class="c-rev-btn" data-info-close>Stäng (Esc)</button>
  </div>
 `;

 return mountInfoModal(hostRoot, {
  title: stats.title,
  subtitle: `${stats.toolLabel} · ${stats.primaryLabel}`,
  bodyHtml,
  onBind: ({backdrop, close}) => {
   backdrop.querySelector('[data-about-copy]')?.addEventListener('click', btnEv => {
    globalThis.navigator?.clipboard?.writeText?.(effectiveUrl);
    const btn = btnEv.currentTarget;
    if (btn) btn.textContent = 'Kopierad ✓';
   });
   backdrop.querySelector('[data-about-revisions]')?.addEventListener('click', () => {
    close();
    onOpenRevisions?.();
   });
  }
 });
}

/**
 * Öppnar den gemensamma `/revisions`-modalen med alla revisioner (session, dokument-snapshots & lokala sparpunkter).
 */
export function openDocRevisionsModal(
 hostRoot,
 {tool = 'whiteboard', doc = null, roomId = '', history = null, lastSavedAt = null, onUndoSteps = null, onRedoSteps = null, onRestoreSnapshot = null} = {}
) {
 const stats = computeDocumentStats(tool, doc);
 const histList = typeof history?.list === 'function' ? history.list() : {past: [], future: []};
 const past = [...(histList.past || [])].reverse();
 const future = [...(histList.future || [])].reverse();
 const docSnaps = [];

 if (Array.isArray(doc?.history)) {
  doc.history.forEach((h, i) => {
   docSnaps.push({
    id: h.id || `dh_${i}`,
    label: h.label || h.title || `Historik #${i + 1}`,
    at: h.at || h.ts || h.createdAt || null,
    summary: h.authorName || h.by || '',
    snapshot: h.snapshot || h.doc || null
   });
  });
 }
 for (const key of ['snapshots', 'revisions', 'scenarios']) {
  const col = doc?.[key];
  const arr = Array.isArray(col) ? col : col && typeof col === 'object' ? Object.values(col) : [];
  arr.forEach((item, i) => {
   if (!item || typeof item !== 'object') return;
   docSnaps.push({
    id: item.id || `${key}_${i}`,
    label: item.name || item.title || item.label || `${key} #${i + 1}`,
    at: item.at || item.updatedAt || item.createdAt || null,
    summary: key === 'scenarios' ? 'Scenario' : 'Ögonblicksbild',
    snapshot: item.snapshot || null
   });
  });
 }

 const localRevs = listLocalRevisions(roomId || doc?.id || '');
 const hasAny = past.length > 0 || future.length > 0 || docSnaps.length > 0 || localRevs.length > 0;

 const renderLocalSection = localRevs.length
  ? `<div class="suite-info-section">
    <div class="suite-info-sec-title">Lokala spar-revisioner (${localRevs.length})</div>
    <div class="suite-rev-list">
     ${localRevs
      .map(
       (r, idx) => `<div class="suite-rev-item">
        <div>
         <div class="suite-rev-name">${esc(r.label || r.title || 'Sparad revision')}</div>
         <div class="suite-rev-meta">${esc(formatRelSv(r.at) || 'Tidigare')}${r.summary ? ` · ${esc(r.summary)}` : ''}</div>
        </div>
        ${
         r.snapshot && typeof onRestoreSnapshot === 'function'
          ? `<button type="button" class="c-rev-btn" data-rev-restore-local="${idx}">Återställ</button>`
          : '<span class="suite-rev-tag">Sparad</span>'
        }
       </div>`
      )
      .join('')}
    </div>
   </div>`
  : '';

 const renderDocSnapsSection = docSnaps.length
  ? `<div class="suite-info-section">
    <div class="suite-info-sec-title">Dokumentets snapshots &amp; scenarier (${docSnaps.length})</div>
    <div class="suite-rev-list">
     ${docSnaps
      .map(
       (s, idx) => `<div class="suite-rev-item">
        <div>
         <div class="suite-rev-name">${esc(s.label)}</div>
         <div class="suite-rev-meta">${esc([formatRelSv(s.at), s.summary].filter(Boolean).join(' · ') || 'Sparad i dokumentet')}</div>
        </div>
        ${
         s.snapshot && typeof onRestoreSnapshot === 'function'
          ? `<button type="button" class="c-rev-btn" data-rev-restore-doc="${idx}">Återställ</button>`
          : '<span class="suite-rev-tag">Dokument</span>'
        }
       </div>`
      )
      .join('')}
    </div>
   </div>`
  : '';

 const renderSessionSection =
  past.length || future.length
   ? `<div class="suite-info-section">
    <div class="suite-info-sec-title">Sessionens ändringslogg (${past.length} bakåt · ${future.length} framåt)</div>
    <div class="suite-rev-list">
     ${future
      .map(
       (f, i) => `<div class="suite-rev-item is-future">
        <div>
         <div class="suite-rev-name">↷ ${esc(f.label)}</div>
         <div class="suite-rev-meta">Ångrad · ${esc(formatRelSv(f.at) || 'Nyss')}</div>
        </div>
        ${typeof onRedoSteps === 'function' ? `<button type="button" class="c-rev-btn" data-rev-redo="${future.length - i}">Gör om</button>` : ''}
       </div>`
      )
      .join('')}
     ${past
      .map(
       (p, i) => `<div class="suite-rev-item">
        <div>
         <div class="suite-rev-name">${i === 0 ? '● ' : ''}${esc(p.label)}</div>
         <div class="suite-rev-meta">${esc(formatRelSv(p.at) || 'Nyss')}</div>
        </div>
        ${typeof onUndoSteps === 'function' ? `<button type="button" class="c-rev-btn" data-rev-undo="${i + 1}">Ångra hit</button>` : ''}
       </div>`
      )
      .join('')}
    </div>
   </div>`
   : '';

 const bodyHtml = hasAny
  ? `${renderSessionSection}${renderDocSnapsSection}${renderLocalSection}`
  : `<div class="suite-info-empty">Inga revisioner registrerade ännu i denna session. Gör en ändring eller spara (<kbd>Ctrl+S</kbd>) för att skapa den första revisionspunkten.</div>`;

 return mountInfoModal(hostRoot, {
  title: `Revisioner · ${stats.title}`,
  subtitle: `${stats.toolLabel} · ${lastSavedAt ? `Senast sparad ${formatRelSv(lastSavedAt)}` : stats.primaryLabel}`,
  bodyHtml: `${bodyHtml}<div class="suite-info-foot"><button type="button" class="c-rev-btn" data-info-close>Stäng (Esc)</button></div>`,
  onBind: ({backdrop, close}) => {
   backdrop.querySelectorAll('[data-rev-undo]').forEach(btn => {
    btn.addEventListener('click', async () => {
     const steps = Number(btn.dataset.revUndo) || 1;
     close();
     await onUndoSteps?.(steps);
    });
   });
   backdrop.querySelectorAll('[data-rev-redo]').forEach(btn => {
    btn.addEventListener('click', async () => {
     const steps = Number(btn.dataset.revRedo) || 1;
     close();
     await onRedoSteps?.(steps);
    });
   });
   backdrop.querySelectorAll('[data-rev-restore-local]').forEach(btn => {
    btn.addEventListener('click', () => {
     const item = localRevs[Number(btn.dataset.revRestoreLocal)];
     if (item?.snapshot) {
      close();
      onRestoreSnapshot?.(item.snapshot, item);
     }
    });
   });
   backdrop.querySelectorAll('[data-rev-restore-doc]').forEach(btn => {
    btn.addEventListener('click', () => {
     const item = docSnaps[Number(btn.dataset.revRestoreDoc)];
     if (item?.snapshot) {
      close();
      onRestoreSnapshot?.(item.snapshot, item);
     }
    });
   });
  }
 });
}

/**
 * Skapar eller uppdaterar en subtil 24px idle-footer i ett Concept-verktyg med dokumentnamn,
 * live-statistik (/about) och sparningstid (/revisions). Hanterar även automatisk revision-checkpointering.
 */
export function syncIdleFooter(containerEl, hostEl, rawTool, {inlineSlot = false} = {}) {
 if (!containerEl || !hostEl?.doc) return;
 const tool = normalizeBrandToolKey(rawTool || 'whiteboard') || 'whiteboard';
 const saveState = hostEl.saveState || 'saved';
 if (saveState === 'dirty' || saveState === 'saving') {
  hostEl._idleDirtySeen = true;
 } else if (saveState === 'saved') {
  if (hostEl._idleDirtySeen) {
   hostEl._idleDirtySeen = false;
   hostEl.lastSavedAt = Date.now();
   recordLocalRevision(hostEl.roomId || hostEl.boardId || hostEl.doc?.id, {
    tool,
    title: hostEl.doc?.title || '',
    label: 'Sparad',
    summary: computeDocumentStats(tool, hostEl.doc).primaryLabel
   });
  } else if (!hostEl.lastSavedAt) {
   hostEl.lastSavedAt = hostEl.doc.updatedAt || hostEl.doc.savedAt || Date.now();
  }
 }

 const stats = computeDocumentStats(tool, hostEl.doc);
 const saveLabel = formatSaveStatusSummary(saveState, hostEl.lastSavedAt);
 const scopeUi = describeDocumentAudienceScope({
  access: hostEl.docAccess || null,
  doc: hostEl.doc,
  officeFallback: hostEl.officeFallback || hostEl.getAttribute?.('office-name') || ''
 });
 const modalHost = hostEl.modalHostEl || hostEl.shell || hostEl.root || globalThis.document?.body;

 let footEl;
 if (inlineSlot) {
  footEl = containerEl.querySelector?.('.suite-idle-foot-inline');
  if (!footEl) {
   footEl = globalThis.document.createElement('span');
   footEl.className = 'suite-idle-foot-group suite-idle-foot-inline';
   containerEl.append(footEl);
  }
 } else {
  footEl = containerEl.querySelector?.('[data-suite-idle-foot]');
  if (!footEl) {
   footEl = globalThis.document.createElement('footer');
   footEl.className = 'suite-idle-foot';
   footEl.dataset.suiteIdleFoot = '1';
   containerEl.append(footEl);
  }
 }

 const openAbout = () =>
  openDocAboutModal(modalHost, {
   tool,
   doc: hostEl.doc,
   roomId: hostEl.roomId || hostEl.boardId || hostEl.doc?.id || '',
   saveState: hostEl.saveState || 'saved',
   lastSavedAt: hostEl.lastSavedAt,
   shareUrl: hostEl.getAttribute?.('share-url') || '',
   onOpenRevisions: openRevs
  });

 const openRevs = () =>
  openDocRevisionsModal(modalHost, {
   tool,
   doc: hostEl.doc,
   roomId: hostEl.roomId || hostEl.boardId || hostEl.doc?.id || '',
   history: hostEl.history || null,
   lastSavedAt: hostEl.lastSavedAt,
   onUndoSteps:
    typeof hostEl.undo === 'function' || typeof hostEl.history?.undo === 'function'
     ? async steps => {
        for (let i = 0; i < steps; i++) {
         if (typeof hostEl.undo === 'function') await hostEl.undo();
         else await hostEl.history.undo();
        }
       }
     : null,
   onRedoSteps:
    typeof hostEl.redo === 'function' || typeof hostEl.history?.redo === 'function'
     ? async steps => {
        for (let i = 0; i < steps; i++) {
         if (typeof hostEl.redo === 'function') await hostEl.redo();
         else await hostEl.history.redo();
        }
       }
     : null
  });

 footEl.innerHTML = inlineSlot
  ? `<button type="button" class="suite-idle-foot-btn" data-idle-about title="Om dokument (/about)">${esc(stats.title)}</button><span class="suite-idle-foot-sep">·</span><span>${esc(stats.primaryLabel)}</span><span class="suite-idle-foot-sep">·</span><button type="button" class="suite-idle-foot-btn suite-idle-access scope-${esc(scopeUi.scope)}" data-idle-access title="${esc(scopeUi.title)}">${scopeUi.icon} ${esc(scopeUi.label)}</button><span class="suite-idle-foot-sep">·</span><button type="button" class="suite-idle-foot-btn" data-idle-revs title="Revisioner (/revisions)">${esc(saveLabel)}</button>`
  : `<div class="suite-idle-foot-group"><button type="button" class="suite-idle-foot-btn" data-idle-about title="Om nuvarande dokument (/about)">${esc(stats.title)}</button><span class="suite-idle-foot-sep">·</span><span>${esc(stats.primaryLabel)}</span></div><div class="suite-idle-foot-group"><button type="button" class="suite-idle-foot-btn suite-idle-access scope-${esc(scopeUi.scope)}" data-idle-access title="${esc(scopeUi.title)}">${scopeUi.icon} ${esc(scopeUi.label)}</button><span class="suite-idle-foot-sep">·</span><button type="button" class="suite-idle-foot-btn" data-idle-revs title="Revisioner &amp; historik (/revisions)">${esc(saveLabel)}</button></div>`;

 if (!footEl._idleBound) {
  footEl._idleBound = true;
  footEl.addEventListener('click', e => {
   if (e.target.closest?.('[data-idle-about]')) {
    e.stopPropagation();
    footEl._openAbout?.();
   } else if (e.target.closest?.('[data-idle-revs]')) {
    e.stopPropagation();
    footEl._openRevs?.();
   } else if (e.target.closest?.('[data-idle-access]')) {
    e.stopPropagation();
    footEl._openAccess?.(e.target.closest('[data-idle-access]'));
   }
  });
 }
 footEl._openAbout = openAbout;
 footEl._openRevs = openRevs;
 footEl._openAccess = typeof hostEl.openAccessScopeMenu === 'function' ? btn => hostEl.openAccessScopeMenu(btn) : null;
}
