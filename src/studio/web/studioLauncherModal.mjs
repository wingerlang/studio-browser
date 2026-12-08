// Ren DOM-renderare för "+ Ny Space-flik"-väljaren (skapa nytt med färgkodade ikoner eller öppna befintligt dokument).

import {createConceptToolBadge, createConceptToolIconSvg, getConceptAppIconSpec} from '../../suite/conceptAppIcons.mjs';
import {toolShortName} from '../../suite/tokens.mjs';

const LAUNCHER_TOOL_ORDER = ['ark', 'notes', 'whiteboard', 'deck', 'mindmap', 'pulse', 'source', 'messages'];

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'value') node.value = String(v);
  else if (k === 'selected') node.selected = Boolean(v);
  else if (k === 'disabled') node.disabled = Boolean(v);
  else if (k === 'open') node.open = Boolean(v);
  else if (k === 'style') node.style.cssText = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const child of Array.isArray(children) ? children : [children]) {
  if (child === null || child === undefined || child === false) continue;
  node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
 }
 return node;
}

export function renderStudioToolIconNode(doc, kind, {themeMode = 'dark', size = 14} = {}) {
 const spec = getConceptAppIconSpec(kind);
 const pal = themeMode === 'light' ? spec.light : spec.dark;
 const svg = createConceptToolIconSvg(doc, spec.id, {size});
 svg.style.color = pal.fg;
 return svg;
}

export function filterLauncherExistingDocs(docs = [], {search = '', filterTool = 'all'} = {}) {
 const q = String(search || '')
  .trim()
  .toLowerCase();
 const toolFilter = String(filterTool || 'all').toLowerCase();
 return (Array.isArray(docs) ? docs : []).filter(item => {
  if (!item?.roomId) return false;
  if (toolFilter !== 'all' && String(item.tool || '').toLowerCase() !== toolFilter) return false;
  if (!q) return true;
  const label = `${item.title || ''} ${item.tool || ''} ${toolShortName(item.tool) || ''} ${item.roomId}`.toLowerCase();
  return label.includes(q);
 });
}

export function renderExistingDocsListNodes(doc, studio, {themeMode = 'dark'} = {}) {
 const openRooms = new Set((studio.doc?.tabs || []).map(t => t.roomId).filter(Boolean));
 const filtered = filterLauncherExistingDocs(studio.launcherDocs, {
  search: studio.launcherSearch,
  filterTool: studio.launcherFilterTool
 });
 if (studio.launcherDocsLoading && filtered.length === 0) {
  return [el(doc, 'div', {class: 's-existing-empty', text: 'Hämtar dokument…'})];
 }
 if (filtered.length === 0) {
  return [el(doc, 'div', {class: 's-existing-empty', text: 'Inga befintliga dokument matchade sökningen.'})];
 }
 return filtered.slice(0, 60).map(item => {
  const spec = getConceptAppIconSpec(item.tool);
  const pal = themeMode === 'light' ? spec.light : spec.dark;
  const isOpen = openRooms.has(item.roomId);
  const btn = el(doc, 'button', {
   type: 'button',
   class: `s-existing-row${isOpen ? ' is-open' : ''}`,
   'data-open-existing-room': item.roomId,
   'data-open-existing-tool': item.tool,
   'data-open-existing-title': item.title || spec.name,
   style: `--tool-fg:${pal.fg};--tool-border:${pal.border}`
  });
  btn.append(
   createConceptToolBadge(doc, item.tool, {size: 24, iconSize: 14, themeMode}),
   el(doc, 'span', {class: 's-existing-meta'}, [
    el(doc, 'strong', {class: 's-existing-title', text: item.title || spec.fullLabel}),
    el(doc, 'span', {class: 's-existing-sub', text: isOpen ? `${spec.name} · Öppen i Space` : spec.fullLabel})
   ]),
   el(doc, 'span', {class: 's-existing-act', text: isOpen ? 'Fokusera' : 'Öppna →'})
  );
  return btn;
 });
}

