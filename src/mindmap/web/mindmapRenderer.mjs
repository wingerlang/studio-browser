// Rena HTML-mallbyggare för <emergens-mindmap> (noll .innerHTML-tilldelning).

import {escHtml} from '../../core/sanitize.mjs';
import {convertBracketTokensToReadable, renderRichConceptHtml} from '../../suite/conceptChips.mjs';
import {renderItemMetaBadgesHtml} from '../../suite/itemMetaBar.mjs';
import {renderLiveWidgetsToPlainText} from '../../suite/liveWidgets.mjs';
import {
 SUITE_THEMES,
 describeSaveState,
 getStudioTheme,
 getThemePaletteHexes,
 renderBulkBarHtml,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 toolFullName
} from '../../suite/tokens.mjs';
import {MINDMAP_DETAIL_MODES, MINDMAP_LAYOUTS} from '../model.mjs';
import {buildMindmapReport, mindmapToHtml, mindmapToMarkdown} from '../report.mjs';

const esc = escHtml;
export const LAYOUT_LABELS = {radial: 'Radiell', bilateral: 'Organisk', tree: 'Träd ↔', 'tree-v': 'Träd ↕', free: 'Fri'};
export const DETAIL_LABELS = {compact: 'Kompakt', rich: 'Detaljer', facilitator: 'Talarstöd'};

export function bezierPath(a, b, layoutMode = 'radial') {
 const x1 = a.x;
 const y1 = a.y;
 const x2 = b.x;
 const y2 = b.y;
 const dx = Math.abs(x2 - x1);
 const dy = Math.abs(y2 - y1);
 if (layoutMode === 'tree-v' || dy > dx) {
  const cy = Math.round((y1 + y2) / 2);
  return `M${x1} ${y1} C${x1} ${cy} ${x2} ${cy} ${x2} ${y2}`;
 }
 const cx = Math.round((x1 + x2) / 2);
 return `M${x1} ${y1} C${cx} ${y1} ${cx} ${y2} ${x2} ${y2}`;
}

export function buildMindmapShellHtml({mode, surface, theme}) {
 return `<div class="mm has-docbar" data-mode="${esc(mode)}">
 <div class="mm-backdrop"><div class="mm-orb a"></div><div class="mm-orb b"></div></div>
 <div class="mm-surface-host">${surface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme)}</div>
 <div class="suite-watermark" aria-hidden="true" hidden></div>
 <div class="suite-docbar"></div>
 <header class="mm-bar"></header>
 <div class="mm-canvas" tabindex="0" aria-label="Tankekarta. Piltangenter navigerar, Enter redigerar text, Tab skapar undergren, Dubbelklick centrerar."></div>
 <div class="mm-lasso" hidden></div>
 <div class="mm-bulk-wrap" hidden></div>
 <div class="mm-zoom-bar"></div>
 <footer class="mm-foot"></footer>
 <div class="mm-palette-pop" role="dialog" aria-label="Färgpalett" hidden></div>
 <div class="mm-modal-host"></div>
</div>`;
}

