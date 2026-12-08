// Pure DOM-renderare för <emergens-studio> (noll innerHTML, < 700 rader).

import {CONCEPT_LIFECYCLE_LABELS, UNBOUND_DRAFT_LABEL, getLifecycleBadge} from '../../core/conceptLifecycle.mjs';
import {SUITE_SURFACES, SUITE_THEMES, formatTimerMs, getStudioTheme, suiteName, toolFullName, toolShortName} from '../../suite/tokens.mjs';
import {studioToHtml, studioToMarkdown} from '../report.mjs';

export const TOOL_TEMPLATES = {
 notes: [
  {id: 'blank', label: 'Tom (förval)'},
  {id: 'meeting_notes', label: 'Mötesanteckningar'},
  {id: 'project_keep', label: 'Idékort & Sprint'},
  {id: 'workshop', label: 'Workshop / Retro'}
 ],
 whiteboard: [
  {id: 'blank', label: 'Tom yta (förval)'},
  {id: 'retro', label: 'Retro (Stop/Start/Keep)'},
  {id: 'kanban', label: 'Kanban-tavla'},
  {id: 'workshop', label: 'Workshop'}
 ],
 pulse: [
  {id: 'blank', label: 'Ordmoln (förval)'},
  {id: 'choice', label: 'Snabb omröstning'},
  {id: 'scale', label: 'Puls-skala'}
 ],
 mindmap: [
  {id: 'blank', label: 'Tom tankekarta (förval)'},
  {id: 'brainstorm', label: 'Brainstorm-grenar'}
 ],
 deck: [
  {id: 'blank', label: 'Tom presentation (förval)'},
  {id: 'workshop', label: 'Workshop-deck'},
  {id: 'retro', label: 'Retro-genomgång'}
 ],
 ark: [
  {id: 'blank', label: 'Tomt kalkylblad (förval)'},
  {id: 'budget', label: 'Kvartalsbudget & Utfall'},
  {id: 'kpi_tracker', label: 'KPI & Måluppföljning'},
  {id: 'project_plan', label: 'Projektplan & Leverabler'}
 ],
 source: [
  {id: 'blank', label: 'Tom Source (förval)'},
  {id: 'aw_gallery', label: 'AW-bilder & Eventgalleri'},
  {id: 'org_directory', label: 'Organisationskarta & Kontor'},
  {id: 'events_feed', label: 'Event & Webhook-flöde'}
 ],
 messages: [{id: 'blank', label: 'Tom Messages (förval)'}]
};

export const LAYOUT_LABELS = [
 {id: '1', label: '1'},
 {id: '2-col', label: '2'},
 {id: '3-col', label: '3'},
 {id: '2x2', label: '2×2'},
 {id: 'sidebar', label: '◧'}
];

export const TOOL_META = {
 notes: {tag: 'emergens-notes', label: 'Notes'},
 whiteboard: {tag: 'emergens-whiteboard', label: 'Board'},
 pulse: {tag: 'emergens-pulse', label: 'Pulse'},
 mindmap: {tag: 'emergens-mindmap', label: 'Mind'},
 deck: {tag: 'emergens-deck', label: 'Deck'},
 ark: {tag: 'emergens-ark', label: 'Ark'},
 source: {tag: 'emergens-source', label: 'Source'},
 messages: {tag: 'emergens-messages', label: 'Messages'}
};

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'value') node.value = String(v);
  else if (k === 'selected') node.selected = Boolean(v);
  else if (k === 'readOnly') node.readOnly = Boolean(v);
  else if (k === 'draggable') node.draggable = Boolean(v);
  else if (k === 'style') node.style.cssText = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const child of Array.isArray(children) ? children : [children]) {
  if (child === null || child === undefined || child === false) continue;
  node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
 }
 return node;
}

function svgEl(doc, tag, attrs = {}, children = []) {
 const node = doc.createElementNS('http://www.w3.org/2000/svg', tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v !== undefined && v !== null) node.setAttribute(k, String(v));
 }
 for (const ch of children) {
  if (ch) node.appendChild(ch);
 }
 return node;
}