export function renderStudioLauncherModalNode(doc, studio, {themeMode = 'dark', toolTemplates = {}, toolMeta = {}, buildModalShell}) {
 const mode = studio.launcherMode === 'existing' ? 'existing' : 'new';
 const activeTool = LAUNCHER_TOOL_ORDER.includes(studio.launcherTool) ? studio.launcherTool : 'notes';
 const tplList = toolTemplates[activeTool] || toolTemplates.notes || [{id: 'blank', label: 'Tom (förval)'}];

 const modeBar = el(doc, 'div', {class: 's-launcher-tabs', role: 'tablist', 'aria-label': 'Välj flikläge'}, [
  el(doc, 'button', {
   type: 'button',
   role: 'tab',
   'aria-selected': mode === 'new' ? 'true' : 'false',
   class: `s-launcher-tab${mode === 'new' ? ' on' : ''}`,
   'data-launcher-mode': 'new',
   text: '✨ Skapa nytt'
  }),
  el(doc, 'button', {
   type: 'button',
   role: 'tab',
   'aria-selected': mode === 'existing' ? 'true' : 'false',
   class: `s-launcher-tab${mode === 'existing' ? ' on' : ''}`,
   'data-launcher-mode': 'existing',
   text: '📂 Öppna befintligt'
  })
 ]);

 const bodyNodes = [modeBar];

 if (mode === 'existing') {
  const filterTools = ['all', 'ark', 'notes', 'whiteboard', 'deck', 'mindmap', 'pulse', 'source'];
  const filterRow = el(
   doc,
   'div',
   {class: 's-launcher-filters', role: 'group', 'aria-label': 'Filtrera verktyg'},
   filterTools.map(fid => {
    const active = (studio.launcherFilterTool || 'all') === fid;
    const lbl = fid === 'all' ? 'Alla' : getConceptAppIconSpec(fid).name;
    return el(doc, 'button', {
     type: 'button',
     class: `s-filter-chip${active ? ' on' : ''}`,
     'data-launcher-filter-tool': fid,
     text: lbl
    });
   })
  );

  const listWrap = el(doc, 'div', {class: 's-existing-list', id: 's-existing-list'}, renderExistingDocsListNodes(doc, studio, {themeMode}));

  const manualDetails = el(doc, 'details', {class: 's-launcher-manual'}, [
   el(doc, 'summary', {text: 'Eller ange rums-ID manuellt…'}),
   el(doc, 'div', {style: 'display:flex;gap:8px;margin-top:8px'}, [
    el(doc, 'input', {
     id: 's-launch-room',
     type: 'text',
     placeholder: 'T.ex. n_abc123 eller rums-UUID',
     value: studio.launcherDraftRoom || '',
     style: 'flex:1'
    }),
    el(doc, 'button', {type: 'button', class: 's-btn primary', 'data-confirm-launch-room': true, text: 'Öppna ID'})
   ])
  ]);

  bodyNodes.push(
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'input', {
     id: 's-launch-search',
     type: 'search',
     placeholder: 'Sök befintliga dokument efter namn eller verktyg…',
     value: studio.launcherSearch || '',
     'aria-label': 'Sök befintliga dokument'
    })
   ]),
   filterRow,
   listWrap,
   manualDetails
  );
 } else {
  const grid = el(
   doc,
   'div',
   {class: 's-tool-grid'},
   LAUNCHER_TOOL_ORDER.filter(k => toolMeta[k]).map(k => {
    const spec = getConceptAppIconSpec(k);
    const pal = themeMode === 'light' ? spec.light : spec.dark;
    const isSel = activeTool === k;
    const card = el(doc, 'button', {
     type: 'button',
     class: `s-tool-card${isSel ? ' on' : ''}`,
     'data-pick-tool': k,
     style: `--tool-fg:${pal.fg};--tool-bg:${pal.bg};--tool-border:${pal.border}`
    });
    card.append(createConceptToolBadge(doc, k, {size: 28, iconSize: 16, themeMode}), el(doc, 'strong', {text: spec.name}));
    return card;
   })
  );

  bodyNodes.push(
   grid,
   el(doc, 'div', {style: 'display:grid;grid-template-columns:1.2fr 1fr;gap:10px'}, [
    el(doc, 'div', {class: 's-field'}, [
     el(doc, 'label', {text: 'Flikens namn (valfritt)'}),
     el(doc, 'input', {
      id: 's-launch-title',
      type: 'text',
      placeholder: `T.ex. Sprint-planering (${getConceptAppIconSpec(activeTool).name})`,
      value: studio.launcherDraftTitle || ''
     })
    ]),
    el(doc, 'div', {class: 's-field'}, [
     el(doc, 'label', {text: 'Mall'}),
     el(
      doc,
      'select',
      {id: 's-launch-tpl'},
      tplList.map((t, i) => el(doc, 'option', {value: t.id, selected: i === 0, text: t.label}))
     )
    ])
   ]),
   el(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:2px'}, [
    el(doc, 'button', {
     type: 'button',
     class: 's-btn',
     'data-launcher-mode': 'existing',
     text: '📂 Öppna befintligt dokument…'
    }),
    el(doc, 'button', {type: 'button', class: 's-btn primary', 'data-confirm-launch': true, text: 'Öppna i Space'})
   ])
  );
 }

 return buildModalShell(doc, '+ Ny Space-flik', 'Stäng', bodyNodes);
}
