// Popover-komponent för att välja hur flera celler ska slås ihop (smart merge) i Concept | Ark.
// Genererar rena HTML-strängar utan direkt DOM-injektion och kopplar händelser på popover-elementet.

import {escHtml} from '../../suite/tokens.mjs';

/**
 * Renderar HTML för smart cell-sammanslagning med kontextförslag och förhandsvisning.
 * @param {{ rangeRef: string, fullRangeRef?: string | null, populatedRangeRef?: string | null, scope?: 'populated' | 'full', analysis: { contextLabel: string, options: Array<{id: string, label: string, previewRaw: string, previewDisplay: string, recommended?: boolean}> } }} opts
 * @returns {string}
 */
export function renderMergePopoverHtml({rangeRef, fullRangeRef = null, populatedRangeRef = null, scope = 'full', analysis}) {
 const opts = Array.isArray(analysis?.options) ? analysis.options : [];
 const ctxLabel = analysis?.contextLabel || `${opts.length} val`;
 const scopeHtml =
  populatedRangeRef && fullRangeRef
   ? `<div class="a-merge-scope" role="group" aria-label="Omfattning för sammanslagning">
    <button type="button" class="a-merge-scope-btn${scope === 'populated' ? ' is-active' : ''}" data-merge-scope="populated" title="Slå bara ihop celler upp till sista värdet (${escHtml(populatedRangeRef)})">Rader med värde (${escHtml(populatedRangeRef)})</button>
    <button type="button" class="a-merge-scope-btn${scope === 'full' ? ' is-active' : ''}" data-merge-scope="full" title="Slå ihop hela det markerade området (${escHtml(fullRangeRef)})">Hela (${escHtml(fullRangeRef)})</button>
   </div>`
   : '';
 return `<div class="a-merge-pop" data-merge-pop role="dialog" aria-label="Välj hur cellerna ska slås ihop">
  <div class="a-color-sec-head">
   <span>⊟ Slå ihop ${escHtml(rangeRef)}</span>
   <span style="font-size:10px;opacity:.85">${escHtml(ctxLabel)}</span>
  </div>
  ${scopeHtml}
  <div class="a-merge-list">
   ${opts
    .map(o => {
     const compactPreview = String(o.previewDisplay ?? '')
      .replace(/\n/g, ' ↵ ')
      .trim();
     const shortPreview = compactPreview.length > 26 ? `${compactPreview.slice(0, 25)}…` : compactPreview;
     return `<button type="button" class="a-merge-opt${o.recommended ? ' is-rec' : ''}" data-merge-strategy="${escHtml(o.id)}" title="${escHtml(compactPreview || o.previewRaw)}">
      <span class="a-merge-opt-left">${o.recommended ? '<span class="a-merge-rec-badge">✦ Smart</span>' : ''}<span class="a-merge-opt-lbl">${escHtml(o.label)}</span></span>
      <span class="a-merge-preview">${escHtml(shortPreview)}</span>
     </button>`;
    })
    .join('')}
  </div>
  <div class="a-merge-custom">
   <input type="text" class="a-merge-sep-inp" data-merge-sep-input placeholder="Egen avgränsare, t.ex. · eller -" aria-label="Egen avgränsare">
   <button type="button" class="a-btn" data-merge-custom-go>Slå ihop</button>
  </div>
 </div>`;
}

/**
 * Kopplar klick- och tangentbordshändelser i sammanslagnings-popoveren.
 * @param {{ popEl?: HTMLElement | null, onSelectScope?: (scope: 'populated' | 'full') => void, onSelectStrategy?: (id: string) => void, onCustomSeparator?: (sep: string) => void, onClose?: () => void }} [opts]
 */
export function wireMergePopover({popEl, onSelectScope, onSelectStrategy, onCustomSeparator, onClose} = {}) {
 if (!popEl) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());

 popEl.querySelectorAll('[data-merge-scope]').forEach(btn => {
  btn.addEventListener('click', () => {
   const nextScope = btn.getAttribute('data-merge-scope');
   if (nextScope === 'populated' || nextScope === 'full') onSelectScope?.(nextScope);
  });
 });

 popEl.querySelectorAll('[data-merge-strategy]').forEach(btn => {
  btn.addEventListener('click', () => {
   const id = btn.getAttribute('data-merge-strategy');
   if (id) onSelectStrategy?.(id);
  });
 });

 const sepInput = /** @type {HTMLInputElement | null} */ (popEl.querySelector('[data-merge-sep-input]'));
 const runCustom = () => {
  const sep = sepInput ? sepInput.value : '';
  onCustomSeparator?.(sep);
 };

 popEl.querySelector('[data-merge-custom-go]')?.addEventListener('click', runCustom);
 sepInput?.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
   e.preventDefault();
   e.stopPropagation();
   runCustom();
  } else if (e.key === 'Escape') {
   e.preventDefault();
   e.stopPropagation();
   onClose?.();
  }
 });
}