export function createToolSvgIcon(doc, kind) {
 const base = {width: '13', height: '13', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8'};
 if (kind === 'whiteboard') {
  return svgEl(doc, 'svg', base, [
   svgEl(doc, 'rect', {x: '3', y: '3', width: '18', height: '18', rx: '1'}),
   svgEl(doc, 'line', {x1: '9', y1: '3', x2: '9', y2: '21'}),
   svgEl(doc, 'line', {x1: '15', y1: '3', x2: '15', y2: '21'})
  ]);
 }
 if (kind === 'pulse') {
  return svgEl(doc, 'svg', base, [svgEl(doc, 'polyline', {points: '22 12 18 12 15 21 9 3 6 12 2 12'})]);
 }
 if (kind === 'mindmap') {
  return svgEl(doc, 'svg', base, [svgEl(doc, 'circle', {cx: '12', cy: '12', r: '3'}), svgEl(doc, 'path', {d: 'M12 3v6m0 6v6M3 12h6m6 0h6'})]);
 }
 if (kind === 'deck') {
  return svgEl(doc, 'svg', base, [
   svgEl(doc, 'rect', {x: '2', y: '4', width: '20', height: '14', rx: '1'}),
   svgEl(doc, 'line', {x1: '8', y1: '21', x2: '16', y2: '21'}),
   svgEl(doc, 'line', {x1: '12', y1: '18', x2: '12', y2: '21'})
  ]);
 }
 if (kind === 'ark') {
  return svgEl(doc, 'svg', base, [
   svgEl(doc, 'rect', {x: '3', y: '3', width: '18', height: '18', rx: '1'}),
   svgEl(doc, 'line', {x1: '3', y1: '9', x2: '21', y2: '9'}),
   svgEl(doc, 'line', {x1: '3', y1: '15', x2: '21', y2: '15'}),
   svgEl(doc, 'line', {x1: '9', y1: '3', x2: '9', y2: '21'}),
   svgEl(doc, 'line', {x1: '15', y1: '3', x2: '15', y2: '21'})
  ]);
 }
 if (kind === 'source') {
  return svgEl(doc, 'svg', base, [
   svgEl(doc, 'path', {d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'}),
   svgEl(doc, 'polyline', {points: '7 10 12 15 17 10'}),
   svgEl(doc, 'line', {x1: '12', y1: '15', x2: '12', y2: '3'})
  ]);
 }
 if (kind === 'messages') {
  return svgEl(doc, 'svg', base, [
   svgEl(doc, 'rect', {x: '2', y: '4', width: '20', height: '16', rx: '2'}),
   svgEl(doc, 'polyline', {points: '22 6 12 13 2 6'})
  ]);
 }
 if (kind === 'gear') {
  return svgEl(doc, 'svg', base, [
   svgEl(doc, 'circle', {cx: '12', cy: '12', r: '3'}),
   svgEl(doc, 'path', {
    d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
   })
  ]);
 }
 return svgEl(doc, 'svg', base, [
  svgEl(doc, 'path', {d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'}),
  svgEl(doc, 'polyline', {points: '14 2 14 8 20 8'}),
  svgEl(doc, 'line', {x1: '8', y1: '13', x2: '16', y2: '13'}),
  svgEl(doc, 'line', {x1: '8', y1: '17', x2: '13', y2: '17'})
 ]);
}

export function renderStudioSplitZonesNode(doc) {
 return el(doc, 'div', {class: 's-split-zones'}, [
  el(doc, 'div', {class: 's-split-zone', 'data-dir': 'left', text: '◧ Flytta vänster'}),
  el(doc, 'div', {class: 's-split-zone', 'data-dir': 'right', text: '◨ Flytta höger'}),
  el(doc, 'div', {class: 's-split-zone', 'data-dir': 'top', text: '⬒ Flytta topp'}),
  el(doc, 'div', {class: 's-split-zone', 'data-dir': 'bottom', text: '⬓ Flytta botten'})
 ]);
}

export function renderStudioDockNode(doc, studio, {themeDef, timerActive, saveUi, activeTabMeta = null}) {
 const activeBadge = activeTabMeta ? getLifecycleBadge(activeTabMeta) : null;
 const leftChildren = [
  el(doc, 'span', {class: 's-brand', text: suiteName().toUpperCase()}),
  el(doc, 'input', {
   class: 's-title',
   type: 'text',
   value: studio.doc.title || '',
   'aria-label': 'Arbetsytans namn',
   title: 'Klicka för att döpa om sessionen'
  }),
  el(doc, 'span', {
   class: 'suite-timer s-timer-chip',
   style: `display:${timerActive ? 'inline-flex' : 'none'}`,
   text: timerActive ? formatTimerMs(studio.doc.timer.endsAt - Date.now()) : ''
  })
 ];
 if (activeBadge) {
  if (activeBadge.unbound) {
   leftChildren.push(
    el(doc, 'button', {
     type: 'button',
     class: 's-tab-badge is-unbound',
     'data-bind-active-tab': activeTabMeta.tabId,
     title: 'Fliken är ett löst utkast — klicka för att fästa på ett Koncept',
     text: `${UNBOUND_DRAFT_LABEL} · Fäst på Koncept…`
    })
   );
  } else {
   leftChildren.push(
    el(doc, 'span', {
     class: `s-tab-badge ${activeBadge.status === 'active' ? 'is-active' : ''}`,
     title: `Konceptstatus: ${activeBadge.label}`,
     text: activeBadge.label
    })
   );
  }
 }

 const layoutSeg = el(
  doc,
  'div',
  {class: 's-seg', role: 'group', 'aria-label': 'Layout'},
  LAYOUT_LABELS.map(l =>
   el(doc, 'button', {
    type: 'button',
    class: `s-btn ${studio.doc.layout === l.id ? 'on' : ''}`,
    'data-layout': l.id,
    title: `Layout ${l.label}`,
    text: l.label
   })
  )
 );

 const historyGroup = el(doc, 'span', {class: 'suite-history-group', role: 'group', 'aria-label': 'Historik aktiv flik'}, [
  el(doc, 'button', {type: 'button', class: 'suite-history-btn', 'data-action': 'undo-active', title: 'Ångra i aktiv flik (Ctrl+Z)', text: '↶'}),
  el(doc, 'button', {type: 'button', class: 'suite-history-btn', 'data-action': 'redo-active', title: 'Gör om i aktiv flik (Ctrl+Y)', text: '↷'})
 ]);

 const settingsBtn = el(doc, 'button', {
  type: 'button',
  class: 's-btn',
  'data-action': 'settings',
  title: 'Tema, Rymd-yta, Timer, Vattenmärke, Presets & Rapport'
 });
 settingsBtn.append(createToolSvgIcon(doc, 'gear'), doc.createTextNode(` ${toolShortName('studio')}`));

 const saveBtn = el(doc, 'button', {
  type: 'button',
  class: `suite-save-btn ${saveUi.dirty ? 'is-dirty' : ''}`,
  'data-action': 'save-all',
  'data-save-state': studio.saveStatus || 'saved',
  title: saveUi.title
 });
 saveBtn.append(doc.createTextNode('💾 '), el(doc, 'span', {text: saveUi.label}));

 return el(doc, 'header', {class: 's-dock'}, [
  el(doc, 'div', {class: 's-dock-left'}, leftChildren),
  el(doc, 'div', {class: 's-dock-right'}, [
   layoutSeg,
   historyGroup,
   el(doc, 'button', {
    type: 'button',
    class: 's-btn',
    'data-action': 'finder-active',
    title: 'Infoga vad som helst i aktiv flik (Ctrl+K)',
    text: '+ Infoga'
   }),
   el(doc, 'button', {
    type: 'button',
    class: 's-btn',
    'data-action': 'concept-hub',
    title: 'Öppna översikt (Idag, Koncept & Mål, Mejl, Delat & Lösa)',
    text: '🧭 Översikt'
   }),
   el(doc, 'button', {
    type: 'button',
    class: 's-btn',
    'data-action': 'demo-gallery',
    title: 'Öppna isolerat Concept Showcase Demo-galleri',
    text: '✨ Demo-galleri'
   }),
   el(doc, 'button', {type: 'button', class: 's-btn', 'data-action': 'search-active', title: 'Sök och filtrera i aktiv flik (Ctrl+F)', text: '🔍'}),
   el(doc, 'button', {
    type: 'button',
    class: `s-btn ${studio.laserOn ? 'on is-laser' : ''}`,
    'data-action': 'laser',
    'aria-pressed': String(Boolean(studio.laserOn)),
    title: 'Live laserpekare över alla flikar (L)',
    text: '🔴 Pekare'
   }),
   el(doc, 'button', {type: 'button', class: 's-btn', 'data-action': 'qr', title: 'QR-kod och deltagarlänk', text: 'QR'}),
   el(doc, 'button', {
    type: 'button',
    class: `s-btn ${studio.themePopOpen ? 'on' : ''}`,
    'data-action': 'theme-pop',
    'aria-haspopup': 'menu',
    'aria-expanded': studio.themePopOpen ? 'true' : 'false',
    title: `Byt tema i hela ${suiteName()} direkt`,
    text: `🎨 ${themeDef.shortLabel}`
   }),
   saveBtn,
   settingsBtn
  ])
 ]);
}

export function renderStudioTabbarNode(doc, studio, {visiblePanes, slotByTabId, getTabLifecycle}) {
 const tabs = (studio.doc.tabs || []).map(tab => {
  const isVisible = visiblePanes.includes(tab.tabId);
  const slot = slotByTabId.get(tab.tabId);
  const life = getTabLifecycle(tab);
  const badge = getLifecycleBadge(life);

  const tabChildren = [
   slot !== undefined ? el(doc, 'span', {class: 's-tab-slot-dot', 'aria-hidden': 'true'}) : null,
   el(doc, 'span', {class: 's-tab-ico'}, createToolSvgIcon(doc, tab.tool)),
   el(doc, 'span', {text: tab.title}),
   badge.unbound
    ? el(doc, 'button', {
       type: 'button',
       class: 's-tab-badge is-unbound',
       'data-bind-tab': tab.tabId,
       title: 'Löst utkast — klicka för att fästa på Koncept…',
       text: 'Fäst på Koncept…'
      })
    : el(doc, 'button', {
       type: 'button',
       class: `s-tab-badge ${badge.status === 'active' ? 'is-active' : ''}`,
       'data-promote-tab': tab.tabId,
       title: badge.status === 'active' ? 'Gällande (klicka för att hantera koncept)' : 'Klicka för att markera som Gällande',
       text: badge.label
      }),
   el(doc, 'button', {type: 'button', class: 's-tab-act', 'data-dup-tab': tab.tabId, title: 'Duplicera vy (visa i ny panel)', text: '⧉'}),
   el(doc, 'button', {
    type: 'button',
    class: 's-tab-act',
    'data-popout-tab': tab.tabId,
    title: 'Öppna i eget fönster (Pop-out)',
    text: '↗'
   }),
   !tab.pinned && studio.doc.tabs.length > 1
    ? el(doc, 'button', {type: 'button', class: 's-tab-act', 'data-close-tab': tab.tabId, title: 'Stäng flik', text: '×'})
    : null
  ];

  return el(
   doc,
   'div',
   {
    class: `s-tab ${isVisible ? 'visible' : ''}`,
    draggable: true,
    'data-tab-id': tab.tabId,
    ...(slot !== undefined ? {'data-pane-slot': String(slot)} : {})
   },
   tabChildren
  );
 });

 tabs.push(el(doc, 'button', {type: 'button', class: 's-btn s-new-tab-btn', 'data-action': 'new-tab', text: '+ Ny flik'}));
 return el(doc, 'nav', {class: 's-tabbar', 'aria-label': `${suiteName()}-flikar`}, tabs);
}

export function renderStudioThemePopoverNode(doc, activeThemeId) {
 const pop = el(doc, 'div', {class: 'suite-theme-pop s-overlay-pop', role: 'menu', 'aria-label': 'Välj tema'});
 for (const theme of SUITE_THEMES) {
  const def = getStudioTheme(theme.id);
  const btn = el(doc, 'button', {
   type: 'button',
   class: `suite-theme-opt${activeThemeId === def.id ? ' on' : ''}`,
   role: 'menuitemradio',
   'aria-checked': activeThemeId === def.id ? 'true' : 'false',
   'data-studio-theme-opt': def.id
  });
  btn.append(
   el(doc, 'span', {class: 'suite-theme-swatch', style: `background:${def.swatch || '#38bdf8'}`}),
   el(doc, 'span', {class: 'suite-theme-name', text: def.label})
  );
  pop.append(btn);
 }
 return pop;
}

export function renderStudioLasersDom(doc, layerEl, dots) {
 if (!layerEl) return;
 const nodes = dots.map(d => {
  const node = el(doc, 'div', {
   class: `s-laser-dot${d.isLocal ? ' is-local' : ''}`,
   style: `left:${d.pos.x}px;top:${d.pos.y}px;--lc:${d.color}`
  });
  if (d.label) node.append(el(doc, 'span', {text: d.label}));
  return node;
 });
 layerEl.replaceChildren(...nodes);
}

function buildModalShell(doc, title, closeLabel, bodyNodes) {
 const head = el(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center'}, [
  el(doc, 'h3', {style: 'margin:0', text: title}),
  el(doc, 'button', {type: 'button', class: 's-btn', 'data-close-modal': true, text: closeLabel})
 ]);
 return el(
  doc,
  'div',
  {class: 's-modal-backdrop', 'data-close-modal': true},
  el(doc, 'div', {class: 's-modal', 'data-stop-modal': true}, [head, ...bodyNodes])
 );
}

export function renderStudioModalNode(doc, studio, {theme, surface, getTabLifecycle}) {
 const kind = studio.modalKind;
 if (!kind) return null;

 if (kind === 'bind-concept') {
  const tab = (studio.doc?.tabs || []).find(t => t.tabId === studio.bindingTabId) || studio.doc?.tabs?.[studio.doc?.activePaneIndex || 0];
  if (!tab) return null;
  const meta = getTabLifecycle(tab);
  const conceptInp = el(doc, 'input', {
   id: 's-bind-concept-title',
   type: 'text',
   value: meta.boundConceptTitle || meta.boundConceptId || tab.title || '',
   placeholder: 'T.ex. Månadsmöte Dec eller Friskvård 2026'
  });
  const statusSel = el(
   doc,
   'select',
   {id: 's-bind-lifecycle'},
   [
    {id: 'active', label: `${CONCEPT_LIFECYCLE_LABELS.active} (aktuell version)`},
    {id: 'draft', label: CONCEPT_LIFECYCLE_LABELS.draft},
    {id: 'superseded', label: CONCEPT_LIFECYCLE_LABELS.superseded}
   ].map(opt => el(doc, 'option', {value: opt.id, selected: meta.lifecycleStatus === opt.id, text: opt.label}))
  );
  const form = el(doc, 'div', {class: 's-field'}, [
   el(doc, 'p', {
    style: 'margin:0 0 6px;font-size:12.5px;color:var(--muted)',
    text: `Flik "${tab.title}" (${TOOL_META[tab.tool]?.label || tab.tool}) är just nu ${meta.unbound ? UNBOUND_DRAFT_LABEL : `fäst på ${meta.boundConceptTitle || meta.boundConceptId}`}.`
   }),
   el(doc, 'label', {text: 'Konceptnamn eller Koncept-ID'}),
   conceptInp,
   el(doc, 'label', {text: 'Livscykelstatus', style: 'margin-top:8px'}),
   statusSel,
   el(doc, 'div', {style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:12px'}, [
    el(doc, 'button', {type: 'button', class: 's-btn', 'data-close-modal': true, text: 'Avbryt'}),
    el(doc, 'button', {
     type: 'button',
     class: 's-btn primary',
     'data-confirm-bind-tab': tab.tabId,
     text: 'Fäst på Koncept ✓'
    })
   ])
  ]);
  return buildModalShell(doc, '📌 Fäst på Koncept…', 'Stäng', [form]);
 }

 if (kind === 'settings') {
  const wm = studio.doc.watermark || {preset: 'none', text: ''};
  const themeSel = el(
   doc,
   'select',
   {'data-theme-select': true, 'aria-label': 'Globalt tema'},
   SUITE_THEMES.map(t => el(doc, 'option', {value: t.id, selected: theme === t.id, text: `🎨 ${t.label}`}))
  );
  const surfaceSel = el(
   doc,
   'select',
   {'data-surface-select': true, 'aria-label': 'Global rymd-yta'},
   SUITE_SURFACES.map(sf => el(doc, 'option', {value: sf.id, selected: surface === sf.id, text: `🌌 ${sf.label}`}))
  );
  const wmSel = el(doc, 'select', {id: 's-wm-preset', style: 'width:150px'}, [
   el(doc, 'option', {value: 'none', selected: wm.preset === 'none', text: 'Inget'}),
   el(doc, 'option', {value: 'consid', selected: wm.preset === 'consid', text: 'Consid-logotyp'}),
   el(doc, 'option', {value: 'text', selected: wm.preset === 'text', text: 'Valfri text'})
  ]);
  const presetList =
   (studio.doc.presets || []).length > 0
    ? el(
       doc,
       'div',
       {style: 'display:flex;gap:6px;flex-wrap:wrap'},
       studio.doc.presets.map(p => el(doc, 'button', {type: 'button', class: 's-btn', 'data-load-preset': p.id, text: `📂 ${p.name}`}))
      )
    : null;
  return buildModalShell(doc, `⚙ ${suiteName()}-inställningar`, 'Stäng', [
   el(doc, 'div', {style: 'display:grid;grid-template-columns:1fr 1fr;gap:10px'}, [
    el(doc, 'div', {class: 's-field'}, [el(doc, 'label', {text: 'Globalt tema'}), themeSel]),
    el(doc, 'div', {class: 's-field'}, [el(doc, 'label', {text: 'Global rymd-yta'}), surfaceSel])
   ]),
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'label', {text: 'Global Timer'}),
    el(doc, 'div', {style: 'display:flex;gap:6px;flex-wrap:wrap'}, [
     el(doc, 'button', {type: 'button', class: 's-btn', 'data-timer-min': '3', text: '3 min'}),
     el(doc, 'button', {type: 'button', class: 's-btn', 'data-timer-min': '5', text: '5 min'}),
     el(doc, 'button', {type: 'button', class: 's-btn', 'data-timer-min': '10', text: '10 min'}),
     el(doc, 'button', {type: 'button', class: 's-btn', 'data-timer-min': '0', text: 'Stoppa'})
    ])
   ]),
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'label', {text: 'Vattenmärke (ärvs till alla öppna flikar)'}),
    el(doc, 'div', {style: 'display:flex;gap:6px'}, [
     wmSel,
     el(doc, 'input', {id: 's-wm-text', type: 'text', placeholder: 'Vattenmärkestext…', value: wm.text || '', style: 'flex:1'}),
     el(doc, 'button', {type: 'button', class: 's-btn primary', 'data-save-wm': true, text: 'Verkställ'})
    ])
   ]),
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'label', {text: 'Workspace-presets & Samlad Export'}),
    el(doc, 'div', {style: 'display:flex;gap:6px;flex-wrap:wrap'}, [
     el(doc, 'input', {id: 's-preset-name', type: 'text', placeholder: 'Namn på layout-preset…', style: 'flex:1;min-width:160px'}),
     el(doc, 'button', {type: 'button', class: 's-btn', 'data-save-preset': true, text: '💾 Spara preset'}),
     el(doc, 'button', {type: 'button', class: 's-btn primary', 'data-action': 'report', text: '📄 Samlad Rapport'})
    ])
   ]),
   presetList
  ]);
 }

 if (kind === 'launcher') {
  const tplList = TOOL_TEMPLATES[studio.launcherTool] || TOOL_TEMPLATES.notes;
  const grid = el(
   doc,
   'div',
   {class: 's-tool-grid'},
   Object.entries(TOOL_META).map(([k, m]) => {
    const card = el(doc, 'button', {type: 'button', class: `s-tool-card ${studio.launcherTool === k ? 'on' : ''}`, 'data-pick-tool': k});
    card.append(el(doc, 'span', {style: 'font-size:20px'}, createToolSvgIcon(doc, k)), el(doc, 'strong', {text: `Concept | ${m.label}`}));
    return card;
   })
  );
  return buildModalShell(doc, '+ Ny Studio-flik (Löst utkast)', 'Stäng', [
   grid,
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'label', {text: 'Flikens namn (valfritt)'}),
    el(doc, 'input', {id: 's-launch-title', type: 'text', placeholder: 'T.ex. Sprint-planering', value: studio.launcherDraftTitle || ''})
   ]),
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'label', {text: 'Mall'}),
    el(
     doc,
     'select',
     {id: 's-launch-tpl'},
     tplList.map((t, i) => el(doc, 'option', {value: t.id, selected: i === 0, text: t.label}))
    )
   ]),
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'label', {text: 'Eller öppna befintligt rums-ID'}),
    el(doc, 'input', {
     id: 's-launch-room',
     type: 'text',
     placeholder: 'Lämna tomt för att skapa nytt rum',
     value: studio.launcherDraftRoom || ''
    })
   ]),
   el(doc, 'div', {style: 'display:flex;justify-content:flex-end;gap:8px'}, [
    el(doc, 'button', {type: 'button', class: 's-btn primary', 'data-confirm-launch': true, text: 'Öppna i Studio'})
   ])
  ]);
 }

 if (kind === 'watermark') {
  const wm = studio.doc.watermark || {preset: 'none', text: ''};
  return buildModalShell(doc, '🏷 Global Vattenmärke & Timer', 'Stäng', [
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'label', {text: 'Vattenmärke (ärvs till alla öppna flikar)'}),
    el(doc, 'select', {id: 's-wm-preset'}, [
     el(doc, 'option', {value: 'none', selected: wm.preset === 'none', text: 'Inget'}),
     el(doc, 'option', {value: 'consid', selected: wm.preset === 'consid', text: 'Consid-logotyp'}),
     el(doc, 'option', {value: 'text', selected: wm.preset === 'text', text: 'Valfri text'})
    ]),
    el(doc, 'input', {id: 's-wm-text', type: 'text', placeholder: 'Vattenmärkestext…', value: wm.text || ''})
   ]),
   el(doc, 'div', {style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap'}, [
    el(doc, 'span', {style: 'font-size:12px', text: 'Global Timer:'}),
    el(doc, 'button', {type: 'button', class: 's-btn', 'data-timer-min': '3', text: '3 min'}),
    el(doc, 'button', {type: 'button', class: 's-btn', 'data-timer-min': '5', text: '5 min'}),
    el(doc, 'button', {type: 'button', class: 's-btn', 'data-timer-min': '10', text: '10 min'}),
    el(doc, 'button', {type: 'button', class: 's-btn', 'data-timer-min': '0', text: 'Stoppa'})
   ]),
   el(doc, 'div', {style: 'display:flex;justify-content:flex-end'}, [
    el(doc, 'button', {type: 'button', class: 's-btn primary', 'data-save-wm': true, text: 'Verkställ på alla paneler'})
   ])
  ]);
 }

 if (kind === 'presets') {
  const presets = (studio.doc.presets || []).map(p =>
   el(doc, 'button', {
    type: 'button',
    class: 's-btn',
    'data-load-preset': p.id,
    text: `📂 ${p.name} (${p.tabs?.length || 0} flikar · ${p.layout})`
   })
  );
  return buildModalShell(doc, '💾 Workspace-presets', 'Stäng', [
   el(doc, 'div', {class: 's-field'}, [
    el(doc, 'label', {text: 'Spara nuvarande flikar + split-layout'}),
    el(doc, 'div', {style: 'display:flex;gap:8px'}, [
     el(doc, 'input', {id: 's-preset-name', type: 'text', placeholder: 'T.ex. Veckomöte: Notes + Deck + Pulse', style: 'flex:1'}),
     el(doc, 'button', {type: 'button', class: 's-btn primary', 'data-save-preset': true, text: 'Spara'})
    ])
   ]),
   el(
    doc,
    'div',
    {style: 'display:flex;flex-direction:column;gap:6px'},
    presets.length ? presets : [el(doc, 'span', {style: 'color:#94a3b8;font-size:12.5px', text: 'Inga sparade presets ännu.'})]
   )
  ]);
 }

 if (kind === 'report') {
  const docs = studio.collectPaneDocs();
  const content = studio.reportTab === 'md' ? studioToMarkdown(studio.doc, docs) : studioToHtml(studio.doc, docs);
  return buildModalShell(doc, '📄 Samlad Studio-rapport', 'Stäng', [
   el(doc, 'div', {style: 'display:flex;gap:6px'}, [
    el(doc, 'button', {type: 'button', class: `s-btn ${studio.reportTab === 'html' ? 'on' : ''}`, 'data-rep-tab': 'html', text: 'HTML'}),
    el(doc, 'button', {type: 'button', class: `s-btn ${studio.reportTab === 'md' ? 'on' : ''}`, 'data-rep-tab': 'md', text: 'Markdown'})
   ]),
   el(doc, 'textarea', {
    rows: '10',
    readOnly: true,
    value: content,
    style:
     'background:var(--surface-2,rgba(255,255,255,0.06));color:var(--text,#f8fafc);border:1px solid var(--border,rgba(255,255,255,0.16));border-radius:8px;padding:10px;font-size:12px',
    text: content
   }),
   el(doc, 'div', {style: 'display:flex;justify-content:flex-end'}, [
    el(doc, 'button', {type: 'button', class: 's-btn primary', 'data-copy-report': true, text: 'Kopiera samlad rapport'})
   ])
  ]);
 }

 if (kind === 'transfer-mode' && studio.pendingTransfer) {
  const targetTool = studio.pendingTransfer.targetTool;
  const targetLabel = TOOL_META[targetTool]?.label || targetTool;
  const preTabId = studio.pendingTransfer.targetTabId;
  const openTabs = (studio.doc.tabs || []).filter(t => t.roomId !== studio.pendingTransfer.sourceRoomId);
  const defaultTab = (preTabId && openTabs.find(t => t.tabId === preTabId)) || openTabs.find(t => t.tool === targetTool) || null;
  const defaultDest = defaultTab ? `tab:${defaultTab.tabId}` : `new:${targetTool}`;
  const selectChildren = [];
  if (openTabs.length) {
   selectChildren.push(
    el(
     doc,
     'optgroup',
     {label: 'Öppna flikar'},
     openTabs.map(t =>
      el(doc, 'option', {
       value: `tab:${t.tabId}`,
       selected: defaultDest === `tab:${t.tabId}`,
       text: `${t.title} (${TOOL_META[t.tool]?.label || t.tool})`
      })
     )
    )
   );
  }
  selectChildren.push(
   el(
    doc,
    'optgroup',
    {label: 'Skapa ny flik'},
    Object.entries(TOOL_META).map(([k, m]) => el(doc, 'option', {value: `new:${k}`, selected: defaultDest === `new:${k}`, text: `+ Ny ${m.label}-flik`}))
   )
  );
  return buildModalShell(doc, `Överför till Concept | ${targetLabel}`, 'Avbryt', [
   el(doc, 'div', {class: 's-field'}, [el(doc, 'label', {text: 'Målflik'}), el(doc, 'select', {id: 's-xfer-dest'}, selectChildren)]),
   el(doc, 'p', {style: 'margin:0;color:var(--muted);font-size:12.5px', text: 'Välj hur objektet ska länkas in:'}),
   el(doc, 'div', {class: 's-tool-grid', style: 'grid-template-columns:1fr 1fr'}, [
    el(doc, 'button', {type: 'button', class: 's-tool-card', 'data-transfer-mode': 'copy'}, [
     el(doc, 'strong', {text: '📋 Fristående kopia'}),
     el(doc, 'span', {style: 'font-size:11.5px;color:var(--muted)', text: 'Kopierar innehållet som eget objekt. Ändringar i källan påverkar inte kopian.'})
    ]),
    el(doc, 'button', {type: 'button', class: 's-tool-card on', 'data-transfer-mode': 'live'}, [
     el(doc, 'strong', {text: '⚡ Live-länk (pekare)'}),
     el(doc, 'span', {style: 'font-size:11.5px;color:var(--muted)', text: 'Pekar direkt på källobjektet och uppdateras automatiskt i realtid när du skriver.'})
    ])
   ])
  ]);
 }

 return null;
}

export {toolFullName};
