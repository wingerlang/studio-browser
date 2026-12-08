// Blockrendering (rena HTML-strängar, 0 .innerHTML) för Concept | Notes.

import {describeLayerBadge} from '../../core/layerSecurity.mjs';
import {renderItemMetaBadgesHtml} from '../../suite/itemMetaBar.mjs';
import {formatQrHostHint, renderUnifiedQrCardHtml, resolveShareInfo} from '../../suite/share.mjs';
import {escHtml, suiteName, toolShortName} from '../../suite/tokens.mjs';
import {humanizeNotesText} from '../report.mjs';

const safeCell = v => (v === null || v === undefined ? '' : String(v));

export function resolveNotesQrBlockInfo(el, b) {
 const fallback = resolveShareInfo({
  roomId: el.roomId,
  tool: 'notes',
  server: el.server,
  shareUrl: el.getAttribute?.('share-url') || '',
  code: el.getAttribute?.('room-code') || ''
 });
 const rawUrl = String(b?.qrUrl || '').trim();
 const isRoomLinked = !rawUrl || rawUrl === 'room';
 const qrUrl = isRoomLinked ? fallback.joinUrl : rawUrl;
 const qrCode = String(b?.qrCode || '').trim() || (isRoomLinked ? fallback.code : '');
 const label = String(b?.title || 'Skanna för att gå med').trim();
 return {qrUrl, qrCode, label, isRoomLinked};
}

const DS_SOURCE_LABELS = Object.freeze({
 c3_users: 'Kollegor',
 c3_rooms: 'Concept-rum',
 m365_groups: 'M365-grupper'
});

function buildTableSourcePickerHtml(el, pageId, block) {
 if (block.kind !== 'table' || block.liveRef || el._tablePickerBlockId !== block.id) return '';
 const ranges = Array.isArray(el._graphCatalog?.ranges) ? el._graphCatalog.ranges.filter(r => r && r.isTable) : [];
 const streams = Array.isArray(el._graphCatalog?.streams) ? el._graphCatalog.streams.filter(s => s && s.isTable) : [];
 const refItems = [...ranges.slice(0, 6), ...streams.slice(0, 4)];
 const dsList = Object.entries(DS_SOURCE_LABELS);
 return `<div class="n-tbl-source-picker" data-tbl-source-picker="${escHtml(block.id)}" data-page-id="${escHtml(pageId)}">
   <span class="n-tbl-pick-title">⊞ Infoga data i tabellen:</span>
   <div class="n-tbl-pick-chips">
    ${refItems
     .map(
      (it, idx) =>
       `<button type="button" class="n-tbl-pick-chip is-live" data-tbl-pick-kind="${escHtml(it.kind)}" data-tbl-pick-idx="${idx}" data-tbl-pick-ref="${escHtml(it.insertText)}" data-blk-id="${escHtml(block.id)}" data-page-id="${escHtml(pageId)}" title="${escHtml(it.detail || it.label)}">${it.kind === 'stream' ? '◉' : '⚡'} ${escHtml(it.rangeName || it.title || it.label)}</button>`
     )
     .join('')}
    ${dsList
     .map(
      ([dsType, dsLabel]) =>
       `<button type="button" class="n-tbl-pick-chip" data-tbl-pick-ds="${escHtml(dsType)}" data-blk-id="${escHtml(block.id)}" data-page-id="${escHtml(pageId)}">📊 ${escHtml(dsLabel)}</button>`
     )
     .join('')}
    <button type="button" class="n-tbl-pick-chip" data-tbl-pick-paste="${escHtml(block.id)}" data-page-id="${escHtml(pageId)}">📋 Klistra in data…</button>
    <button type="button" class="n-tbl-pick-chip is-muted" data-tbl-pick-dismiss="${escHtml(block.id)}">Behåll tom</button>
   </div>
  </div>`;
}

