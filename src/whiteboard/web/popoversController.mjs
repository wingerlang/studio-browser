// Popovers för lappar, tema, perspektivlins, anonymitet, inställningar och timer i Concept | Board (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {createTimerToken} from '../../suite/liveWidgets.mjs';
import {getThemePalette, listStudioThemes, renderThemePickerOptions, resolveColorTone, THEME_PALETTE_SIZE} from '../../suite/tokens.mjs';
import {REACTIONS} from '../model.mjs';
import {isSoundEnabled, setSoundEnabled} from './audio.mjs';
import {icon, reactionGraphic} from './icons.mjs';

const esc = escHtml;

export function closeBoardTopPopover(el) {
 let closed = false;
 if (el.openPop) {
  el.closePopover();
  closed = true;
 }
 if (el.openThemePop) {
  el.closeThemePop();
  closed = true;
 }
 if (el.openLensPop) {
  el.closeLensMenu();
  closed = true;
 }
 if (el.openAnonPop) {
  el.closeAnonPop();
  closed = true;
 }
 if (el.openTimerPop) {
  el.closeTimerPop();
  closed = true;
 }
 if (el.dockPaletteOpen) {
  el.dockPaletteOpen = false;
  el.renderDock();
  closed = true;
 }
 if (el.stackPeek) {
  el.hideStackPeek();
  closed = true;
 }
 return closed;
}

export function openBoardNotePopover(el, kind, id, btn) {
 el.closePopover();
 const note = el.doc?.notes[id];
 const isTextKind = note?.kind === 'heading' || note?.kind === 'text';
 const pop = document.createElement('div');
 pop.className = `popover${kind === 'react' ? ' react-pop' : ''}`;
 pop.setAttribute('role', 'menu');
 let html = '';
 if (kind === 'react') {
  html = REACTIONS.map(
   r => `<button type="button" role="menuitem" data-act="react-pick" data-v="${r}" aria-label="Reagera ${r}">${reactionGraphic(r, 17)}</button>`
  ).join('');
 } else if (isTextKind) {
  html = el
   .activeTextColors()
   .map(
    c =>
     `<button type="button" role="menuitem" data-act="color-pick" data-v="${c}" class="swatch${note?.color === c ? ' on' : ''}" style="--c:${c}" aria-label="Färg ${c}"></button>`
   )
   .join('');
 } else {
  const curTone = resolveColorTone(note?.color);
  html = getThemePalette(el.getThemePreference())
   .slice(0, THEME_PALETTE_SIZE)
   .map(
    (p, idx) =>
     `<button type="button" role="menuitem" data-act="color-pick" data-v="tone:${idx}" class="swatch tone-${idx}${curTone === idx ? ' on' : ''}" aria-label="Färg ${esc(p.label)}" title="${esc(p.label)}"></button>`
   )
   .join('');
 }
 el._setNodeHtml(pop, html);
 btn.closest('.note').append(pop);
 el.openPop = pop;
 setTimeout(() => document.addEventListener('pointerdown', el.closePopover, {once: true}), 0);
}

export function toggleBoardThemePop(el) {
 if (el.openThemePop) return el.closeThemePop();
 el.closeTimerPop();
 el.closeLensMenu();
 el.closeAnonPop();
 const pref = el.getThemePreference();
 const pop = document.createElement('div');
 pop.className = 'theme-pop suite-theme-pop';
 pop.setAttribute('role', 'menu');
 pop.setAttribute('aria-label', 'Välj tema');
 el._setNodeHtml(pop, renderThemePickerOptions(pref, {attrName: 'data-theme-opt'}));
 el.boardEl.append(pop);
 el.openThemePop = pop;
 pop.addEventListener('click', e => {
  const tgt = e.target instanceof Element ? e.target : null;
  const id = /** @type {HTMLElement | null} */ (tgt?.closest('[data-theme-opt]'))?.dataset.themeOpt;
  if (!id) return;
  el.setTheme(id);
  el.closeThemePop();
 });
 setTimeout(() => document.addEventListener('pointerdown', el.closeThemePop, {once: true}), 0);
}

