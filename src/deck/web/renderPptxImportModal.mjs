// Interaktiv PowerPoint-importmodal för Concept | Deck (ärvd PowerPoint-layout eller Deck-tema, 0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {
 PPTX_FIDELITY_DESCS,
 PPTX_FIDELITY_LABELS,
 PPTX_FIDELITY_MODES,
 PPTX_IMPORT_MODES,
 PPTX_IMPORT_MODE_DESCS,
 PPTX_IMPORT_MODE_LABELS,
 summarizePptxDraft
} from '../pptxImportPlanner.mjs';

const esc = escHtml;

/** Renderar enskilda val för fokuserad slide i den interaktiva PPTX-importen. */
export function renderPptxSlideInspectorHtml(item, fidelity = 'preserve') {
 if (!item) return '<p class="deck-empty-hint">Välj en slide till vänster för att välja enskilda delar.</p>';
 const preserve = fidelity !== 'deck-theme' && item.hasCanvasLayout && Array.isArray(item.canvasBlocks) && item.canvasBlocks.length > 0;
 return `
   <div class="deck-row" style="justify-content:space-between">
    <strong>Slide ${item.index + 1}: ${esc(item.title)}</strong>
    <span class="deck-pill">${preserve ? `${item.canvasBlocks.length} boxar/texter` : `${item.bullets.length} punkter`} · ${item.images.length} bilder</span>
   </div>
   <div class="deck-pptx-parts">
    ${
     item.bgColor || item.bgImage
      ? `<label class="deck-pptx-part">
          <input type="checkbox" data-pptx-part="bg" ${item.includeBackground !== false ? 'checked' : ''}>
          ${item.bgImage ? `<img class="deck-pptx-part-thumb" src="${esc(item.bgImage)}" alt="">` : `<span class="deck-pptx-swatch" style="background:${esc(item.bgColor)}"></span>`}
          <span><strong>Bakgrund:</strong> ${item.bgImage ? 'Bildbakgrund från PowerPoint' : esc(item.bgColor)}</span>
         </label>`
      : ''
    }
    ${
     preserve
      ? item.canvasBlocks
         .map((b, idx) => {
          const preview = String(b.text || '')
           .replace(/\*\*|\*/g, '')
           .replace(/\s+/g, ' ')
           .trim();
          return `<label class="deck-pptx-part">
           <input type="checkbox" data-pptx-block="${idx}" ${item.selectedBlocks?.[idx] !== false ? 'checked' : ''}>
           ${b.bg ? `<span class="deck-pptx-swatch" style="background:${esc(b.bg)}"></span>` : ''}
           <span class="deck-pptx-part-txt"><strong>${b.fontSize ? `${Math.round(b.fontSize)} pt` : 'Text'}:</strong> ${esc(preview.slice(0, 110))}${preview.length > 110 ? '…' : ''}</span>
          </label>`;
         })
         .join('')
      : `<label class="deck-pptx-part">
          <input type="checkbox" data-pptx-part="title" ${item.includeTitle !== false ? 'checked' : ''}>
          <span><strong>Rubrik:</strong> ${esc(item.title)}</span>
         </label>
         ${
          item.subtitle
           ? `<label class="deck-pptx-part">
               <input type="checkbox" data-pptx-part="subtitle" ${item.includeSubtitle ? 'checked' : ''}>
               <span><strong>Underrubrik:</strong> ${esc(item.subtitle)}</span>
              </label>`
           : ''
         }
         ${(item.bullets || [])
          .map(
           (b, idx) => `<label class="deck-pptx-part">
            <input type="checkbox" data-pptx-bullet="${idx}" ${item.selectedBullets?.[idx] !== false ? 'checked' : ''}>
            <span>• ${esc(b)}</span>
           </label>`
          )
          .join('')}`
    }
    ${(item.images || [])
     .map(
      (img, idx) => `<label class="deck-pptx-part">
       <input type="checkbox" data-pptx-img="${idx}" ${item.selectedImages?.[idx] !== false ? 'checked' : ''}>
       <img class="deck-pptx-part-thumb" src="${esc(img.imageUrl)}" alt="">
       <span>Bild ${idx + 1}${img.metaLabel ? ` (${esc(img.metaLabel)})` : ''}</span>
      </label>`
     )
     .join('')}
    ${
     item.notes
      ? `<label class="deck-pptx-part">
          <input type="checkbox" data-pptx-part="notes" ${item.includeNotes ? 'checked' : ''}>
          <span><strong>Talaranteckningar:</strong> ${esc(item.notes.slice(0, 140))}${item.notes.length > 140 ? '…' : ''}</span>
         </label>`
      : ''
    }
   </div>`;
}

