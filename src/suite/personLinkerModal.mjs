// Frosted Obsidian modal för att granska, disambiguera, ignorera och länka personnamn (0 .innerHTML =).

import {normalizePersonDirectory, summarizePersonCandidates} from '../core/personLinker.mjs';
import {syncOverlayThemeMode} from './themes.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

const VIEW_MODE_OPTIONS = [
 {id: 'full', label: 'Fullt namn'},
 {id: 'handle', label: '@Handle'},
 {id: 'role', label: 'Namn + roll'}
];

const STATUS_META = {
 exact: {label: 'Säker match', cls: 'is-exact'},
 ambiguous: {label: 'Osäker · välj vem', cls: 'is-ambiguous'},
 fuzzy: {label: 'Liknande stavning', cls: 'is-fuzzy'},
 unmatched: {label: 'Okänd i katalogen', cls: 'is-unmatched'},
 ignored: {label: 'Ignorerad', cls: 'is-ignored'}
};

function el(tag, className = '', text = '') {
 const node = document.createElement(tag);
 if (className) node.className = className;
 if (text) node.textContent = text;
 return node;
}

/** Läser sparade ignorerade namn för ett rum/dokument. */
export function loadIgnoredPersonKeys(storageKey) {
 try {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter(v => typeof v === 'string' && v.trim() !== '') : [];
 } catch {
  return [];
 }
}

/** Sparar ignorerade namn för ett rum/dokument. */
export function saveIgnoredPersonKeys(storageKey, keys) {
 try {
  localStorage.setItem(storageKey, JSON.stringify([...new Set(keys)]));
 } catch {
  // Ignorera lagringsfel
 }
}

/**
 * Öppnar den delade personlänkningsmodalen ovanpå valfri skugga/rot (Ark eller Notes).
 * @param {HTMLElement | ShadowRoot} rootEl
 * @param {{
 *  title?: string,
 *  candidates?: Array<Record<string, any>>,
 *  directoryOrCatalog?: unknown,
 *  ignoredKeys?: string[],
 *  initialViewMode?: string,
 *  onApply?: ((payload: {decisions: Map<string, {action: string, person?: Record<string, any> | null}>, viewMode: string, ignoredKeys: string[]}) => void) | null
 * }} [opts]
 */
let activePersonLinkerClose = null;