export function toggleBoardLensMenu(el) {
 if (el.openLensPop) return el.closeLensMenu();
 el.closeTimerPop();
 el.closeThemePop();
 el.closeAnonPop();
 const lenses = [
  ['normal', 'Normal', 'Visar alla lappar, tickets och sektioner som vanligt.'],
  ['heat', 'Värme', 'Lyfter fram kort med flest röster, poäng och reaktioner.'],
  ['resonance', 'Resonans', 'Lyfter fram kort med kommentarer, medförfattare och röster.'],
  ['owners', 'Ägare', 'Tydliggör vilka kort som har ansvarig vs är lediga.']
 ];
 const pop = document.createElement('div');
 pop.className = 'lens-pop';
 pop.setAttribute('role', 'menu');
 pop.setAttribute('aria-label', 'Perspektivlinser');
 el._setNodeHtml(
  pop,
  lenses
   .map(
    ([id, lbl, desc]) =>
     `<button type="button" role="menuitemradio" aria-checked="${el.lens === id}" data-lens-pick="${id}" class="lens-opt${el.lens === id ? ' on' : ''}"><strong><span>${lbl}</span>${el.lens === id ? '<span>✓</span>' : ''}</strong><small>${desc}</small></button>`
   )
   .join('')
 );
 el.boardEl.append(pop);
 const anchor = el.$('[data-top="lens-menu"]')?.getBoundingClientRect();
 const bRect = el.boardEl.getBoundingClientRect();
 if (anchor && bRect.width > 0) {
  pop.style.left = `${Math.round(Math.max(12, Math.min(bRect.width - 282, anchor.left - bRect.left)))}px`;
  pop.style.top = `${Math.round(anchor.bottom - bRect.top + 8)}px`;
  pop.style.right = 'auto';
 }
 el.openLensPop = pop;
 pop.addEventListener('click', e => {
  const tgt = e.target instanceof Element ? e.target : null;
  const pick = /** @type {HTMLElement | null} */ (tgt?.closest('[data-lens-pick]'))?.dataset.lensPick;
  if (!pick) return;
  el.lens = pick;
  el.closeLensMenu();
  el.render();
 });
 setTimeout(() => document.addEventListener('pointerdown', el.closeLensMenu, {once: true}), 0);
}

export function toggleBoardAnonPop(el) {
 if (el.openAnonPop) return el.closeAnonPop();
 el.closeTimerPop();
 el.closeThemePop();
 el.closeLensMenu();
 const pop = document.createElement('div');
 pop.className = 'anon-pop';
 pop.setAttribute('role', 'menu');
 pop.setAttribute('aria-label', 'Anonymt läge');
 const roomAnon = Boolean(el.doc?.settings?.anonymous);
 const screenAnon = Boolean(el.localScreenAnonymous);
 el._setNodeHtml(
  pop,
  `<button type="button" role="menuitemcheckbox" aria-checked="${screenAnon}" data-anon-opt="screen" class="anon-opt${screenAnon ? ' on' : ''}"><strong><span>Anonym skärm (bara här)</span>${screenAnon ? '<span>✓</span>' : ''}</strong><small>Döljer alla namn, avatarer och pekare på din skärm (perfekt vid skärmdelning).</small></button>
${el.isAdmin ? `<button type="button" role="menuitemcheckbox" aria-checked="${roomAnon}" data-anon-opt="room" class="anon-opt${roomAnon ? ' on' : ''}"><strong><span>Anonymt rum (för alla)</span>${roomAnon ? '<span>✓</span>' : ''}</strong><small>Döljer allas författare, ansvariga, kommentarer och pekar-namn för hela rummet.</small></button>` : ''}`
 );
 el.boardEl.append(pop);
 const anchor = el.$('[data-top="anon-menu"]')?.getBoundingClientRect();
 const bRect = el.boardEl.getBoundingClientRect();
 if (anchor && bRect.width > 0) {
  pop.style.left = `${Math.round(Math.max(12, Math.min(bRect.width - 282, anchor.right - bRect.left - 270)))}px`;
  pop.style.top = `${Math.round(anchor.bottom - bRect.top + 8)}px`;
  pop.style.right = 'auto';
 }
 el.openAnonPop = pop;
 pop.addEventListener('click', async e => {
  const tgt = e.target instanceof Element ? e.target : null;
  const opt = /** @type {HTMLElement | null} */ (tgt?.closest('[data-anon-opt]'))?.dataset.anonOpt;
  if (!opt) return;
  if (opt === 'screen') el.setLocalScreenAnonymous(!el.localScreenAnonymous);
  if (opt === 'room' && el.isAdmin) await el.op({type: 'board.settings', patch: {anonymous: !el.doc?.settings?.anonymous}});
  el.closeAnonPop();
 });
 setTimeout(() => document.addEventListener('pointerdown', el.closeAnonPop, {once: true}), 0);
}