export function buildMindmapBarHtml({
 doc,
 perms,
 saveState,
 history,
 compact,
 isAdmin,
 canEdit,
 layoutMode,
 detailMode,
 curNode,
 theme,
 themeDef,
 themePalette,
 recolorBranch,
 palettePopOpen,
 themePopOpen,
 hasOffsets
}) {
 const saveUi = describeSaveState(saveState);
 const hasLiveArk = Array.isArray(doc?.projections) && doc.projections.some(b => b && !b.paused && b.targetTool === 'ark');
 return `<span class="mm-badge">${esc(toolFullName('mindmap'))}</span>
<h2>${esc(doc.title)}</h2>
<span class="mm-pill">${perms.editMode === 'collab' ? '🟢 Live-läge' : '🔒 Endast facilitator'}</span>
<span class="mm-pill" data-mm-timer ${doc.timer?.endsAt ? '' : 'hidden'}></span>
<span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-mm-act="undo" ${history.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button><button type="button" class="suite-history-btn" data-mm-act="redo" ${history.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button></span>
<button type="button" class="suite-save-btn" data-mm-act="save" data-save-state="${esc(saveState || 'saved')}" title="${esc(saveUi.title)}">💾 <span>${esc(saveUi.label)}</span></button>
${
 !compact && isAdmin
  ? `<div class="mm-seg" role="group" aria-label="Layout">${MINDMAP_LAYOUTS.map(m => `<button type="button" class="${layoutMode === m ? 'on' : ''}" data-mm-layout="${m}">${esc(LAYOUT_LABELS[m])}</button>`).join('')}</div>`
  : ''
}
${
 !compact
  ? `<div class="mm-seg" role="group" aria-label="Detaljnivå">${MINDMAP_DETAIL_MODES.map(d => `<button type="button" class="${detailMode === d ? 'on' : ''}" data-mm-detail="${d}">${esc(DETAIL_LABELS[d])}</button>`).join('')}</div>`
  : ''
}
${
 canEdit
  ? `<div class="mm-palette-wrap">
     <div class="mm-palette mm-palette-inline" title="Färg på vald nod (${esc(themeDef.shortLabel)})">${themePalette
      .slice(0, 8)
      .map(
       c =>
        `<button type="button" class="mm-swatch ${curNode?.color === c ? 'on' : ''}" style="background:${c}" data-mm-color="${c}" aria-label="Färg ${c}"></button>`
      )
      .join(
       ''
      )}<button type="button" class="mm-btn sm ${recolorBranch ? 'primary' : ''}" data-mm-branch-color title="Färga hela undergrenen">Gren</button></div>
     <button type="button" class="mm-btn sm mm-palette-trigger ${palettePopOpen ? 'primary' : ''}" data-mm-act="palette-pop" aria-haspopup="dialog" aria-expanded="${palettePopOpen ? 'true' : 'false'}" title="Färgpalett (${esc(themeDef.shortLabel)})"><span class="mm-swatch-dot" style="background:${esc(curNode?.color || themePalette[0])}"></span><span>Färg</span></button>
    </div>`
  : ''
}
<div class="suite-theme-wrap">
 <button type="button" class="mm-btn ${themePopOpen ? 'primary' : ''}" data-mm-act="theme-pop" aria-haspopup="menu" aria-expanded="${themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${esc(themeDef.shortLabel)}</button>
 ${themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-mm-theme-opt'})}</div>` : ''}
</div>
${canEdit ? `<button type="button" class="mm-btn primary" data-mm-act="add-child">+ Gren</button>` : ''}
${perms.allowVotes || isAdmin ? `<button type="button" class="mm-btn" data-mm-act="vote" title="Rösta på vald gren">⭐ Rösta</button>` : ''}
${hasOffsets && canEdit ? `<button type="button" class="mm-btn" data-mm-act="reset-layout">Återställ</button>` : ''}
<button type="button" class="mm-btn" data-mm-act="finder" title="Infoga från andra flikar eller datakällor (Ctrl+K)">+ Infoga</button>
<button type="button" class="mm-btn" data-mm-act="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
<button type="button" class="mm-btn" data-mm-act="qr" title="QR-kod och deltagarlänk">QR</button>
${!compact ? `<button type="button" class="mm-btn" data-mm-act="send" title="Skicka till annan flik">Skicka ↗</button>` : ''}
${!compact ? `<button type="button" class="mm-btn" data-mm-act="report">Rapport</button>` : ''}
${!compact && isAdmin ? `<button type="button" class="mm-btn" data-mm-act="facilitate">Facilitera</button>` : ''}
${!compact && canEdit ? `<button type="button" class="mm-btn" data-mm-act="context-map" title="Skapa live sammanhangskarta från Smart vy / DSL">🧭 Sammanhangskarta</button>` : ''}
${!compact ? `<button type="button" class="mm-btn${hasLiveArk ? ' primary' : ''}" data-mm-act="live-ark" title="${hasLiveArk ? 'Synkad 1:1 med Live-Ark — klicka för att öppna' : 'Öppna som Live-Ark rollup-träd (1:1)'}">${hasLiveArk ? '⇄ Live-Ark' : 'Live-Ark'}</button>` : ''}
${!compact ? `<button type="button" class="mm-btn primary" data-mm-act="convert">→ Board</button>` : ''}
${compact ? `<button type="button" class="mm-btn" data-mm-act="expand">Expandera</button>` : ''}`;
}

export function buildMindmapDirButtonsHtml(n, p, isRoot, layoutMode) {
 if (layoutMode === 'free' || (isRoot && (layoutMode === 'radial' || layoutMode === 'bilateral'))) {
  return `<button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till nod ovanför">+</button>
          <button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till till höger">+</button>
          <button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till nod under">+</button>
          <button type="button" class="mm-dir-add left" data-mm-add-dir="left" data-mm-anchor="${n.id}" title="Lägg till till vänster">+</button>`;
 }
 if (isRoot && layoutMode === 'tree-v')
  return `<button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>`;
 if (isRoot) return `<button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>`;
 if (layoutMode === 'tree-v' || p.side === 'down' || p.side === 'bottom') {
  return `<button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
          <button type="button" class="mm-dir-add left" data-mm-add-dir="left" data-mm-anchor="${n.id}" title="Lägg till syskon till vänster">+</button>
          <button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till syskon till höger">+</button>`;
 }
 if (p.side === 'up') {
  return `<button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
          <button type="button" class="mm-dir-add left" data-mm-add-dir="left" data-mm-anchor="${n.id}" title="Lägg till syskon till vänster">+</button>
          <button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till syskon till höger">+</button>`;
 }
 if (p.side === 'left') {
  return `<button type="button" class="mm-dir-add left" data-mm-add-dir="left" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
          <button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till nod ovanför">+</button>
          <button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till nod under">+</button>`;
 }
 return `<button type="button" class="mm-dir-add right" data-mm-add-dir="right" data-mm-anchor="${n.id}" title="Lägg till undergren">+</button>
         <button type="button" class="mm-dir-add top" data-mm-add-dir="up" data-mm-anchor="${n.id}" title="Lägg till nod ovanför">+</button>
         <button type="button" class="mm-dir-add bottom" data-mm-add-dir="down" data-mm-anchor="${n.id}" title="Lägg till nod under">+</button>`;
}

