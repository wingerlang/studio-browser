// Delad anpassad Ctrl/Cmd+F sök- och filterlist för alla Studio-verktyg.

import {escHtml} from '../core/sanitize.mjs';
import {handleTopSuiteOverlayEscape, hasOpenSuiteOverlay, isTopSuiteOverlay, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

const esc = escHtml;

/**
 * Avgör om ett objekt matchar aktivt sök- och filtertillstånd.
 * @param {{searchText?: string, type?: string, authorId?: string, authorName?: string, contributors?: string[], tags?: string[]}} entry
 */
export function matchesSearchFilter(entry, filter = {}) {
 if (!entry) return false;
 const q = String(filter.query ?? '')
  .trim()
  .toLowerCase();
 if (q) {
  const hay = String(entry.searchText ?? '').toLowerCase();
  if (!hay.includes(q)) return false;
 }
 const wantedType = String(filter.type ?? 'all');
 if (wantedType && wantedType !== 'all' && entry.type !== wantedType) {
  return false;
 }
 const wantedPerson = String(filter.person ?? 'all');
 if (wantedPerson && wantedPerson !== 'all') {
  const contribs = Array.isArray(entry.contributors) ? entry.contributors : [];
  const matchesPerson = entry.authorId === wantedPerson || entry.authorName === wantedPerson || contribs.includes(wantedPerson);
  if (!matchesPerson) return false;
 }
 const wantedTag = String(filter.tag ?? 'all');
 if (wantedTag && wantedTag !== 'all') {
  const tags = Array.isArray(entry.tags) ? entry.tags : [];
  if (!tags.includes(wantedTag)) return false;
 }
 return true;
}

/**
 * Monterar och styr den delade Ctrl/Cmd+F sök- och filterlisten i ett Studio-verktyg.
 * @param {{
 *  mountEl?: HTMLElement | ShadowRoot | null,
 *  placeholder?: string,
 *  types?: Array<{ id: string, label: string }>,
 *  getPeople?: () => Array<{ id: string, name: string }>,
 *  onChange?: (state: Record<string, unknown>) => void,
 *  onStepMatch?: (idx: number, state: Record<string, unknown>) => void,
 *  onClose?: () => void
 * }} opts
 */
export function createSuiteSearchController({
 mountEl,
 placeholder = 'Sök och filtrera…',
 types = [{id: 'all', label: 'Alla'}],
 getPeople = () => [],
 onChange = () => {},
 onStepMatch = () => {},
 onClose = () => {}
}) {
 const state = {
  open: false,
  query: '',
  type: 'all',
  person: 'all',
  mode: 'dim', // 'dim' | 'hide'
  matched: 0,
  total: 0,
  activeIndex: 0
 };

 const bar = document.createElement('div');
 bar.className = 'suite-search-bar';
 bar.setAttribute('role', 'search');
 bar.setAttribute('aria-label', 'Sök och filtrera');
 bar.hidden = true;

 const buildMarkup = () => {
  const typePills = types
   .map(
    t =>
     `<button type="button" class="sf-pill${state.type === t.id ? ' on' : ''}" data-sf-type="${esc(t.id)}" aria-pressed="${state.type === t.id ? 'true' : 'false'}">${esc(t.label)}</button>`
   )
   .join('');
  const people = getPeople() || [];
  const personOpts = [
   '<option value="all">Alla personer</option>',
   ...people.map(p => `<option value="${esc(p.id)}"${state.person === p.id ? ' selected' : ''}>${esc(p.name)}</option>`)
  ].join('');
  bar.innerHTML = `<div class="sf-row">
   <span class="sf-ico" aria-hidden="true">⌕</span>
   <input type="search" class="sf-input" data-sf-query placeholder="${esc(placeholder)}" value="${esc(state.query)}" aria-label="Söktext">
   <span class="sf-count" data-sf-count aria-live="polite">0 / 0</span>
   <button type="button" class="sf-nav" data-sf-step="-1" title="Föregående träff (Shift+Enter)" aria-label="Föregående träff">↑</button>
   <button type="button" class="sf-nav" data-sf-step="1" title="Nästa träff (Enter)" aria-label="Nästa träff">↓</button>
   <button type="button" class="sf-close" data-sf-close title="Stäng (Esc)" aria-label="Stäng sök">×</button>
  </div>
  <div class="sf-row sf-filters">
   <div class="sf-types" role="group" aria-label="Typfilter">${typePills}</div>
   <select class="sf-select" data-sf-person aria-label="Filtrera på person">${personOpts}</select>
   <div class="sf-mode" role="group" aria-label="Visning av icke-matchande">
    <button type="button" class="${state.mode === 'dim' ? 'on' : ''}" data-sf-mode="dim" title="Markera träffar och dimma övriga">Dimma</button>
    <button type="button" class="${state.mode === 'hide' ? 'on' : ''}" data-sf-mode="hide" title="Dölj allt som inte matchar">Dölj</button>
   </div>
  </div>`;
 };

 buildMarkup();
 mountEl?.append(bar);

 const updateCountText = () => {
  const el = bar.querySelector('[data-sf-count]');
  if (!el) return;
  const active = isActive();
  if (!active) {
   el.textContent = `${state.total} st`;
   return;
  }
  if (!state.matched) {
   el.textContent = '0 träffar';
   return;
  }
  el.textContent = `${Math.min(state.activeIndex + 1, state.matched)} / ${state.matched}`;
 };

 const isActive = () => Boolean(state.open && (state.query.trim() || state.type !== 'all' || state.person !== 'all'));

 const emitChange = () => {
  onChange({...state, active: isActive()});
 };

 bar.addEventListener('input', e => {
  const target = e.target instanceof HTMLInputElement ? e.target : null;
  if (target?.matches?.('[data-sf-query]')) {
   state.query = target.value;
   state.activeIndex = 0;
   emitChange();
  }
 });

 bar.addEventListener('change', e => {
  const target = e.target instanceof HTMLSelectElement ? e.target : null;
  if (target?.matches?.('[data-sf-person]')) {
   state.person = target.value;
   state.activeIndex = 0;
   emitChange();
  }
 });

 bar.addEventListener('click', e => {
  e.stopPropagation();
  const target = e.target instanceof Element ? e.target : null;
  const typeBtn = /** @type {HTMLElement | null} */ (target?.closest('[data-sf-type]'));
  if (typeBtn) {
   state.type = typeBtn.dataset.sfType || 'all';
   state.activeIndex = 0;
   bar.querySelectorAll('[data-sf-type]').forEach(node => {
    const b = /** @type {HTMLElement} */ (node);
    const on = b.dataset.sfType === state.type;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
   });
   emitChange();
   return;
  }
  const modeBtn = /** @type {HTMLElement | null} */ (target?.closest('[data-sf-mode]'));
  if (modeBtn) {
   state.mode = modeBtn.dataset.sfMode || 'dim';
   bar.querySelectorAll('[data-sf-mode]').forEach(node => {
    const b = /** @type {HTMLElement} */ (node);
    b.classList.toggle('on', b.dataset.sfMode === state.mode);
   });
   emitChange();
   return;
  }
  const stepBtn = /** @type {HTMLElement | null} */ (target?.closest('[data-sf-step]'));
  if (stepBtn && state.matched > 0) {
   const delta = Number(stepBtn.dataset.sfStep) || 1;
   state.activeIndex = (state.activeIndex + delta + state.matched) % state.matched;
   updateCountText();
   onStepMatch(state.activeIndex, {...state, active: isActive()});
   return;
  }
  if (target?.closest('[data-sf-close]')) {
   api.close();
  }
 });

 bar.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(bar)) return;
   handleTopSuiteOverlayEscape(e, bar, api.close);
   return;
  }
  e.stopPropagation();
  if (e.key === 'Enter' && state.matched > 0) {
   e.preventDefault();
   const delta = e.shiftKey ? -1 : 1;
   state.activeIndex = (state.activeIndex + delta + state.matched) % state.matched;
   updateCountText();
   onStepMatch(state.activeIndex, {...state, active: isActive()});
  }
 });

 const api = {
  el: bar,
  getState: () => ({...state, active: isActive()}),
  isOpen: () => state.open,
  isActive,
  refreshPeople(list) {
   const sel = /** @type {(HTMLSelectElement & { _sig?: string }) | null} */ (bar.querySelector('[data-sf-person]'));
   if (!sel) return;
   const items = Array.isArray(list) ? list : getPeople() || [];
   const sig = items.map(p => `${p.id}:${p.name}`).join('|');
   if (sel._sig === sig) return;
   sel._sig = sig;
   const prev = state.person;
   sel.innerHTML = ['<option value="all">Alla personer</option>', ...items.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)].join('');
   if (items.some(p => p.id === prev) || prev === 'all') sel.value = prev;
   else {
    state.person = 'all';
    sel.value = 'all';
   }
  },
  open() {
   if (!state.open) {
    state.open = true;
    bar.hidden = false;
    api.refreshPeople();
   }
   pushSuiteOverlay({el: bar, kind: 'search-bar', close: api.close});
   emitChange();
   const inp = /** @type {HTMLInputElement | null} */ (bar.querySelector('[data-sf-query]'));
   inp?.focus();
   inp?.select();
  },
  close() {
   if (!state.open) return;
   state.open = false;
   removeSuiteOverlay(bar);
   state.query = '';
   state.type = 'all';
   state.person = 'all';
   state.activeIndex = 0;
   bar.hidden = true;
   buildMarkup();
   emitChange();
   onClose();
  },
  setStats(matched, total, activeIndex = state.activeIndex) {
   state.matched = Number(matched) || 0;
   state.total = Number(total) || 0;
   state.activeIndex = state.matched > 0 ? Math.max(0, Math.min(state.matched - 1, activeIndex)) : 0;
   updateCountText();
  }
 };

 return api;
}