export function toggleBoardPrefsPop(el) {
 if (el.openPrefsPop) {
  el.openPrefsPop.remove();
  el.openPrefsPop = null;
  return;
 }
 const pop = document.createElement('div');
 pop.className = 'prefs-pop';
 pop.setAttribute('role', 'dialog');
 pop.setAttribute('aria-label', 'Personliga inställningar');
 const enterMode = el.getEnterMode();
 const themePref = el.getThemePreference();
 const blurOthers = el.getPersonalBlur();
 const authorDisplay = el.authorDisplayOverride || el.doc?.settings?.authorDisplay || 'initials';
 const soundOn = isSoundEnabled();
 el._setNodeHtml(
  pop,
  `<div style="display:flex;justify-content:space-between;align-items:center"><strong>Personliga inställningar</strong><button type="button" class="mini" data-close aria-label="Stäng">${icon('x', 15)}</button></div>
<label class="pref-row">Enter-tangent vid skrivning
 <select name="enterMode">
  <option value="shift" ${enterMode === 'shift' ? 'selected' : ''}>Enter = ny rad, Ctrl/Cmd+Enter sparar</option>
  <option value="enter" ${enterMode === 'enter' ? 'selected' : ''}>Enter sparar, Shift+Enter = ny rad</option>
 </select>
</label>
<label class="pref-row">Färgtema
 <select name="themePref">
  ${listStudioThemes()
   .map(t => `<option value="${t.id}" ${t.id === themePref ? 'selected' : ''}>${esc(t.label)}</option>`)
   .join('')}
 </select>
</label>
<label class="pref-row">Författare på kort
 <select name="authorDisplay">
  <option value="initials" ${authorDisplay === 'initials' ? 'selected' : ''}>Initialer (standard)</option>
  <option value="full" ${authorDisplay === 'full' ? 'selected' : ''}>Fullständigt namn</option>
 </select>
</label>
<label class="check"><input type="checkbox" name="personalBlur" ${blurOthers ? 'checked' : ''}> Blurra andras lappar (bara för mig)</label>
<label class="check"><input type="checkbox" name="soundOn" ${soundOn ? 'checked' : ''}> Ljudeffekter (opt-in)</label>`
 );
 el.boardEl.append(pop);
 el.openPrefsPop = pop;
 /** @type {HTMLElement} */ (pop.querySelector('[data-close]')).onclick = () => {
  pop.remove();
  el.openPrefsPop = null;
 };
 /** @type {HTMLSelectElement} */ (pop.querySelector('select[name=enterMode]')).onchange = e =>
  el.setEnterMode(/** @type {HTMLSelectElement} */ (e.target).value);
 /** @type {HTMLSelectElement} */ (pop.querySelector('select[name=themePref]')).onchange = e => el.setTheme(/** @type {HTMLSelectElement} */ (e.target).value);
 /** @type {HTMLSelectElement} */ (pop.querySelector('select[name=authorDisplay]')).onchange = e => {
  const mode = /** @type {HTMLSelectElement} */ (e.target).value === 'full' ? 'full' : 'initials';
  el.authorDisplayOverride = mode;
  try {
   globalThis.localStorage?.setItem?.('emergens.board.authorDisplay', mode);
  } catch {
   // Ignoreras
  }
  if (el.isAdmin && el.doc) void el.op({type: 'board.settings', patch: {authorDisplay: mode}});
  el.queueRender();
 };
 /** @type {HTMLInputElement} */ (pop.querySelector('input[name=personalBlur]')).onchange = e =>
  el.setPersonalBlur(/** @type {HTMLInputElement} */ (e.target).checked);
 /** @type {HTMLInputElement} */ (pop.querySelector('input[name=soundOn]')).onchange = e => {
  setSoundEnabled(/** @type {HTMLInputElement} */ (e.target).checked);
  el.$('.topbar')._sig = null;
  el.renderTopbar();
  el.renderTabs();
 };
}

