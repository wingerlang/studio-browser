// Vy- och modalrendering (rena HTML-strängar, 0 .innerHTML) för Concept | Notes.

import {describeLayerBadge} from '../../core/layerSecurity.mjs';
import {formatQrHostHint, renderUnifiedQrCardHtml} from '../../suite/share.mjs';
import {
 describeSaveState,
 escHtml,
 formatTimerMs,
 getStudioTheme,
 getThemePalette,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 renderWatermarkMarkup,
 SUITE_THEMES,
 toolFullName,
 toolShortName
} from '../../suite/tokens.mjs';
import {canAddNotes, canEditNotes, getChecklistProgress, getNotesPermissions} from '../model.mjs';
import {humanizeNotesText, notesToHtml, notesToMarkdown} from '../report.mjs';
import {renderNotesBlockHtml, resolveNotesQrBlockInfo} from './renderBlocks.mjs';

const safeCell = v => (v === null || v === undefined ? '' : String(v));

export const PIN_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="n-pin-body" d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;

export function renderNotesShellHtml(el, {theme, surface, customSurface, viewMode, allPages, allTags, filteredPages}) {
 const themeDef = getStudioTheme(theme);
 const wmHtml = renderWatermarkMarkup(el.doc.watermark);
 const timerActive = el.doc.timer?.endsAt && el.doc.timer.endsAt > Date.now();
 const saveUi = describeSaveState(el.saveState);

 return `
    ${customSurface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme)}
    ${wmHtml ? `<div class="suite-watermark">${wmHtml}</div>` : ''}
    <header class="n-topbar">
     <div class="n-brand-group">
      <span class="n-brand">${escHtml(toolFullName('notes'))}</span>
      <input class="n-title-input" type="text" value="${escHtml(el.doc.title)}" aria-label="Titel" ${canEditNotes(el.doc, el.me) ? '' : 'readonly'}>
      <span class="suite-timer n-timer-chip" style="display:${timerActive ? 'inline-flex' : 'none'}">${timerActive ? `⏱ ${formatTimerMs(el.doc.timer.endsAt - Date.now())}` : ''}</span>
     </div>
     <div class="n-actions">
      <div class="n-seg" role="tablist" aria-label="Vyläge">
       <button type="button" data-view="keep" class="${viewMode === 'keep' ? 'on' : ''}">Snabbkort</button>
       <button type="button" data-view="notebook" class="${viewMode === 'notebook' ? 'on' : ''}">Anteckningsbok</button>
      </div>
      <span class="suite-history-group" role="group" aria-label="Historik">
       <button type="button" class="suite-history-btn" data-action="undo" ${el.history?.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button>
       <button type="button" class="suite-history-btn" data-action="redo" ${el.history?.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button>
      </span>
      <button type="button" class="suite-save-btn" data-action="save" data-save-state="${escHtml(el.saveState || 'saved')}" title="${escHtml(saveUi.title)}">💾 <span>${escHtml(saveUi.label)}</span></button>
      <button type="button" class="n-btn" data-action="finder" title="Infoga från andra flikar, filer, bilder eller datakällor (Ctrl+K)">+ Infoga</button>
      <button type="button" class="n-btn" data-action="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
      <button type="button" class="n-btn" data-action="qr" title="QR-kod och deltagarlänk">QR</button>
      <button type="button" class="n-btn" data-action="send-menu" title="Skicka till annan flik">Skicka ↗</button>
      <div class="suite-theme-wrap">
       <button type="button" class="n-btn ${el.themePopOpen ? 'primary' : ''}" data-action="theme-pop" aria-haspopup="menu" aria-expanded="${el.themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${escHtml(themeDef.shortLabel)}</button>
       ${el.themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-notes-theme-opt'})}</div>` : ''}
      </div>
      <button type="button" class="n-btn" data-action="paste-data">📋 Klistra in data</button>
      ${canEditNotes(el.doc, el.me) ? '<button type="button" class="n-btn" data-action="link-people" title="Skanna och länka personnamn till kollegor">👤 Länka personer</button>' : ''}
      <button type="button" class="n-btn" data-action="report">📄 Rapport</button>
      ${el.isAdmin ? '<button type="button" class="n-btn" data-action="facilitate">⚙️ Facilitera</button>' : ''}
     </div>
    </header>

   <div class="n-subbar">
    <input class="n-search" type="search" placeholder="Sök anteckningar, taggar eller tabeller…" value="${escHtml(el.searchQuery)}" aria-label="Sök anteckningar">
    <div class="n-tag-chips">
     <button type="button" class="n-chip ${el.activeTag === '' ? 'on' : ''}" data-tag="">Alla (${allPages.length})</button>
     ${allTags.map(t => `<button type="button" class="n-chip ${el.activeTag === t ? 'on' : ''}" data-tag="${escHtml(t)}">#${escHtml(t)}</button>`).join('')}
    </div>
   </div>

   <main class="n-main">
    ${viewMode === 'keep' ? renderKeepViewHtml(el, filteredPages) : renderNotebookViewHtml(el, filteredPages)}
   </main>
   <div class="n-bulk-wrap" hidden></div>
   ${renderNotesModalHtml(el)}
   ${el.toastMsg ? `<div class="n-toast">${escHtml(el.toastMsg)}</div>` : ''}
  `;
}

export function renderKeepViewHtml(el, pages) {
 const sections = Object.values(el.doc.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
 const activeSec = el.activeKeepSectionId && el.doc.sections?.[el.activeKeepSectionId] ? el.activeKeepSectionId : '';
 const scopedPages = activeSec ? pages.filter(p => p.sectionId === activeSec) : pages;
 const pinned = scopedPages.filter(p => p.pinned);
 const others = scopedPages.filter(p => !p.pinned);
 const canAdd = canAddNotes(el.doc, el.me);

 return `
   <div class="n-keep-wrap">
    ${
     sections.length > 0
      ? `
     <div class="n-keep-sec-bar" role="tablist" aria-label="Sektioner">
      <button type="button" class="n-chip ${activeSec === '' ? 'on' : ''}" data-keep-sec="">Alla sektioner (${pages.length})</button>
      ${sections
       .map(sec => {
        const cnt = pages.filter(p => p.sectionId === sec.id).length;
        return `<button type="button" class="n-chip ${activeSec === sec.id ? 'on' : ''}" data-keep-sec="${escHtml(sec.id)}"><span class="n-sec-dot" style="display:inline-block;margin-right:5px;background:${escHtml(sec.color || '#a5d8ff')}"></span>${escHtml(sec.title)} (${cnt})</button>`;
       })
       .join('')}
      ${canAdd ? '<button type="button" class="n-chip" data-action="add-section" title="Skapa ny sektion">+ Ny sektion</button>' : ''}
     </div>
    `
      : ''
    }
    ${
     canAdd
      ? `
     <form class="n-quick-capture" data-quick-form style="--note-color:${escHtml(el.quickColor)}">
      <input class="n-quick-title" name="title" type="text" placeholder="Titel (valfritt)">
      <div class="n-quick-input" data-quick-body contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Skriv en snabb anteckning… (/img för bildbank, @ för person, + checklista, * punktlista, eller klistra in bild)"></div>
      ${
       el.quickImages.length > 0
        ? `<div class="n-quick-images" style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px">
         ${el.quickImages
          .map(
           (img, i) => `
          <div style="position:relative;display:inline-flex;align-items:center;border:1px solid var(--border);border-radius:2px;overflow:hidden;background:var(--surface)">
           <img class="n-quick-img" src="${escHtml(img.url)}" alt="${escHtml(img.title || 'Bild')}" style="width:54px;height:42px;object-fit:cover;display:block;cursor:zoom-in">
           <button type="button" data-qimg-rm="${i}" title="Ta bort bild" style="position:absolute;top:1px;right:1px;border:0;background:rgba(15,23,42,.82);color:#fff;width:16px;height:16px;font-size:11px;line-height:1;cursor:pointer;border-radius:2px">×</button>
          </div>
         `
          )
          .join('')}
        </div>`
        : ''
      }
      <div class="n-quick-footer">
       <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <input type="text" name="tags" placeholder="Taggar (t.ex. idé, beslut)" style="background:var(--surface);border:1px solid var(--border);border-radius:2px;color:var(--text);padding:4px 8px;font-size:11.5px;width:170px">
        <button type="button" class="n-btn" data-qimg-pick title="Lägg till eller ladda upp bild (/img)" style="padding:4px 8px;font-size:11.5px">🖼 Bild</button>
        <input type="file" accept="image/*" data-qimg-file hidden>
        <div class="suite-swatches">
         ${getThemePalette(el.activeThemeId())
          .slice(0, 6)
          .map(
           c =>
            `<button type="button" class="suite-swatch ${c.hex === el.quickColor ? 'on' : ''}" data-qcolor="${c.hex}" style="background:${c.hex}" title="${c.label}"></button>`
          )
          .join('')}
        </div>
       </div>
       <button type="submit" class="n-btn primary" title="Skapa kort (Ctrl+Enter)">+ Skapa kort</button>
      </div>
     </form>
    `
      : ''
    }

    ${pinned.length > 0 ? `<div class="n-keep-section-label"><span class="n-pin-ico">${PIN_SVG}</span><span>Fästa kort</span></div><div class="n-keep-grid">${pinned.map(p => renderKeepCardHtml(el, p)).join('')}</div>` : ''}
    ${others.length > 0 ? `${pinned.length > 0 ? '<div class="n-keep-section-label">Anteckningar</div>' : ''}<div class="n-keep-grid">${others.map(p => renderKeepCardHtml(el, p)).join('')}</div>` : ''}
    ${scopedPages.length === 0 ? `<div style="text-align:center;color:var(--muted);padding:40px">Inga anteckningar matchar filtret ännu. Skriv ovan för att börja!</div>` : ''}
   </div>
  `;
}

export function renderKeepCardPreviewHtml(el, page, editable) {
 return (page.blocks || [])
  .slice(0, 4)
  .map(b => {
   const liveTag = b.liveRef ? '<span class="n-card-live-badge" title="⚡ Live-länkad">⚡ LIVE</span>' : '';
   if (b.kind === 'heading') {
    const txtHtml = el.renderRichNotesHtml(b.text);
    return `<div data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(page.id)}" style="font-weight:800;margin-bottom:3px">${liveTag}${txtHtml}</div>`;
   }
   if (b.kind === 'paragraph') {
    const txtHtml = safeCell(b.text) ? el.renderRichNotesHtml(b.text) : b.liveRef ? '<span style="opacity:0.5">—</span>' : '';
    return `<div data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(page.id)}" style="white-space:pre-wrap;margin-bottom:4px">${b.liveRef ? `<div class="n-card-live-val">${liveTag}<span>${txtHtml}</span></div>` : txtHtml}</div>`;
   }
   if (b.kind === 'image' && b.imageUrl) {
    return `<div class="n-card-img-wrap" data-stop-card><img class="n-card-img" src="${escHtml(b.imageUrl)}" alt="${escHtml(b.text || 'Bild')}" style="max-width:100%;max-height:96px;object-fit:cover;border-radius:2px;display:block;cursor:zoom-in"><button type="button" class="n-obj-copy-btn n-card-img-copy" data-copy-img-url="${escHtml(b.imageUrl)}" data-copy-img-title="${escHtml(b.text || page.title || 'Bild')}" data-stop-card title="Kopiera bild">⧉</button></div>`;
   }
   if (b.kind === 'checklist') {
    return (b.items || [])
     .slice(0, 4)
     .map(
      it => `
      <label class="n-card-chk ${it.done ? 'done' : ''}" data-stop-card>
       <input type="checkbox" ${it.done ? 'checked' : ''} ${editable ? '' : 'disabled'} data-chk-page="${escHtml(page.id)}" data-chk-block="${escHtml(b.id)}" data-chk-id="${escHtml(it.id)}">
       <span>${el.renderRichNotesHtml(it.text)}</span>
      </label>
     `
     )
     .join('');
   }
   if (b.kind === 'bullets') {
    return (b.items || [])
     .slice(0, 4)
     .map(
      it => `
      <div class="n-card-bul">
       <span class="n-bul-dot" aria-hidden="true">•</span>
       <span>${el.renderRichNotesHtml(it.text)}</span>
      </div>
     `
     )
     .join('');
   }
   if (b.kind === 'table' || b.kind === 'data_source') {
    if (b.liveRef) {
     const headers = (b.headers || []).slice(0, 4);
     const rows = (b.rows || []).slice(0, 4);
     const srcLabel = [toolShortName(b.liveRef.sourceTool) || b.liveRef.sourceTool, b.liveRef.sourceTitle].filter(Boolean).join(' · ');
     return `
       <div class="n-card-live-table" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(page.id)}">
        <div class="n-card-live-table-head"><span class="n-card-live-badge">⚡ LIVE</span><span>${escHtml(srcLabel || 'Tabell')}</span></div>
        ${
         headers.length > 0
          ? `<table><thead><tr>${headers.map(h => `<th>${escHtml(humanizeNotesText(safeCell(h)))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${headers.map((_, ci) => `<td>${escHtml(humanizeNotesText(safeCell(r?.[ci])))}</td>`).join('')}</tr>`).join('')}</tbody></table>`
          : '<div style="font-size:11px;opacity:0.65">Tom tabell</div>'
        }
       </div>
      `;
    }
    return `<div style="font-size:11.5px;opacity:0.8">📊 Tabell (${(b.rows || []).length} rader × ${(b.headers || []).length} kol)</div>`;
   }
   if (b.kind === 'embed') {
    return `<div style="font-size:11.5px;opacity:0.8">🧩 Inbäddad ${escHtml(b.embedTool)}</div>`;
   }
   if (b.kind === 'qr') {
    const qr = resolveNotesQrBlockInfo(el, b);
    return `<div class="n-card-qr-wrap" data-stop-card>${renderUnifiedQrCardHtml({joinUrl: qr.qrUrl, code: qr.qrCode, label: qr.label, hostHint: formatQrHostHint(qr.qrUrl), size: 108, compact: true})}</div>`;
   }
   return '';
  })
  .join('');
}