export function buildMindmapStageHtml({
 doc,
 layout,
 layoutMode,
 detailMode,
 selected,
 selectedIds,
 canEdit,
 roomCtx,
 catalog,
 graphResolved,
 getWidgetState,
 getRoomTimer,
 renderNodeText
}) {
 const {positions, edges, width, height} = layout;
 const paths = edges
  .map(ed => {
   const a = positions[ed.from];
   const b = positions[ed.to];
   if (!a || !b) return '';
   const sw = ed.depth === 1 ? 4 : ed.depth === 2 ? 2.8 : 2;
   return `<path data-edge-from="${esc(ed.from)}" data-edge-to="${esc(ed.to)}" d="${bezierPath(a, b, layoutMode)}" fill="none" stroke="${esc(ed.color)}" stroke-width="${sw}" stroke-linecap="round" stroke-opacity="0.65"/>`;
  })
  .join('');

 const nodeTitleCtx = {
  catalog,
  graphResolved,
  doc,
  widgets: doc?.liveWidgets,
  actorId: roomCtx.actorId,
  onlineCount: roomCtx.onlineCount,
  getWidgetState,
  getRoomTimer,
  getRoomContext: () => roomCtx
 };
 const formatNodeTitle = raw => renderLiveWidgetsToPlainText(convertBracketTokensToReadable(raw, nodeTitleCtx), nodeTitleCtx);

 const nodesHtml = Object.values(positions)
  .map(p => {
   const n = p.node;
   const sel = selected === n.id || selectedIds.has(n.id) ? ' selected' : '';
   const isRoot = n.id === doc.rootId;
   const voteCount = n.votes?.length ?? 0;
   const showRich = detailMode !== 'compact' && (n.description || (n.tags && n.tags.length));
   const showSecret = detailMode === 'facilitator' && n.hiddenNotes;
   const dirButtons = canEdit ? buildMindmapDirButtonsHtml(n, p, isRoot, layoutMode) : '';
   const hasCustomSize = Number.isFinite(Number(n.w)) || Number.isFinite(Number(n.h));
   const sizeStyle = `${Number.isFinite(Number(n.w)) ? `width:${Number(n.w)}px;max-width:none;` : ''}${Number.isFinite(Number(n.h)) ? `min-height:${Number(n.h)}px;` : ''}`;
   return `<div class="mm-node${isRoot ? ' root' : ''}${sel}${n.liveRef ? ' is-live' : ''}${showRich || showSecret ? ' is-rich' : ''}${hasCustomSize ? ' is-resized' : ''}" data-mm-id="${n.id}" style="left:${p.x}px;top:${p.y}px;--c:${esc(n.color)};${sizeStyle}" tabindex="0" role="button">
 <div class="mm-node-main">
  <span class="mm-node-text" title="${esc(formatNodeTitle(n.text))}">${renderNodeText(n.text)}</span>
  ${n.liveRef ? `<span class="mm-mini" title="Live-länkad — uppdateras automatiskt från anteckning">⚡</span>` : ''}
  ${n.description && detailMode === 'compact' ? `<span class="mm-mini" title="Har anteckning/beskrivning">📝</span>` : ''}
  ${n.hiddenNotes && detailMode === 'compact' ? `<span class="mm-mini" title="Har dold kommentar">🔒</span>` : ''}
  ${voteCount ? `<span class="mm-mini" title="${voteCount} röster">★${voteCount}</span>` : ''}
  ${
   canEdit
    ? `<span class="mm-node-actions">
        <button type="button" class="mm-mini" data-mm-inspect="${n.id}" title="Detaljer &amp; dolda kommentarer">📝</button>
        ${!isRoot ? `<button type="button" class="mm-mini" data-mm-del="${n.id}" title="Ta bort gren">×</button>` : ''}
       </span>`
    : ''
  }
  ${!isRoot && p.childCount ? `<button type="button" class="mm-mini" data-mm-collapse="${n.id}" title="${n.collapsed ? 'Fäll ut' : 'Fäll ihop'}">${n.collapsed ? `+${p.childCount}` : '−'}</button>` : ''}
 </div>
 ${renderItemMetaBadgesHtml(n.meta, {targetId: n.id, actorId: roomCtx?.actorId, compact: true})}
 ${showRich && n.description ? `<div class="mm-node-desc">${esc(n.description)}</div>` : ''}
 ${showRich && n.tags?.length ? `<div class="mm-node-tags">${n.tags.map(t => `<span class="mm-node-tag">#${esc(t)}</span>`).join('')}</div>` : ''}
 ${showSecret ? `<div class="mm-node-secret">🔒 ${esc(n.hiddenNotes)}</div>` : ''}
 ${dirButtons}
 ${canEdit ? `<div class="mm-node-resize" data-mm-resize="${n.id}" title="Dra för att ändra storlek (dubbelklick = återställ)"></div>` : ''}
</div>`;
  })
  .join('');

 return `<div class="mm-stage" style="width:${width}px;height:${height}px">
 <svg class="mm-edges" width="${width}" height="${height}" aria-hidden="true">${paths}</svg>
 ${nodesHtml}
</div>`;
}