export function openBoardNoteStylePop(el, id) {
 const note = el.doc?.notes[id];
 if (!note) return;
 el.$('.style-pop')?.remove();
 const pop = document.createElement('div');
 pop.className = 'style-pop';
 pop.setAttribute('role', 'dialog');
 pop.setAttribute('aria-label', 'Kortstil, typsnitt och anonymitet');
 const fonts = [
  ['', 'Följ boardets standard'],
  ['consid', 'Consid Sans'],
  ['sans', 'Modern Sans'],
  ['serif', 'Klassisk Serif'],
  ['mono', 'Monospace'],
  ['hand', 'Handskriven']
 ];
 const styles = [
  ['solid', 'Solid (klassisk)'],
  ['striped', 'Randig (striped)'],
  ['outline', 'Inramad (outline)'],
  ['glass', 'Glas (frostad)'],
  ['nordic', 'Nordisk gradient']
 ];
 el._setNodeHtml(
  pop,
  `<div style="display:flex;justify-content:space-between;align-items:center"><strong>Utseende för kort</strong><button type="button" class="mini" data-close aria-label="Stäng">${icon('x', 15)}</button></div>
<label class="pref-row">Typsnitt
 <select name="noteFont">
  ${fonts.map(([v, l]) => `<option value="${v}" ${(note.font || '') === v ? 'selected' : ''}>${l}</option>`).join('')}
 </select>
</label>
<label class="pref-row">Kortstil
 <select name="cardStyle">
  ${styles.map(([v, l]) => `<option value="${v}" ${(note.cardStyle || 'solid') === v ? 'selected' : ''}>${l}</option>`).join('')}
 </select>
</label>
<label class="check"><input type="checkbox" name="noteAnon" ${note.anonymous ? 'checked' : ''}> Visa kortet som Anonym</label>`
 );
 el.boardEl.append(pop);
 /** @type {HTMLElement} */ (pop.querySelector('[data-close]')).onclick = () => pop.remove();
 /** @type {HTMLSelectElement} */ (pop.querySelector('select[name=noteFont]')).onchange = e =>
  el.op({type: 'note.update', id, patch: {font: /** @type {HTMLSelectElement} */ (e.target).value || null}});
 /** @type {HTMLSelectElement} */ (pop.querySelector('select[name=cardStyle]')).onchange = e =>
  el.op({type: 'note.update', id, patch: {cardStyle: /** @type {HTMLSelectElement} */ (e.target).value}});
 /** @type {HTMLInputElement} */ (pop.querySelector('input[name=noteAnon]')).onchange = e =>
  el.op({type: 'note.update', id, patch: {anonymous: /** @type {HTMLInputElement} */ (e.target).checked}});
}

