// Popover och statuspiller för modellkontroller (=ASSERT / =KONTROLL) i Concept | Ark.
// Genererar rena HTML-strängar utan direkt DOM-injektion.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml} from '../../suite/tokens.mjs';

/**
 * Renderar kompakt statuspiller i formelfältet när minst en kontroll finns på arket.
 * @param {{ total?: number, passed?: number, failed?: number } | null} summary
 * @param {boolean} [open]
 * @returns {string}
 */
export function renderAssertPillHtml(summary, open = false) {
 const total = Number(summary?.total) || 0;
 if (total <= 0) return '';
 const failed = Number(summary?.failed) || 0;
 const cls = failed > 0 ? 'a-assert-pill is-fail' : 'a-assert-pill is-pass';
 const text = failed > 0 ? `${failed} ${failed === 1 ? 'bruten kontroll' : 'brutna kontroller'}` : `${total}/${total} kontroller`;
 return `<button type="button" class="${cls}${open ? ' on' : ''}" data-action="assert-pop" title="Visa modellkontroller (=KONTROLL / =ASSERT)">${iconSvg(failed > 0 ? 'alert' : 'check', {size: 12})}<span>${escHtml(text)}</span></button>`;
}

/**
 * Renderar popover med lista över samtliga =ASSERT / =KONTROLL-celler och snabb infogning.
 * @param {{ summary?: { total?: number, passed?: number, failed?: number, items?: any[] } | null, canEdit?: boolean }} [opts]
 * @returns {string}
 */
export function renderAssertPopoverHtml({summary = null, canEdit = false} = {}) {
 const items = Array.isArray(summary?.items) ? summary.items : [];
 const total = Number(summary?.total) || items.length;
 const passed = Number(summary?.passed) || 0;
 const failed = Number(summary?.failed) || 0;

 const rowsHtml = items.length
  ? items
     .map(
      it => `<button type="button" class="a-assert-row${it.passed ? ' is-pass' : ' is-fail'}" data-assert-jump-sheet="${escHtml(it.sheetId)}" data-assert-jump-key="${escHtml(it.key)}" title="${escHtml(it.raw)}">
       <span class="a-assert-ico">${iconSvg(it.passed ? 'check' : 'x', {size: 12})}</span>
       <span class="a-assert-meta">
        <strong>${escHtml(it.label || it.key)}</strong>
        <small>${escHtml(it.passed ? it.okLabel : it.message)}</small>
       </span>
       <span class="a-assert-key">${escHtml(it.key)}</span>
      </button>`
     )
     .join('')
  : '<div class="a-xray-empty">Inga modellkontroller ännu. Lägg till =KONTROLL(villkor; "felmeddelande") för att verifiera nyckeltal automatiskt.</div>';

 return `<div class="a-assert-pop" data-assert-pop role="dialog" aria-label="Modellkontroller">
  <div class="a-color-sec-head">
   <span>Modellkontroller (=KONTROLL)</span>
   <span style="font-size:10.5px;opacity:.85">${total ? `${passed}/${total} OK${failed ? ` · ${failed} bruten` : ''}` : '0 st'}</span>
  </div>
  <div class="a-assert-list">${rowsHtml}</div>
  ${
   canEdit
    ? `<div class="a-assert-foot">
     <button type="button" class="a-fx-chip" data-assert-quick-add>+ Infoga =KONTROLL vid vald cell</button>
    </div>`
    : ''
  }
 </div>`;
}

/**
 * Kopplar klickhändelser inuti modellkontroll-popoveren.
 * @param {{ popEl?: HTMLElement | null, onJumpCell?: (sheetId: string, key: string) => void, onQuickAdd?: () => void }} [opts]
 */
export function wireAssertPopover({popEl, onJumpCell, onQuickAdd} = {}) {
 if (!popEl) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());
 popEl.querySelectorAll('[data-assert-jump-key]').forEach(btn => {
  btn.addEventListener('click', () => {
   const sid = btn.getAttribute('data-assert-jump-sheet') || '';
   const key = btn.getAttribute('data-assert-jump-key') || '';
   if (key) onJumpCell?.(sid, key);
  });
 });
 popEl.querySelector('[data-assert-quick-add]')?.addEventListener('click', () => onQuickAdd?.());
}