export function buildMindmapZoomHtml(scale) {
 return `<button type="button" class="mm-btn sm" data-mm-z="-0.15" aria-label="Zooma ut">−</button>
<span class="mm-pill" data-mm-zoom-label>${Math.round(scale * 100)}%</span>
<button type="button" class="mm-btn sm" data-mm-z="0.15" aria-label="Zooma in">+</button>
<button type="button" class="mm-btn sm" data-mm-z="center">Visa alla</button>`;
}

export function buildMindmapPalettePopoverHtml(themePalette, curNode, themeDef, recolorBranch) {
 return `<div class="mm-palette-pop-head">Färg · ${esc(themeDef.shortLabel)}</div>
   <div class="mm-palette-pop-grid">
    ${themePalette
     .slice(0, 8)
     .map(
      c =>
       `<button type="button" class="mm-swatch ${curNode?.color === c ? 'on' : ''}" style="background:${c}" data-mm-color="${c}" aria-label="Färg ${c}"></button>`
     )
     .join('')}
   </div>
   <button type="button" class="mm-btn sm ${recolorBranch ? 'primary' : ''}" data-mm-branch-color title="Färga hela undergrenen">Färga hela grenen</button>`;
}

export function buildMindmapBulkBarHtml(ids, canEdit, themeId) {
 const actions = canEdit
  ? [
     {id: 'tidy', label: 'Strukturera', title: 'Städa markerade noder i rad, kolumn eller rutnät'},
     {id: 'pack', label: 'Fös ihop', title: 'Dra samman markerade noder med jämnt mellanrum'},
     {id: 'spread', label: 'Separera', title: 'Sprid ut överlappande noder med luftutrymme'},
     {id: 'to-board', label: '-> Board', title: 'Skicka markerade grenar till Board'},
     {id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade grenar'}
    ]
  : [];
 return `<div class="suite-bulk-bar">${renderBulkBarHtml({
  count: ids.length,
  unitLabel: 'grenar markerade',
  palette: canEdit ? getThemePaletteHexes(themeId) : [],
  actions
 })}</div>`;
}

export function buildMindmapModalHtml(modalKind, {doc, reportTab, isAdmin, perms, activeThemeId, inspectId}) {
 if (modalKind === 'report') {
  const rep = buildMindmapReport(doc);
  const md = mindmapToMarkdown(rep);
  const html = mindmapToHtml(rep);
  return {
   md,
   html,
   markup: `<div class="mm-modal-bg"><div class="mm-modal" role="dialog" aria-label="Rapport & Export">
    <div class="mm-modal-head"><strong>Rapport &amp; Export</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
    <div class="mm-row"><button type="button" class="mm-btn sm ${reportTab === 'html' ? 'primary' : ''}" data-mm-rtab="html">HTML</button><button type="button" class="mm-btn sm ${reportTab === 'md' ? 'primary' : ''}" data-mm-rtab="md">Markdown</button></div>
    ${reportTab === 'html' ? `<iframe class="mm-rep-frame" srcdoc="${esc(html)}"></iframe>` : `<pre class="mm-rep-pre">${esc(md)}</pre>`}
    <div class="mm-row"><button type="button" class="mm-btn sm" data-mm-rcopy>Kopiera Markdown</button><button type="button" class="mm-btn sm primary" data-mm-rdl>Ladda ner HTML</button></div>
   </div></div>`
  };
 }
 if (modalKind === 'facilitate' && isAdmin) {
  const wm = doc.watermark ?? {preset: 'none', text: ''};
  return {
   markup: `<div class="mm-modal-bg"><div class="mm-modal" role="dialog" aria-label="Facilitera · ${esc(toolFullName('mindmap'))}">
    <div class="mm-modal-head"><strong>Facilitera · ${esc(toolFullName('mindmap'))}</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
    <div class="mm-field">Live-läge &amp; Behörigheter
     <div class="mm-row">
      <button type="button" class="mm-btn sm ${perms.editMode === 'collab' ? 'primary' : ''}" data-mm-perm="collab">Live-läge (alla redigerar &amp; drar)</button>
      <button type="button" class="mm-btn sm ${perms.editMode === 'admin' ? 'primary' : ''}" data-mm-perm="admin">Endast facilitator</button>
      <button type="button" class="mm-btn sm ${perms.allowVotes ? 'primary' : ''}" data-mm-votes="${perms.allowVotes ? '0' : '1'}">Röstning: ${perms.allowVotes ? 'På' : 'Av'}</button>
     </div>
    </div>
    <div class="mm-field">Tema
     <div class="mm-row">${SUITE_THEMES.map(t => `<button type="button" class="mm-btn sm ${activeThemeId === t.id ? 'primary' : ''}" data-mm-theme="${t.id}">${esc(t.label)}</button>`).join('')}</div>
    </div>
    <div class="mm-field">Timer
     <div class="mm-row"><button type="button" class="mm-btn sm" data-mm-timer-set="60000">⏱ 1 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="180000">⏱ 3 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="300000">⏱ 5 min</button><button type="button" class="mm-btn sm" data-mm-timer-set="0">Stoppa</button></div>
    </div>
    <div class="mm-field">Vattenmärke
     <div class="mm-row"><button type="button" class="mm-btn sm ${wm.preset === 'none' ? 'primary' : ''}" data-mm-wm="none">Inget</button><button type="button" class="mm-btn sm ${wm.preset === 'consid' ? 'primary' : ''}" data-mm-wm="consid">Consid-logotyp</button><input type="text" data-mm-wm-text data-no-ref-picker value="${esc(wm.text || '')}" placeholder="Valfri text…" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink)"><button type="button" class="mm-btn sm primary" data-mm-wm="save">Spara</button></div>
    </div>
   </div></div>`
  };
 }
 if (modalKind === 'inspect') {
  const n = doc.nodes?.[inspectId];
  if (!n) return {markup: ''};
  return {
   node: n,
   markup: `<div class="mm-modal-bg"><form class="mm-modal" data-mm-inspect-form role="dialog" aria-label="Nod-detaljer">
     <div class="mm-modal-head"><strong>Nod-detaljer</strong><button type="button" class="mm-btn sm" data-mm-mclose>Stäng (Esc)</button></div>
     <div class="mm-field">Rubrik
      <input type="text" name="text" value="${esc(n.text || '')}" maxlength="240" required style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit">
     </div>
     <div class="mm-field">Utförlig beskrivning (syns i läget Detaljer)
      <textarea name="description" rows="3" maxlength="1200" placeholder="Fördjupande text, kontext eller kriterier…" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit;resize:vertical">${esc(n.description || '')}</textarea>
     </div>
     <div class="mm-field">Dolda kommentarer / talarstöd (syns i läget Talarstöd)
      <textarea name="hiddenNotes" rows="2" maxlength="1000" placeholder="Privata anteckningar eller frågor till mötet…" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit;resize:vertical">${esc(n.hiddenNotes || '')}</textarea>
     </div>
     <div class="mm-field">Taggar (komma-separerade)
      <input type="text" name="tags" data-no-ref-picker value="${esc((n.tags || []).join(', '))}" placeholder="t.ex. Prioriterad, Q4, UX" style="padding:7px 9px;border-radius:2px;border:1px solid var(--line-strong);background:var(--bg);color:var(--ink);font:inherit">
     </div>
     <div class="mm-row" style="justify-content:flex-end">
      <button type="submit" class="mm-btn primary">Spara detaljer</button>
     </div>
    </form></div>`
  };
 }
 return {markup: ''};
}