export function toggleBoardTimerPop(el) {
 if (el.openTimerPop) return el.closeTimerPop();
 el.closeThemePop();
 el.closeLensMenu();
 el.closeAnonPop();
 const pop = document.createElement('div');
 pop.className = 'timer-pop';
 pop.setAttribute('role', 'dialog');
 pop.setAttribute('aria-label', 'Starta timer');
 const renderPop = () => {
  el._setNodeHtml(
   pop,
   `<h3><span>Starta timer</span><button type="button" class="mini" data-tclose aria-label="Stäng">${icon('x', 16)}</button></h3>
<div class="timer-presets">${[1, 2, 3, 5, 10].map(m => `<button type="button" data-tmin="${m}" class="${el.timerMinutes === m ? 'on' : ''}">${m}m</button>`).join('')}</div>
<label class="timer-custom"><span>Minuter:</span><input type="number" min="1" max="60" value="${el.timerMinutes}" aria-label="Antal minuter"></label>
<label class="check"><input type="checkbox" name="tghost" ${el.timerGhost ? 'checked' : ''}> Dölj text under timern (tyst runda)</label>
<button type="button" class="btn primary" data-tstart>${icon('play', 14)} Starta rumstimer</button>
<button type="button" class="btn" data-tnew-card>${icon('clock', 14)} + Fristående timer på tavlan</button>`
  );
 };
 renderPop();
 el.boardEl.append(pop);
 const anchor = el.$('[data-top="timer-menu"]')?.getBoundingClientRect();
 const bRect = el.boardEl.getBoundingClientRect();
 if (anchor && bRect.width > 0) {
  pop.style.left = `${Math.round(Math.max(12, Math.min(bRect.width - 306, anchor.left - bRect.left)))}px`;
  pop.style.top = `${Math.round(anchor.bottom - bRect.top + 8)}px`;
  pop.style.right = 'auto';
 }
 el.openTimerPop = pop;
 pop.addEventListener('click', async e => {
  const tgt = e.target instanceof Element ? e.target : null;
  if (tgt?.closest('[data-tclose]')) return el.closeTimerPop();
  const preset = /** @type {HTMLElement | null} */ (tgt?.closest('[data-tmin]'))?.dataset.tmin;
  if (preset) {
   el.timerMinutes = Number(preset);
   renderPop();
   return;
  }
  if (tgt?.closest('[data-tnew-card]')) {
   const mins = Math.max(1, Math.min(180, Number(/** @type {HTMLInputElement} */ (pop.querySelector('input[type=number]')).value) || el.timerMinutes));
   el.timerMinutes = mins;
   el.closeTimerPop();
   await el.createNote({kind: 'note', w: 260, h: 154, text: createTimerToken(`${mins}m`), edit: false});
   return;
  }
  if (tgt?.closest('[data-tstart]')) {
   const mins = Math.max(1, Math.min(60, Number(/** @type {HTMLInputElement} */ (pop.querySelector('input[type=number]')).value) || el.timerMinutes));
   el.timerMinutes = mins;
   const ghost = /** @type {HTMLInputElement} */ (pop.querySelector('input[name=tghost]')).checked;
   el.timerGhost = ghost;
   el.closeTimerPop();
   if (ghost) await el.op({type: 'round.ghost', seconds: Math.round(mins * 60)});
   else await el.op({type: 'timer.start', seconds: Math.round(mins * 60)});
  }
 });
 pop.addEventListener('change', e => {
  const inp = e.target instanceof HTMLInputElement ? e.target : null;
  if (inp?.name === 'tghost') el.timerGhost = inp.checked;
  if (inp?.type === 'number') el.timerMinutes = Math.max(1, Math.min(60, Number(inp.value) || 3));
 });
 setTimeout(() => document.addEventListener('pointerdown', el.closeTimerPop, {once: true}), 0);
}