export function openPersonLinkerModal(
 rootEl,
 {title = 'Dokument', candidates = [], directoryOrCatalog = [], ignoredKeys = [], initialViewMode = 'full', onApply = null} = {}
) {
 const mountParent = rootEl && 'append' in rootEl ? rootEl : document.body;
 if (!mountParent || typeof document === 'undefined') return null;

 activePersonLinkerClose?.();
 mountParent.querySelectorAll?.('.pl-modal-backdrop')?.forEach?.(n => {
  removeSuiteOverlay(n);
  n.remove?.();
 });
 const directory = normalizePersonDirectory(directoryOrCatalog);
 const ignoreSet = new Set((ignoredKeys || []).map(k => String(k).trim()).filter(Boolean));
 const decisions = new Map();
 let filterStatus = 'all';
 let viewMode = ['full', 'handle', 'role'].includes(initialViewMode) ? initialViewMode : 'full';

 for (const cand of candidates) {
  if (cand.status === 'exact' && cand.matches?.[0]?.person) {
   decisions.set(cand.id, {action: 'link', person: cand.matches[0].person});
  } else if (cand.status === 'ignored') {
   decisions.set(cand.id, {action: 'ignore'});
  } else {
   decisions.set(cand.id, {action: 'skip'});
  }
 }

 const backdrop = el('div', 'pl-modal-backdrop');
 const dialog = el('section', 'pl-modal-card');
 syncOverlayThemeMode(backdrop, rootEl);
 syncOverlayThemeMode(dialog, rootEl);
 dialog.setAttribute('role', 'dialog');
 dialog.setAttribute('aria-modal', 'true');
 dialog.setAttribute('aria-label', `Länka personer · ${title}`);

 let closed = false;
 const close = () => {
  if (closed) return;
  closed = true;
  removeSuiteOverlay(backdrop);
  window.removeEventListener('keydown', onKeyDown, true);
  backdrop.remove();
  if (activePersonLinkerClose === close) activePersonLinkerClose = null;
 };

 const onKeyDown = ev => {
  if (backdrop.isConnected === false) return close();
  if (ev.key === 'Escape') {
   handleTopSuiteOverlayEscape(ev, backdrop, close);
  }
 };
 activePersonLinkerClose = close;
 pushSuiteOverlay({el: backdrop, kind: 'person-linker', close});
 window.addEventListener('keydown', onKeyDown, true);
 backdrop.addEventListener('click', ev => {
  if (ev.target === backdrop) close();
 });

 const computeSelectedCount = () => {
  let count = 0;
  for (const d of decisions.values()) {
   if (d?.action === 'link' && d.person) count++;
  }
  return count;
 };

 const collectNextIgnoredKeys = () => {
  const next = new Set(ignoreSet);
  for (const cand of candidates) {
   const dec = decisions.get(cand.id);
   const scopedKey = `${cand.sourceId}::${cand.rawText}`;
   if (dec?.action === 'ignore') {
    next.add(scopedKey);
   } else if (cand.status === 'ignored' && dec?.action !== 'ignore') {
    next.delete(scopedKey);
    next.delete(cand.rawText);
   }
  }
  return [...next];
 };

 const renderBody = () => {
  dialog.replaceChildren();
  const summary = summarizePersonCandidates(candidates);
  const selectedCount = computeSelectedCount();

  // Header
  const head = el('header', 'pl-head');
  const titleWrap = el('div', 'pl-title-wrap');
  const h2 = el('h2', 'pl-title', `Länka personer · ${title}`);
  const sub = el(
   'p',
   'pl-sub',
   directory.length === 0
    ? 'Katalogen är tom — kontrollera att kollegor är laddade.'
    : `Skannade mot ${directory.length} personer i katalogen. Välj träffar vid dubbletter eller ignorera externa namn.`
  );
  titleWrap.append(h2, sub);

  const headCtrls = el('div', 'pl-head-ctrls');
  const viewSelect = document.createElement('select');
  viewSelect.className = 'pl-select';
  viewSelect.setAttribute('aria-label', 'Visningsformat efter länkning');
  for (const opt of VIEW_MODE_OPTIONS) {
   const o = document.createElement('option');
   o.value = opt.id;
   o.textContent = opt.label;
   if (opt.id === viewMode) o.selected = true;
   viewSelect.appendChild(o);
  }
  viewSelect.addEventListener('change', () => {
   viewMode = viewSelect.value;
  });

  const closeBtn = el('button', 'pl-icon-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Stäng');
  closeBtn.addEventListener('click', close);
  headCtrls.append(viewSelect, closeBtn);
  head.append(titleWrap, headCtrls);

  // Filter tabs + Bulk action bar
  const bar = el('div', 'pl-bar');
  const tabs = el('div', 'pl-tabs');
  const filterDefs = [
   {id: 'all', label: `Alla (${summary.total})`},
   {id: 'exact', label: `Säkra (${summary.exact})`},
   {id: 'ambiguous', label: `Osäkra (${summary.ambiguous + summary.fuzzy})`},
   {id: 'unmatched', label: `Okända (${summary.unmatched})`},
   {id: 'ignored', label: `Ignorerade (${summary.ignored})`}
  ];
  for (const tab of filterDefs) {
   const btn = el('button', `pl-tab${filterStatus === tab.id ? ' is-active' : ''}`, tab.label);
   btn.type = 'button';
   btn.addEventListener('click', () => {
    filterStatus = tab.id;
    renderBody();
   });
   tabs.appendChild(btn);
  }

  const bulkWrap = el('div', 'pl-bulk-acts');
  if (summary.exact > 0) {
   const linkExactBtn = el('button', 'pl-btn is-soft', `✓ Markera alla säkra (${summary.exact})`);
   linkExactBtn.type = 'button';
   linkExactBtn.addEventListener('click', () => {
    for (const c of candidates) {
     if (c.status === 'exact' && c.matches?.[0]?.person) {
      decisions.set(c.id, {action: 'link', person: c.matches[0].person});
     }
    }
    renderBody();
   });
   bulkWrap.appendChild(linkExactBtn);
  }
  bar.append(tabs, bulkWrap);

  // Candidate list
  const list = el('div', 'pl-list');
  const visible = candidates.filter(c => {
   if (filterStatus === 'all') return c.status !== 'ignored';
   if (filterStatus === 'ambiguous') return c.status === 'ambiguous' || c.status === 'fuzzy';
   return c.status === filterStatus;
  });

  if (candidates.length === 0) {
   list.appendChild(el('div', 'pl-empty', 'Inga olänkade personnamn hittades i detta dokument.'));
  } else if (visible.length === 0) {
   list.appendChild(el('div', 'pl-empty', 'Inga poster i det här filtret.'));
  } else {
   for (const cand of visible) {
    const dec = decisions.get(cand.id) || {action: 'skip'};
    const row = el('article', `pl-row ${STATUS_META[cand.status]?.cls || ''}`);

    const rowTop = el('div', 'pl-row-top');
    const leftMeta = el('div', 'pl-row-loc');
    leftMeta.append(
     el('span', 'pl-loc-badge', cand.sourceLabel || cand.sourceId || 'Text'),
     el('strong', 'pl-raw-text', `“${cand.rawText}”`),
     cand.contextText ? el('span', 'pl-ctx-text', cand.contextText) : el('span', 'pl-ctx-text')
    );
    const stInfo = STATUS_META[cand.status] || STATUS_META.unmatched;
    const statusPill = el('span', `pl-status-pill ${stInfo.cls}`, cand.reason || stInfo.label);
    rowTop.append(leftMeta, statusPill);
    row.appendChild(rowTop);

    const choices = el('div', 'pl-choices');
    for (const m of cand.matches || []) {
     const isChosen = dec.action === 'link' && dec.person?.id === m.person.id;
     const isRec = cand.recommendedPersonId === m.person.id;
     const labelParts = [m.person.displayName];
     if (m.person.office) labelParts.push(m.person.office);
     if (m.person.jobTitle) labelParts.push(m.person.jobTitle);
     const btn = el('button', `pl-choice${isChosen ? ' is-selected' : ''}`, labelParts.join(' · '));
     btn.type = 'button';
     if (m.hint || isRec) {
      btn.appendChild(el('span', 'pl-rec-tag', m.hint ? ` ★ ${m.hint}` : ' ★ Förslag'));
     }
     btn.addEventListener('click', () => {
      if (isChosen) decisions.set(cand.id, {action: 'skip'});
      else decisions.set(cand.id, {action: 'link', person: m.person});
      renderBody();
     });
     choices.appendChild(btn);
    }

    if (cand.status === 'unmatched' || cand.status === 'fuzzy' || cand.status === 'ambiguous') {
     const manual = document.createElement('select');
     manual.className = 'pl-select is-compact';
     manual.setAttribute('aria-label', `Välj person för ${cand.rawText}`);
     const placeholder = document.createElement('option');
     placeholder.value = '';
     placeholder.textContent = 'Välj kollega manuellt…';
     manual.appendChild(placeholder);
     for (const p of directory) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = [p.displayName, p.office, p.jobTitle].filter(Boolean).join(' · ');
      if (dec.action === 'link' && dec.person?.id === p.id) opt.selected = true;
      manual.appendChild(opt);
     }
     manual.addEventListener('change', () => {
      const picked = directory.find(p => p.id === manual.value) || null;
      decisions.set(cand.id, picked ? {action: 'link', person: picked} : {action: 'skip'});
      renderBody();
     });
     choices.appendChild(manual);
    }

    if (cand.status === 'ignored' || dec.action === 'ignore') {
     const restoreBtn = el('button', 'pl-choice', 'Återaktivera');
     restoreBtn.type = 'button';
     restoreBtn.addEventListener('click', () => {
      decisions.set(cand.id, {action: 'skip'});
      cand.status = cand.matches?.length > 1 ? 'ambiguous' : cand.matches?.length === 1 ? 'exact' : 'unmatched';
      renderBody();
     });
     choices.appendChild(restoreBtn);
    } else {
     const ignBtn = el('button', `pl-choice is-muted${dec.action === 'ignore' ? ' is-selected' : ''}`, 'Ignorera');
     ignBtn.type = 'button';
     ignBtn.addEventListener('click', () => {
      decisions.set(cand.id, {action: 'ignore'});
      renderBody();
     });
     choices.appendChild(ignBtn);
    }

    row.appendChild(choices);
    list.appendChild(row);
   }
  }

  // Footer
  const foot = el('footer', 'pl-foot');
  const footNote = el(
   'span',
   'pl-foot-note',
   selectedCount > 0 ? `${selectedCount} personlänkar redo att infogas (Ctrl+Z ångrar).` : 'Välj de personer du vill länka eller stäng för att avbryta.'
  );
  const footBtns = el('div', 'pl-foot-btns');
  const cancelBtn = el('button', 'pl-btn', 'Avbryt');
  cancelBtn.type = 'button';
  cancelBtn.addEventListener('click', close);
  const applyBtn = el('button', 'pl-btn is-primary', `Tillämpa (${selectedCount})`);
  applyBtn.type = 'button';
  applyBtn.addEventListener('click', () => {
   const nextIgnored = collectNextIgnoredKeys();
   onApply?.({decisions, viewMode, ignoredKeys: nextIgnored});
   close();
   if (selectedCount > 0 && mountParent) {
    const toast = el('div', 'pl-toast');
    syncOverlayThemeMode(toast, rootEl);
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.textContent = `✓ ${selectedCount} personlänk${selectedCount === 1 ? '' : 'ar'} infogade (Ctrl+Z ångrar)`;
    mountParent.appendChild(toast);
    globalThis.setTimeout?.(() => toast.remove(), 3800);
   }
  });
  footBtns.append(cancelBtn, applyBtn);
  foot.append(footNote, footBtns);

  dialog.append(head, bar, list, foot);
 };

 renderBody();
 backdrop.appendChild(dialog);
 mountParent.appendChild(backdrop);
 return {close};
}