export function renderNotesBlockHtml(el, pageId, b, editable) {
 let inner = '';
 if (b.kind === 'heading') {
  inner = `<div class="n-ce ${b.level === 2 ? 'n-ce-h2' : 'n-ce-h1'}" contenteditable="${editable}" data-ce-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-placeholder="Rubrik…">${el.renderRichNotesHtml(b.text)}</div>`;
 } else if (b.kind === 'paragraph') {
  inner = `<div class="n-ce" contenteditable="${editable}" data-ce-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-placeholder="Skriv text, '+' checklista, '*' punktlista eller '@' / '/link' / '/data' / '/sum' / '/img'…">${el.renderRichNotesHtml(b.text)}</div>`;
 } else if (b.kind === 'image' && b.imageUrl) {
  const align = ['left', 'center', 'right'].includes(b.align) ? b.align : 'left';
  const frameStyle = [b.w ? `width:${b.w}px` : ''].filter(Boolean).join(';');
  const imgStyle = b.h ? `height:${b.h}px` : '';
  const toolsHtml = `<div class="n-img-tools">
    <button type="button" class="n-img-btn" data-copy-img="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Kopiera bild (⧉)">⧉</button>
    <button type="button" class="n-img-btn" data-n-img-enlarge="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Förstora bild (klicka på bilden)">⤢</button>
    ${
     editable
      ? `<button type="button" class="n-img-btn" data-n-img-step="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-delta="-60" title="Förminska">−</button>
         <button type="button" class="n-img-btn" data-n-img-step="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-delta="60" title="Förstora stegvis">+</button>
         <button type="button" class="n-img-btn${align === 'left' ? ' on' : ''}" data-n-img-align="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-align="left" title="Vänsterjustera">⇤</button>
         <button type="button" class="n-img-btn${align === 'center' ? ' on' : ''}" data-n-img-align="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-align="center" title="Centrera">↔</button>
         <button type="button" class="n-img-btn${align === 'right' ? ' on' : ''}" data-n-img-align="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-align="right" title="Högerjustera">⇥</button>`
      : ''
    }
   </div>`;
  inner = `<figure class="n-img-block align-${align}" style="margin:0">
    <div class="n-img-frame${b.h ? ' has-custom-h' : ''}" data-n-img-frame="${escHtml(b.id)}"${frameStyle ? ` style="${frameStyle}"` : ''}>
     ${toolsHtml}
     <img class="n-img-el" data-n-img-enlarge="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" src="${escHtml(b.imageUrl)}" alt="${escHtml(b.text || 'Bild')}"${imgStyle ? ` style="${imgStyle}"` : ''}>
     ${editable ? `<div class="n-img-resize" data-n-img-resize="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Dra för att ändra storlek (dubbelklick = återställ)"></div>` : ''}
    </div>
    ${b.text ? `<figcaption style="font-size:12px;color:var(--muted);margin-top:4px">${escHtml(b.text)}</figcaption>` : ''}
   </figure>`;
 } else if (b.kind === 'checklist') {
  inner = `
    <div class="n-chk-list">
     ${(b.items || [])
      .map(
       it => `
      <div class="n-chk-row ${it.done ? 'done' : ''}">
       <input type="checkbox" ${it.done ? 'checked' : ''} ${editable ? '' : 'disabled'} data-chk-page="${escHtml(pageId)}" data-chk-block="${escHtml(b.id)}" data-chk-id="${escHtml(it.id)}">
       <input class="n-chk-text" type="text" placeholder="Skriv punkt (Enter = ny rad)…" value="${escHtml(humanizeNotesText(safeCell(it.text)))}" ${editable ? '' : 'readonly'} data-chk-edit-page="${escHtml(pageId)}" data-chk-edit-block="${escHtml(b.id)}" data-chk-edit-id="${escHtml(it.id)}">
       <input class="n-chk-owner" type="text" placeholder="Ägare" value="${escHtml(humanizeNotesText(safeCell(it.owner)))}" ${editable ? '' : 'readonly'} data-chk-owner-page="${escHtml(pageId)}" data-chk-owner-block="${escHtml(b.id)}" data-chk-owner-id="${escHtml(it.id)}">
       ${editable && (b.items || []).length > 1 ? `<button type="button" class="n-chk-del" data-del-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-item-id="${escHtml(it.id)}" title="Ta bort rad">×</button>` : ''}
      </div>
     `
      )
      .join('')}
     ${
      editable
       ? `
      <div style="display:flex;gap:6px;margin-top:4px">
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-add-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Rad</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-chk-to-table="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">→ Tabell</button>
      </div>
     `
       : ''
     }
    </div>
   `;
 } else if (b.kind === 'bullets') {
  inner = `
    <div class="n-bul-list">
     ${(b.items || [])
      .map(
       it => `
      <div class="n-bul-row">
       <span class="n-bul-dot" aria-hidden="true">•</span>
       <input class="n-bul-text" type="text" placeholder="Skriv punkt (Enter = ny rad)…" value="${escHtml(humanizeNotesText(safeCell(it.text)))}" ${editable ? '' : 'readonly'} data-bul-edit-page="${escHtml(pageId)}" data-bul-edit-block="${escHtml(b.id)}" data-bul-edit-id="${escHtml(it.id)}">
       ${editable && (b.items || []).length > 1 ? `<button type="button" class="n-bul-del" data-del-bul="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-item-id="${escHtml(it.id)}" title="Ta bort rad">×</button>` : ''}
      </div>
     `
      )
      .join('')}
     ${
      editable && !b.liveRef
       ? `
      <div style="display:flex;gap:6px;margin-top:4px">
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-add-bul="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Rad</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-bul-to-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">→ Checklista</button>
      </div>
     `
       : ''
     }
    </div>
   `;
 } else if (b.kind === 'table' || b.kind === 'data_source') {
  const headers = (b.headers || []).map(safeCell);
  const rows = b.rows || [];
  const canMutateTbl = editable && b.kind !== 'data_source' && !b.liveRef;
  const pickerHtml = editable && b.kind === 'table' && !b.liveRef ? buildTableSourcePickerHtml(el, pageId, b) : '';
  inner = `
    <div class="n-table-wrap">
     ${pickerHtml}
     ${
      b.kind === 'data_source'
       ? `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap">
       <span class="n-ds-badge">⚡ Live Datakälla: ${escHtml(safeCell(b.sourceConfig?.label || b.sourceConfig?.sourceType || 'Datakälla'))}</span>
       <div style="display:flex;gap:6px">
        <select data-ds-type="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" style="background:var(--surface);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:11px;padding:3px 6px">
         <option value="users" ${b.sourceConfig?.sourceType === 'users' || b.sourceConfig?.sourceType === 'c3_users' ? 'selected' : ''}>Kollegor</option>
         <option value="rooms" ${b.sourceConfig?.sourceType === 'rooms' || b.sourceConfig?.sourceType === 'c3_rooms' ? 'selected' : ''}>${escHtml(suiteName())}-rum</option>
         <option value="m365_groups" ${b.sourceConfig?.sourceType === 'm365_groups' ? 'selected' : ''}>Microsoft 365-grupper</option>
         <option value="pulse_top" ${b.sourceConfig?.sourceType === 'pulse_top' ? 'selected' : ''}>Pulse Topp-ord</option>
        </select>
        <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-ds-sync="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">↻ Synka nu</button>
       </div>
      </div>
     `
       : ''
     }
     <table class="n-table">
      <thead><tr>${headers.map((h, ci) => `<th><div class="n-th-cell"><input type="text" value="${escHtml(h)}" ${canMutateTbl ? '' : 'readonly'} data-tbl-hdr="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}">${canMutateTbl && headers.length > 1 ? `<button type="button" class="n-tbl-del-btn" data-tbl-del-col="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}" title="Ta bort kolumn">×</button>` : ''}</div></th>`).join('')}${canMutateTbl ? '<th class="n-tbl-row-act"></th>' : ''}</tr></thead>
      <tbody>${rows.map((r, ri) => `<tr>${headers.map((_, ci) => `<td><input type="text" value="${escHtml(humanizeNotesText(safeCell(r?.[ci])))}" data-raw-val="${escHtml(safeCell(r?.[ci]))}" ${canMutateTbl ? '' : 'readonly'} data-tbl-cell="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-row="${ri}" data-col="${ci}"></td>`).join('')}${canMutateTbl ? `<td class="n-tbl-row-act">${rows.length > 1 ? `<button type="button" class="n-tbl-del-btn" data-tbl-del-row="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-row="${ri}" title="Ta bort rad">×</button>` : ''}</td>` : ''}</tr>`).join('')}${canMutateTbl ? `<tr class="n-tbl-ghost">${headers.map((_, ci) => `<td><input type="text" placeholder="${ci === 0 ? '+ Ny rad (Tab)…' : '…'}" data-tbl-ghost="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-col="${ci}"></td>`).join('')}<td class="n-tbl-row-act"></td></tr>` : ''}</tbody>
     </table>
     ${
      canMutateTbl
       ? `
      <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-add-row="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Rad</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-add-col="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">+ Kolumn</button>
       <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-tbl-to-chk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">→ Checklista</button>
      </div>
     `
       : ''
     }
    </div>
   `;
 } else if (b.kind === 'embed') {
  inner = `<div class="n-embed-surface" data-embed-mount="${escHtml(b.id)}" data-embed-page="${escHtml(pageId)}" data-embed-tool="${escHtml(b.embedTool || 'ark')}" data-embed-room="${escHtml(b.embedRoomId || '')}" data-embed-title="${escHtml(b.embedTitle || '')}"></div>`;
 } else if (b.kind === 'qr') {
  const qr = resolveNotesQrBlockInfo(el, b);
  inner = `<div class="n-qr-block" data-n-qr-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">
    <button type="button" class="n-qr-card-btn" data-n-qr-enlarge="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Klicka för att visa stor QR-kod &amp; länk">
     ${renderUnifiedQrCardHtml({joinUrl: qr.qrUrl, code: qr.qrCode, label: qr.label, hostHint: formatQrHostHint(qr.qrUrl), size: 156, compact: true})}
    </button>
    <div class="n-qr-block-tools">
     <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-n-qr-enlarge="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">⤢ Förstora</button>
     <button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-copy-block="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">⧉ Kopiera QR-objekt</button>
     ${editable ? `<button type="button" class="n-btn" style="padding:3px 8px;font-size:11px" data-n-qr-edit="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">✎ Redigera</button>` : ''}
    </div>
   </div>`;
 }

 const liveSourceLabel = b.liveRef ? [toolShortName(b.liveRef.sourceTool) || b.liveRef.sourceTool, b.liveRef.sourceTitle].filter(Boolean).join(' · ') : '';
 const liveBarHtml = b.liveRef
  ? `<div class="n-live-bar" title="⚡ Live-länkat block — uppdateras automatiskt från källan">
      <span class="n-live-bar-label">⚡ LIVE · <strong>${escHtml(liveSourceLabel || 'Källa')}</strong></span>
      <span class="n-live-bar-acts">
       ${b.kind === 'table' && b.liveRef?.refToken ? `<button type="button" class="n-live-bar-btn" data-live-sync-tbl="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">↻ Synka</button>` : ''}
       <button type="button" class="n-live-bar-btn" data-live-jump-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">Öppna källa</button>
       ${editable ? `<button type="button" class="n-live-bar-btn is-unlink" data-live-unlink-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Gör blocket statiskt">Koppla loss</button>` : ''}
      </span>
     </div>`
  : '';

 const itemMetaHtml = renderItemMetaBadgesHtml(b.meta, {targetId: `${pageId}::${b.id}`, actorId: el.me?.id, compact: true});
 const layerBadge = describeLayerBadge(b.security || (b.depthTier ? {depthTier: b.depthTier} : null));
 const layerHtml = layerBadge
  ? `<span class="n-layer-shield" data-blk-layer-tier="${escHtml(layerBadge.tier)}" title="${escHtml(layerBadge.label)}">🛡️ ${escHtml(layerBadge.label)}</span>`
  : '';

 return `
   <div class="n-block${el.selectedBlockIds.has(b.id) ? ' selected' : ''}${b.liveRef ? ' is-live' : ''}${b.liveRef && el._liveUpdatedBlockIds.has(b.id) ? ' is-live-pulse' : ''}${layerBadge ? ' is-layered' : ''}" draggable="${editable}" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}"${layerBadge ? ` data-layer-tier="${escHtml(layerBadge.tier)}"` : ''}>
    ${editable ? `<span class="n-drag-handle" title="Dra för att sortera eller skicka till annan ${escHtml(suiteName())}-panel">⋮⋮</span>` : ''}
    <div class="n-block-body">${liveBarHtml}${layerHtml}${inner}${itemMetaHtml}</div>
    <div class="n-block-actions">
     ${b.liveRef ? `<span class="n-live-pill" title="⚡ Live-länkad — uppdateras automatiskt">⚡ LIVE</span>` : ''}
     <button type="button" class="n-obj-copy-btn" data-copy-block="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Kopiera fält/objekt (⧉)">⧉</button>
     ${editable ? `<button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-move-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-dir="-1" title="Flytta upp">↑</button><button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-move-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-dir="1" title="Flytta ner">↓</button>` : ''}
     <button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-send-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" data-target="deck" title="Skicka block till Deck">→ Deck</button>
     ${editable ? `<button type="button" class="n-btn" style="padding:3px 6px;font-size:11px" data-del-blk="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}" title="Ta bort block">×</button>` : ''}
    </div>
    ${
     el.slashBlockId === b.id
      ? `
     <div class="n-slash-menu">
      <button type="button" data-slash-convert="heading" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">H1 Rubrik</button>
      <button type="button" data-slash-convert="checklist" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">☑ Checklista</button>
      <button type="button" data-slash-convert="bullets" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">• Punktlista</button>
      <button type="button" data-slash-convert="table" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">📊 Tabell</button>
      <button type="button" data-slash-convert="data_source" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">⚡ Live Datakälla</button>
      <button type="button" data-slash-convert="qr" data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">▣ QR-kod (/qr)</button>
      <button type="button" data-slash-finder data-blk-id="${escHtml(b.id)}" data-page-id="${escHtml(pageId)}">🔗 Länka rum / innehåll (/link)</button>
     </div>
    `
      : ''
    }
   </div>
  `;
}