export function renderKeepCardHtml(el, page) {
 const prog = getChecklistProgress(page);
 const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
 const editable = canEditNotes(el.doc, el.me, page);
 const hasLive = (page.blocks || []).some(b => Boolean(b.liveRef));
 const previewHtml = renderKeepCardPreviewHtml(el, page, editable);

 return `
   <article class="n-card${el.selectedIds.has(page.id) ? ' selected' : ''}${hasLive ? ' has-live' : ''}" draggable="true" data-card-id="${escHtml(page.id)}" style="--note-color:${escHtml(page.color || '#fff3a8')}">
    <div class="n-card-head">
     <h4 class="n-card-title">${escHtml(page.title)}</h4>
     <div class="n-card-head-acts">
      ${hasLive ? '<span class="n-card-live-badge" title="Innehåller live-länkat block">⚡ LIVE</span>' : ''}
      <button type="button" class="n-obj-copy-btn" data-copy-card="${escHtml(page.id)}" title="Kopiera anteckning (till Urklippshistorik)" data-stop-card>⧉</button>
      <button type="button" class="n-card-pin ${page.pinned ? 'on' : ''}" data-pin="${escHtml(page.id)}" title="${page.pinned ? 'Lossa kort' : 'Fäst överst'}" aria-pressed="${page.pinned ? 'true' : 'false'}" data-stop-card>${PIN_SVG}</button>
     </div>
    </div>
    ${
     prog.total > 0
      ? `
     <div class="n-progress">
      <div class="n-progress-bar"><div class="n-progress-fill" style="width:${pct}%"></div></div>
      <span>${prog.done}/${prog.total} klara</span>
     </div>
    `
      : ''
    }
    <div class="n-card-preview">${previewHtml || '<span style="opacity:0.55">Tom anteckning…</span>'}</div>
    ${(page.tags || []).length > 0 ? `<div class="n-card-tags">${page.tags.map(t => `<span class="n-card-tag">#${escHtml(t)}</span>`).join('')}</div>` : ''}
    <div class="n-card-foot" data-stop-card>
     <div style="display:flex;gap:4px">
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="deck" title="Skicka till Deck">→ Deck</button>
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="whiteboard" title="Skicka till Board">→ Board</button>
      <button type="button" class="n-card-mini-btn" data-send-page="${escHtml(page.id)}" data-target="mindmap" title="Skicka till Mind">→ Mind</button>
     </div>
     <button type="button" class="n-card-mini-btn" data-open-notebook="${escHtml(page.id)}" title="Öppna i block-editor">Öppna</button>
    </div>
   </article>
  `;
}