/** Renderar hela modalen för interaktiv PPTX-import. */
export function renderPptxImportModalHtml(el) {
 const draft = el.pptxDraft;
 if (!draft) return '';
 const fidelity = draft.fidelity === 'deck-theme' ? 'deck-theme' : 'preserve';
 const summary = summarizePptxDraft(draft);
 const focusIdx = Math.max(0, Math.min(draft.slides.length - 1, Number(draft.focusIndex) || 0));
 const focusItem = draft.slides[focusIdx] || null;
 const needsConfirmReplace = draft.mode === 'replace-deck' && !el.isAdmin;
 return `<div class="deck-modal-bg"><div class="deck-modal deck-pptx-modal" role="dialog" aria-label="Interaktiv PowerPoint-import">
   <div class="deck-modal-head">
    <strong>📥 Importera från ${esc(draft.fileName)}</strong>
    <button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button>
   </div>
   <div class="deck-pptx-modes" role="group" aria-label="Importläge">
    ${PPTX_IMPORT_MODES.map(m => {
     const disabled = m === 'replace-deck' && !el.isAdmin;
     const active = draft.mode === m;
     return `<button type="button" class="deck-pptx-mode-card ${active ? 'is-active' : ''}" data-pptx-mode="${m}" ${disabled ? 'disabled title="Endast facilitator kan ersätta hela presentationen"' : ''}>
       <span class="deck-pptx-mode-title">${esc(PPTX_IMPORT_MODE_LABELS[m])}</span>
       <small class="deck-pptx-mode-desc">${esc(PPTX_IMPORT_MODE_DESCS[m] || '')}</small>
      </button>`;
    }).join('')}
   </div>
   <div class="deck-pptx-fidelity" role="group" aria-label="Utseende och layout">
    ${PPTX_FIDELITY_MODES.map(f => {
     const active = fidelity === f;
     return `<button type="button" class="deck-pptx-fidelity-btn ${active ? 'is-active' : ''}" data-pptx-fidelity="${f}" aria-pressed="${active ? 'true' : 'false'}">
       <strong>${esc(PPTX_FIDELITY_LABELS[f])}</strong>
       <small>${esc(PPTX_FIDELITY_DESCS[f])}</small>
      </button>`;
    }).join('')}
   </div>
   ${
    draft.warnings?.length
     ? `<p class="deck-pptx-warn">${esc(draft.warnings.slice(0, 2).join(' · '))}${draft.warnings.length > 2 ? ` (+${draft.warnings.length - 2} till)` : ''}</p>`
     : ''
   }
   <div class="deck-row" style="justify-content:space-between;align-items:center">
    <div class="deck-row">
     <button type="button" class="deck-btn sm" data-pptx-all="1">Markera alla (${draft.slides.length})</button>
     <button type="button" class="deck-btn sm" data-pptx-all="0">Avmarkera alla</button>
    </div>
    <span class="deck-pill">${summary.selectedSlides} av ${summary.totalSlides} slides valda · ${summary.bulletCount} punkter · ${summary.imageCount} bilder</span>
   </div>
   <div class="deck-pptx-split">
    <div class="deck-pptx-list">
     ${draft.slides
      .map(
       (s, i) => `<div class="deck-pptx-slide-row ${i === focusIdx ? 'is-focus' : ''}">
        <input type="checkbox" data-pptx-slide-check="${i}" ${s.selected ? 'checked' : ''} aria-label="Importera slide ${i + 1}">
        <button type="button" class="deck-pptx-slide-btn" data-pptx-focus="${i}">
         <span class="deck-pptx-num">${i + 1}</span>
         ${s.bgColor ? `<span class="deck-pptx-dot" style="background:${esc(s.bgColor)}"></span>` : ''}
         <strong>${esc(s.title)}</strong>
         <small>${fidelity === 'preserve' && s.canvasBlocks?.length ? `${s.canvasBlocks.length}b` : `${s.bullets.length}p`}${s.images.length ? ` · ${s.images.length}🖼` : ''}</small>
        </button>
       </div>`
      )
      .join('')}
    </div>
    <div class="deck-pptx-inspector" data-pptx-inspector>
     ${renderPptxSlideInspectorHtml(focusItem, fidelity)}
    </div>
   </div>
   <div class="deck-row" style="justify-content:flex-end;gap:10px;padding-top:4px">
    <button type="button" class="deck-btn" data-modal-close>Avbryt</button>
    <button type="button" class="deck-btn primary" data-pptx-commit ${summary.selectedSlides === 0 || needsConfirmReplace ? 'disabled' : ''}>${draft.mode === 'replace-deck' ? 'Ersätt hela presentationen' : draft.mode === 'replace-active' ? 'Ersätt aktiv slide' : draft.mode === 'merge-active' ? 'Komplettera aktiv slide' : `Importera ${summary.selectedSlides} slide(s)`}</button>
   </div>
  </div></div>`;
}