export function renderNotebookViewHtml(el, filteredPages) {
 const sections = Object.values(el.doc.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
 const activeSecId = el.doc.sections?.[el.doc.activeSectionId] ? el.doc.activeSectionId : sections[0]?.id;
 const secPages = filteredPages.filter(p => !activeSecId || p.sectionId === activeSecId);
 const activePage = el.doc.pages?.[el.doc.activePageId] || secPages[0] || filteredPages[0] || null;
 const canAdd = canAddNotes(el.doc, el.me);
 const canEditSec = canEditNotes(el.doc, el.me);
 const editable = activePage ? canEditNotes(el.doc, el.me, activePage) : false;

 return `
   <aside class="n-sidebar">
    <div class="n-sec-hdr">
     <span>Sektioner</span>
     ${canAdd ? '<button type="button" class="n-btn" style="padding:2px 7px;font-size:11px" data-action="add-section" title="Skapa ny sektion">+ Ny</button>' : ''}
    </div>
    <div class="n-sec-list">
     ${sections
      .map(s => {
       const count = filteredPages.filter(p => p.sectionId === s.id).length;
       const isRenaming = el.editingSectionId === s.id;
       if (isRenaming) {
        return `
       <div class="n-sec-row on">
        <span class="n-sec-dot" style="background:${escHtml(s.color || '#a5d8ff')}"></span>
        <input type="text" class="n-sec-rename-input" value="${escHtml(s.title)}" data-rename-sec-input="${escHtml(s.id)}" aria-label="Byt namn på sektion" data-no-ref-picker>
       </div>
      `;
       }
       return `
      <div class="n-sec-row ${s.id === activeSecId ? 'on' : ''}">
       <button type="button" class="n-nav-item ${s.id === activeSecId ? 'on' : ''}" data-select-sec="${escHtml(s.id)}" style="flex:1;min-width:0">
        <span style="display:flex;align-items:center;gap:7px;min-width:0"><span class="n-sec-dot" style="background:${escHtml(s.color || '#a5d8ff')}"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(s.title)}</span></span>
        <span class="n-sec-count">${count}</span>
       </button>
       ${
        canEditSec
         ? `<span class="n-sec-actions">
          <button type="button" class="n-sec-act-btn" data-rename-sec="${escHtml(s.id)}" title="Byt namn på sektion">✎</button>
          ${el.isAdmin && sections.length > 1 ? `<button type="button" class="n-sec-act-btn danger" data-delete-sec="${escHtml(s.id)}" title="Ta bort sektion (sidor flyttas)">×</button>` : ''}
         </span>`
         : ''
       }
      </div>
     `;
      })
      .join('')}
    </div>

    <div class="n-sec-hdr" style="margin-top:8px">
     <span>Sidor</span>
     ${canAdd ? '<button type="button" class="n-btn" style="padding:2px 7px;font-size:11px" data-action="add-page">+</button>' : ''}
    </div>
    <div class="n-page-list">
     ${secPages
      .map(
       p => `
      <button type="button" class="n-nav-item ${activePage?.id === p.id ? 'on' : ''}" data-select-page="${escHtml(p.id)}">
       <span class="n-nav-label">${p.pinned ? `<span class="n-pin-ico">${PIN_SVG}</span>` : ''}${escHtml(p.title)}</span>
      </button>
     `
      )
      .join('')}
    </div>
   </aside>

   <section class="n-editor-wrap">
    <div class="n-compact-nav">
     <select data-compact-page aria-label="Välj sida">
      ${Object.values(el.doc.pages || {})
       .filter(p => !p.archived)
       .map(
        p =>
         `<option value="${escHtml(p.id)}" ${activePage?.id === p.id ? 'selected' : ''}>${escHtml(el.doc.sections?.[p.sectionId]?.title || 'Sektion')} / ${escHtml(p.title)}</option>`
       )
       .join('')}
     </select>
     ${canAdd ? '<button type="button" class="n-btn" data-action="add-page" title="Ny sida">+ Sida</button>' : ''}
    </div>
    ${activePage ? renderPageEditorHtml(el, activePage, editable) : `<div style="color:var(--muted);padding:32px">Välj eller skapa en sida till vänster.</div>`}
   </section>
  `;
}

export function renderPageEditorHtml(el, page, editable) {
 const sections = Object.values(el.doc.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
 return `
   <div class="n-editor n-editor-colored" style="--note-color:${escHtml(page.color || '#fff3a8')}">
    <div class="n-page-header">
     <div class="n-page-title-row">
      <input class="n-page-title" type="text" value="${escHtml(page.title)}" data-page-title="${escHtml(page.id)}" ${editable ? '' : 'readonly'}>
      <button type="button" class="n-card-pin ${page.pinned ? 'on' : ''}" data-pin="${escHtml(page.id)}" title="${page.pinned ? 'Lossa kort' : 'Fäst överst'}" aria-pressed="${page.pinned ? 'true' : 'false'}">${PIN_SVG}</button>
     </div>
     <div class="n-page-meta">
      ${
       sections.length > 0 && editable
        ? `<select data-page-section="${escHtml(page.id)}" aria-label="Sektion för sida" style="background:var(--surface);border:1px solid var(--border);border-radius:999px;color:var(--text);padding:3px 9px;font-size:11px">
          ${sections.map(sec => `<option value="${escHtml(sec.id)}" ${page.sectionId === sec.id ? 'selected' : ''}>📂 ${escHtml(sec.title)}</option>`).join('')}
         </select>`
        : ''
      }
      <div class="suite-swatches">
       ${getThemePalette(el.activeThemeId())
        .slice(0, 7)
        .map(
         c =>
          `<button type="button" class="suite-swatch ${page.color === c.hex ? 'on' : ''}" data-page-color="${escHtml(page.id)}" data-hex="${c.hex}" style="background:${c.hex}" title="${c.label}"></button>`
        )
        .join('')}
      </div>
      ${(page.tags || []).map(t => `<span class="n-chip on" style="font-size:11px">#${escHtml(t)} ${editable ? `<span data-rm-tag="${escHtml(t)}" data-page-id="${escHtml(page.id)}" style="margin-left:4px;cursor:pointer">×</span>` : ''}</span>`).join('')}
      ${editable ? `<input type="text" placeholder="+ #tagg" data-add-tag="${escHtml(page.id)}" style="background:var(--surface);border:1px solid var(--border);border-radius:999px;color:var(--text);padding:3px 9px;font-size:11px;width:85px">` : ''}
      <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap">
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="deck">→ Deck (slides)</button>
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="whiteboard">→ Board (lappar)</button>
       <button type="button" class="n-btn" data-send-page="${escHtml(page.id)}" data-target="mindmap">→ Mind (grenar)</button>
      </div>
     </div>
    </div>

    ${(page.blocks || []).map(b => el.renderBlock(page.id, b, editable)).join('')}

    ${
     editable
      ? `
     <div class="n-add-block-bar">
      <button type="button" class="n-btn" data-add-blk="heading" data-page-id="${escHtml(page.id)}">+ Rubrik</button>
      <button type="button" class="n-btn" data-add-blk="paragraph" data-page-id="${escHtml(page.id)}">+ Text</button>
      <button type="button" class="n-btn" data-add-blk="checklist" data-page-id="${escHtml(page.id)}">+ Checklista</button>
      <button type="button" class="n-btn" data-add-blk="bullets" data-page-id="${escHtml(page.id)}">• Punktlista</button>
      <button type="button" class="n-btn" data-add-blk="table" data-page-id="${escHtml(page.id)}">+ Tabell</button>
      <button type="button" class="n-btn" data-add-blk="data_source" data-page-id="${escHtml(page.id)}">+ Live Datakälla</button>
      <button type="button" class="n-btn" data-add-blk="qr" data-page-id="${escHtml(page.id)}">+ QR-kod</button>
     </div>
    `
      : ''
    }
   </div>
  `;
}

export function renderNotesModalHtml(el) {
 if (!el.modalKind) return '';
 if (el.modalKind === 'paste-data') {
  const activePage = el.doc.pages?.[el.doc.activePageId];
  const hasActivePage = el.doc.viewMode === 'notebook' && Boolean(activePage);
  return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>📋 Klistra in CSV, JSON, Markdown-tabell eller checklista</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-field">
       <label>Klistra in rådata nedan så skapas en redigerbar tabell eller checklista:</label>
       <textarea id="n-paste-input" rows="7" placeholder="Namn, Roll, Status&#10;Anna, Designer, Klar&#10;Erik, Utvecklare, Pågår"></textarea>
      </div>
      ${
       hasActivePage
        ? `<label class="n-field-inline" style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:10px;cursor:pointer"><input type="checkbox" id="n-paste-into-active" checked> Infoga i aktiv sida (<strong>${escHtml(activePage.title)}</strong>) även om tabell redan finns</label>`
        : ''
      }
      <div style="display:flex;gap:8px;justify-content:flex-end">
       <button type="button" class="n-btn" data-import-as="checklist">Skapa som Checklista</button>
       <button type="button" class="n-btn primary" data-import-as="table">Skapa som Tabell</button>
      </div>
     </div>
    </div>
   `;
 }
 if (el.modalKind === 'facilitate') {
  const perms = getNotesPermissions(el.doc);
  const currentTheme = el.activeThemeId();
  const wm = el.doc.watermark || {preset: 'none', text: ''};
  return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>⚙️ Facilitera ${escHtml(toolFullName('notes'))}</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-field">
       <label>Deltagarbehörighet</label>
       <select id="n-fac-perm">
        <option value="collab" ${perms.editMode === 'collab' ? 'selected' : ''}>Live-samarbete (alla redigerar)</option>
        <option value="add_only" ${perms.editMode === 'add_only' ? 'selected' : ''}>Alla lägger till egna kort</option>
        <option value="admin" ${perms.editMode === 'admin' ? 'selected' : ''}>Endast facilitator redigerar</option>
       </select>
      </div>
      <div class="n-field">
       <label>Tema</label>
       <select id="n-fac-theme">
        ${SUITE_THEMES.map(t => `<option value="${t.id}" ${currentTheme === t.id ? 'selected' : ''}>${escHtml(t.label)}</option>`).join('')}
       </select>
      </div>
      <div class="n-field">
       <label>Vattenmärke</label>
       <select id="n-fac-wm-preset">
        <option value="none" ${wm.preset === 'none' ? 'selected' : ''}>Inget</option>
        <option value="consid" ${wm.preset === 'consid' ? 'selected' : ''}>Consid-logotyp</option>
        <option value="text" ${wm.preset === 'text' ? 'selected' : ''}>Valfri text</option>
       </select>
       <input id="n-fac-wm-text" type="text" placeholder="Vattenmärkestext…" value="${escHtml(wm.text || '')}">
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
       <span style="font-size:12px">Timer:</span>
       <button type="button" class="n-btn" data-timer-min="3">3 min</button>
       <button type="button" class="n-btn" data-timer-min="5">5 min</button>
       <button type="button" class="n-btn" data-timer-min="10">10 min</button>
       <button type="button" class="n-btn" data-timer-min="0">Stoppa</button>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn primary" data-save-fac>Spara inställningar</button>
      </div>
     </div>
    </div>
   `;
 }
 if (el.modalKind === 'report') {
  const content = el.reportTab === 'md' ? notesToMarkdown(el.doc) : notesToHtml(el.doc);
  return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>📄 Rapport & Export</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <div class="n-seg">
       <button type="button" class="${el.reportTab === 'html' ? 'on' : ''}" data-rep-tab="html">HTML</button>
       <button type="button" class="${el.reportTab === 'md' ? 'on' : ''}" data-rep-tab="md">Markdown</button>
      </div>
      <textarea rows="10" readonly style="background:var(--surface-strong,rgba(255,255,255,0.06));color:var(--text,#f8fafc);border:1px solid var(--border,rgba(255,255,255,0.16));border-radius:8px;padding:10px;font-size:12px">${escHtml(content)}</textarea>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn primary" data-copy-report>Kopiera</button>
      </div>
     </div>
    </div>
   `;
 }
 if (el.modalKind === 'send-target') {
  const target = el.pendingTransfer?.targetTool || 'deck';
  return `
    <div class="n-modal-backdrop" data-close-modal>
     <div class="n-modal" data-stop-modal>
      <div class="n-modal-head"><h3>Skicka till ${escHtml(target)}</h3><button type="button" class="n-btn" data-close-modal>Stäng</button></div>
      <p style="margin:0;font-size:13px;color:var(--muted,#cbd5e1)">Öppna i <strong>${escHtml(toolFullName('studio'))}</strong> för direkt dra-och-släpp mellan flikar, eller klistra in mål-rummets ID nedan:</p>
      <div class="n-field">
       <label>Mål-rummets ID (t.ex. d_... eller b_...)</label>
       <input id="n-target-room" type="text" placeholder="Klistra in rums-ID">
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
       <button type="button" class="n-btn" data-copy-transfer>Kopiera som JSON</button>
       <button type="button" class="n-btn primary" data-post-transfer>Infoga i rum</button>
      </div>
     </div>
    </div>
   `;
 }
 return '';
}
