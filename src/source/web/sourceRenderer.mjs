// Pure DOM-renderare för arbetsyta, kort, galleri, tabell & träd i <emergens-source> (noll innerHTML, < 700 rader).

import {UNBOUND_DRAFT_LABEL} from '../../core/conceptLifecycle.mjs';
import {sanitizeImageUrl, sanitizeUrl} from '../../core/sanitize.mjs';
import {evaluateSourceView, SOURCE_VIEW_MODES} from '../model.mjs';
import {
 KIND_ICONS,
 KIND_LABELS,
 QUICK_FILTER_KINDS,
 VIEW_MODE_LABELS,
 buildObjectDetailLines,
 formatKpiLine,
 isAttachmentSourceObject,
 isSignalSourceObject,
 toSourceAttachmentSummary
} from './sourceMediaController.mjs';
import {el, renderBulkDockNode, renderInspectorNode, renderSourceModalNode} from './sourceModalRenderer.mjs';

export function renderKindVisualNode(doc, o, mode, {canMutate = false} = {}) {
 const f = o.fields || {};
 const att = toSourceAttachmentSummary(o);
 if (o.kind === 'photo') {
  if (att?.url) return null;
  return canMutate
   ? el(doc, 'button', {type: 'button', class: 'src-photo-placeholder', 'data-attach-media': o.id, text: '🖼 Klicka eller släpp bild här…'})
   : el(doc, 'div', {class: 'src-photo-placeholder', text: '🖼 Ingen bild uppladdad ännu'});
 }
 if (o.kind === 'kpi') {
  const rawVal = f.value ?? '';
  const numVal = Number(rawVal);
  const numTgt = Number(f.target);
  const hasNumeric = rawVal !== '' && Number.isFinite(numVal);
  const pct = hasNumeric && Number.isFinite(numTgt) && numTgt > 0 ? Math.max(0, Math.min(100, Math.round((numVal / numTgt) * 100))) : null;
  const trendStr = String(f.trend || '');
  const trendCls = trendStr.startsWith('-') || trendStr.includes('↓') ? 'down' : trendStr ? 'up' : '';
  const block = el(doc, 'div', {class: 'src-kpi-block'}, [
   el(doc, 'div', {class: 'src-kpi-main'}, [
    el(doc, 'strong', {class: 'src-kpi-val'}, [
     doc.createTextNode(rawVal !== '' ? String(rawVal) : '–'),
     f.unit ? el(doc, 'span', {class: 'src-kpi-unit', text: ` ${f.unit}`}) : null
    ]),
    trendStr ? el(doc, 'span', {class: `src-kpi-trend ${trendCls}`, text: trendStr}) : null,
    canMutate && hasNumeric
     ? el(doc, 'span', {class: 'src-kpi-stepper'}, [
        el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-kpi-step': '-1', 'data-obj-id': o.id, title: 'Minska värde med 1', text: '−1'}),
        el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-kpi-step': '1', 'data-obj-id': o.id, title: 'Öka värde med 1', text: '+1'})
       ])
     : null
   ])
  ]);
  if (pct !== null) {
   block.append(el(doc, 'div', {class: 'src-kpi-prog', title: `Måluppfyllelse ${pct}%`}, el(doc, 'div', {class: 'src-kpi-prog-fill', style: `width:${pct}%`})));
  }
  if (f.target || f.period) {
   block.append(
    el(doc, 'div', {class: 'src-kpi-meta', text: [f.target ? `Mål: ${f.target}${f.unit ? ` ${f.unit}` : ''}` : '', f.period].filter(Boolean).join(' · ')})
   );
  }
  return block;
 }
 if (o.kind === 'event' && (f.date || f.location || f.owner)) {
  return el(doc, 'div', {class: 'src-meta-pills'}, [
   f.date ? el(doc, 'span', {class: 'src-meta-pill', text: `📅 ${f.date}`}) : null,
   f.location ? el(doc, 'span', {class: 'src-meta-pill', text: `📍 ${f.location}`}) : null,
   f.owner ? el(doc, 'span', {class: 'src-meta-pill', text: `👤 ${f.owner}`}) : null
  ]);
 }
 if (o.kind === 'person' && (f.role || f.office || f.email)) {
  const initials = String(o.title || '?')
   .split(/\s+/)
   .slice(0, 2)
   .map(w => w[0]?.toUpperCase() || '')
   .join('');
  return el(doc, 'div', {class: 'src-person-row'}, [
   !att?.url ? el(doc, 'span', {class: 'src-avatar', text: initials || '👤'}) : null,
   el(doc, 'div', {class: 'src-person-meta'}, [
    f.role ? el(doc, 'strong', {text: f.role}) : null,
    f.office || f.email ? el(doc, 'span', {text: [f.office, f.email].filter(Boolean).join(' · ')}) : null
   ])
  ]);
 }
 if (o.kind === 'file' && att?.url) {
  const safeHref = sanitizeUrl(att.url);
  return el(
   doc,
   'div',
   {class: 'src-meta-pills'},
   safeHref
    ? el(doc, 'a', {class: 'src-meta-pill', href: safeHref, target: '_blank', rel: 'noopener', text: `📎 ${att.filename || 'Öppna bilaga'} ↗`})
    : el(doc, 'span', {class: 'src-meta-pill', text: `📎 ${att.filename || 'Bilaga (ogiltig länk)'}`})
  );
 }
 if (mode !== 'gallery' && (o.tags || []).length) {
  return el(
   doc,
   'div',
   {class: 'src-meta-pills'},
   o.tags.slice(0, 4).map(t => el(doc, 'span', {class: 'src-meta-pill', text: `#${t}`}))
  );
 }
 return null;
}

export function renderObjectCardNode(doc, o, mode, {selected, inspected, canMutate}) {
 const imgUrl = sanitizeImageUrl(o.media?.[0]?.url || '');
 const isApproved = o.status === 'approved';
 const isPublic = o.visibility === 'public-approved';
 const nextVis = isPublic ? 'org' : 'public-approved';
 const visLabel = isPublic ? '🌐 Publik' : o.visibility === 'private' || o.visibilityPartition === 'private' ? '🔒 Privat' : '🏢 Kontor';
 const att = toSourceAttachmentSummary(o);

 const card = el(doc, 'article', {class: `src-card ${selected ? 'is-selected' : ''} ${inspected ? 'is-inspected' : ''}`, 'data-obj-card': o.id});
 card.append(
  el(doc, 'label', {class: 'src-check-wrap', title: 'Markera för massåtgärd eller export'}, [
   el(doc, 'input', {type: 'checkbox', class: 'src-card-check', 'data-select-obj': o.id, checked: selected, 'aria-label': `Markera ${o.title}`})
  ])
 );
 if (imgUrl) {
  card.append(
   el(doc, 'div', {class: 'src-card-img-wrap'}, [
    el(doc, 'img', {class: 'src-card-img', 'data-src-enlarge': o.id, src: imgUrl, alt: o.title}),
    el(doc, 'button', {type: 'button', class: 'src-img-zoom-btn', 'data-src-enlarge': o.id, title: 'Förstora bild', text: '⤢'})
   ])
  );
 }

 const bodyChildren = [
  el(doc, 'div', {class: 'src-card-top'}, [
   el(doc, 'h3', {class: 'src-card-title', text: `${KIND_ICONS[o.kind] || '🗂'} ${o.title}`}),
   canMutate
    ? el(doc, 'button', {
       type: 'button',
       class: `src-star-btn${o.starred ? ' on' : ''}`,
       'data-star-obj': o.id,
       'data-next-star': o.starred ? '0' : '1',
       title: o.starred ? 'Ta bort stjärnmärkning' : 'Stjärnmärk objekt',
       text: o.starred ? '★' : '☆'
      })
    : o.starred
      ? el(doc, 'span', {class: 'src-star-btn on', title: 'Stjärnmärkt', text: '★'})
      : null
  ]),
  renderKindVisualNode(doc, o, mode, {canMutate}),
  mode !== 'gallery' && (o.summary || o.body) ? el(doc, 'p', {class: 'src-card-summary', text: o.summary || (o.body || '').slice(0, 140)}) : null,
  el(doc, 'div', {class: 'src-badges'}, [
   o.category ? el(doc, 'span', {class: 'src-badge', text: o.category}) : null,
   att ? el(doc, 'span', {class: 'src-badge', text: `📎 ${att.filename}`}) : null,
   el(doc, 'span', {class: `src-badge ${isApproved ? 'is-approved' : ''}`, text: isApproved ? '✓ Godkänd' : o.status}),
   el(doc, 'span', {class: `src-badge ${isPublic ? 'is-public' : ''}`, text: visLabel}),
   o.boundConceptId
    ? el(doc, 'span', {class: 'src-badge is-approved', text: `📌 ${o.boundConceptId}`})
    : el(doc, 'span', {class: 'src-badge', text: UNBOUND_DRAFT_LABEL})
  ]),
  el(doc, 'div', {class: 'src-card-actions'}, [
   el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-inspect-obj': o.id, text: '✎ Öppna'}),
   canMutate && !isApproved ? el(doc, 'button', {type: 'button', class: 'src-btn sm primary', 'data-approve-id': o.id, text: '✓ Godkänn'}) : null,
   canMutate
    ? el(doc, 'button', {
       type: 'button',
       class: 'src-btn sm',
       'data-toggle-vis': o.id,
       'data-next-vis': nextVis,
       title: 'Växla synlighet mellan Org och Publikt godkänd',
       text: visLabel
      })
    : null,
   canMutate && !o.boundConceptId ? el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-bind-concept-obj': o.id, text: 'Fäst på Koncept…'}) : null,
   el(doc, 'button', {
    type: 'button',
    class: 'src-btn sm',
    'data-quick-send': o.id,
    'data-target-tool': 'deck',
    title: 'Skicka direkt som slide till Deck',
    text: '→ Deck'
   })
  ])
 ];

 card.append(el(doc, 'div', {class: 'src-card-body'}, bodyChildren));
 return card;
}

export function renderKpiSummaryBarNode(doc, items) {
 const kpis = items.filter(o => o.kind === 'kpi');
 if (!kpis.length) return null;
 return el(
  doc,
  'div',
  {class: 'src-kpi-strip', 'aria-label': 'KPI-översikt'},
  kpis.slice(0, 6).map(k => {
   const f = k.fields || {};
   const val = f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '–';
   return el(doc, 'button', {type: 'button', class: 'src-kpi-tile', 'data-inspect-obj': k.id}, [
    el(doc, 'span', {class: 'src-kpi-tile-label', text: k.title}),
    el(doc, 'strong', {class: 'src-kpi-tile-val'}, [doc.createTextNode(val), f.trend ? el(doc, 'em', {text: ` ${f.trend}`}) : null])
   ]);
  })
 );
}

export function renderCanvasContentNodes(doc, items, mode, host) {
 if (!items.length) {
  return [
   el(doc, 'div', {class: 'src-empty'}, [
    el(doc, 'strong', {text: 'Inga objekt matchar den här vyn ännu'}),
    el(doc, 'p', {
     text: 'Dra och släpp bilder/filer hit, skapa ett KPI/Event/kort eller byt filter i menyn. Endast godkända & publikt markerade objekt syns för QR-gäster.'
    }),
    host.canMutate
     ? el(doc, 'div', {style: 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center'}, [
        el(doc, 'button', {type: 'button', class: 'src-btn primary', 'data-open-modal': 'new-card', text: '+ Skapa objekt'}),
        el(doc, 'button', {type: 'button', class: 'src-btn', 'data-pick-files': true, text: '🖼 Ladda upp bild…'})
       ])
     : null
   ])
  ];
 }
 const out = [];
 const kpiBar = renderKpiSummaryBarNode(doc, items);
 if (kpiBar) out.push(kpiBar);

 if (mode === 'table') {
  const thead = el(
   doc,
   'thead',
   {},
   el(doc, 'tr', {}, [
    el(doc, 'th', {style: 'width:28px'}),
    el(doc, 'th', {text: 'Namn'}),
    el(doc, 'th', {text: 'Typ'}),
    el(doc, 'th', {text: 'Detalj / Värde'}),
    el(doc, 'th', {text: 'Kategori'}),
    el(doc, 'th', {text: 'Status'}),
    el(doc, 'th', {text: 'Synlighet'}),
    el(doc, 'th')
   ])
  );
  const tbody = el(
   doc,
   'tbody',
   {},
   items.map(o => {
    const selected = host.selectedIds.has(o.id);
    const detail = o.kind === 'kpi' ? formatKpiLine(o) : buildObjectDetailLines(o)[0] || '';
    return el(doc, 'tr', {class: `src-table-row ${selected ? 'is-selected' : ''}`, 'data-obj-row': o.id}, [
     el(doc, 'td', {}, el(doc, 'input', {type: 'checkbox', 'data-select-obj': o.id, checked: selected, 'aria-label': `Markera ${o.title}`})),
     el(doc, 'td', {}, [
      el(doc, 'strong', {text: `${KIND_ICONS[o.kind] || '🗂'} ${o.title}`}),
      o.summary ? el(doc, 'div', {style: 'font-size:11.5px;color:var(--suite-muted)', text: o.summary}) : null
     ]),
     el(doc, 'td', {text: KIND_LABELS[o.kind] || o.kind}),
     el(doc, 'td', {text: detail || '–'}),
     el(doc, 'td', {text: o.category || '–'}),
     el(doc, 'td', {text: o.status}),
     el(doc, 'td', {text: o.visibility}),
     el(doc, 'td', {style: 'white-space:nowrap'}, [
      el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-inspect-obj': o.id, text: '✎'}),
      host.canMutate && o.status !== 'approved'
       ? el(doc, 'button', {type: 'button', class: 'src-btn sm primary', 'data-approve-id': o.id, text: '✓ Godkänn'})
       : null
     ])
    ]);
   })
  );
  out.push(el(doc, 'table', {class: 'src-table'}, [thead, tbody]));
  return out;
 }

 if (mode === 'tree') {
  const byParent = new Map();
  for (const o of items) {
   const pid = o.parentId && items.some(x => x.id === o.parentId) ? o.parentId : '__root__';
   if (!byParent.has(pid)) byParent.set(pid, []);
   byParent.get(pid).push(o);
  }
  const treeWrap = el(doc, 'div', {class: 'src-tree'});
  const walk = (pid, depth = 0) => {
   for (const o of byParent.get(pid) || []) {
    treeWrap.append(
     el(doc, 'div', {class: 'src-tree-node', 'data-inspect-obj': o.id, style: `margin-left:${depth * 22}px`}, [
      el(doc, 'div', {}, [
       el(doc, 'strong', {text: `${KIND_ICONS[o.kind] || '🗂'} ${o.title}`}),
       o.summary ? el(doc, 'span', {style: 'opacity:.7', text: ` · ${o.summary}`}) : null
      ]),
      el(doc, 'span', {class: 'src-badge', text: `${o.status} · ${o.visibility}`})
     ])
    );
    walk(o.id, depth + 1);
   }
  };
  walk('__root__', 0);
  out.push(treeWrap);
  return out;
 }

 out.push(
  el(
   doc,
   'div',
   {class: `src-grid ${mode === 'gallery' ? 'is-gallery' : ''}`},
   items.map(o => renderObjectCardNode(doc, o, mode, {selected: host.selectedIds.has(o.id), inspected: host.inspectedId === o.id, canMutate: host.canMutate}))
  )
 );
 return out;
}

export function renderSourceWorkspaceNodes(doc, host) {
 const allObjects = Object.values(host.doc.objects || {});
 const views = Array.isArray(host.doc.views) ? host.doc.views : [];
 const baseEval = evaluateSourceView(host.doc, host.activeViewId);
 const categories = [...new Set(allObjects.map(o => o.category).filter(Boolean))].sort();
 const mode = host.layoutOverride || baseEval.view.layout || 'cards';
 const q = host.searchQuery.trim().toLowerCase();
 const scope = host.curationScope || 'all';
 const afterScopeCatSearch = baseEval.items.filter(o => {
  if (scope === 'attachments' && !isAttachmentSourceObject(o)) return false;
  if (scope === 'signals' && !isSignalSourceObject(o)) return false;
  if (scope === 'unbound' && o.boundConceptId) return false;
  if (host.activeCategory && o.category !== host.activeCategory) return false;
  if (!q) return true;
  return `${o.title} ${o.summary} ${o.body} ${o.category} ${(o.tags || []).join(' ')} ${Object.values(o.fields || {}).join(' ')}`.toLowerCase().includes(q);
 });
 const kindCounts = new Map();
 for (const o of afterScopeCatSearch) kindCounts.set(o.kind, (kindCounts.get(o.kind) || 0) + 1);
 const items = host.activeKindFilter ? afterScopeCatSearch.filter(o => o.kind === host.activeKindFilter) : afterScopeCatSearch;
 const visibleSelectedCount = items.filter(o => host.selectedIds.has(o.id)).length;
 const hasInspector = Boolean(host.inspectedId && host.doc.objects?.[host.inspectedId]);

 const rail = el(doc, 'aside', {class: 'src-rail', 'aria-label': 'Källor, kurering, vyer och kategorier'}, [
  el(doc, 'div', {class: 'src-rail-group'}, [
   el(doc, 'div', {class: 'src-rail-title'}, [
    el(doc, 'span', {text: 'Kurering & Bilagor'}),
    el(doc, 'span', {class: 'src-nav-count', text: String(baseEval.items.length)})
   ]),
   ...[
    {id: 'all', label: 'Alla objekt', count: baseEval.items.length},
    {id: 'attachments', label: '📎 Bilagor & Media', count: baseEval.items.filter(isAttachmentSourceObject).length},
    {id: 'signals', label: '✉ Signaler & Mejl', count: baseEval.items.filter(isSignalSourceObject).length},
    {id: 'unbound', label: `◌ ${UNBOUND_DRAFT_LABEL}`, count: baseEval.items.filter(o => !o.boundConceptId).length}
   ].map(entry =>
    el(doc, 'button', {type: 'button', class: `src-nav-btn ${scope === entry.id ? 'on' : ''}`, 'data-curation-scope': entry.id}, [
     el(doc, 'span', {text: entry.label}),
     el(doc, 'span', {class: 'src-nav-count', text: String(entry.count)})
    ])
   ),
   el(doc, 'div', {class: 'src-rail-divider'})
  ]),
  el(doc, 'div', {class: 'src-rail-group'}, [
   el(doc, 'div', {class: 'src-rail-title'}, [
    el(doc, 'span', {text: 'Källor'}),
    el(doc, 'span', {style: 'display:inline-flex;gap:4px'}, [
     el(doc, 'button', {
      type: 'button',
      class: 'src-btn sm',
      'data-hub-home': true,
      title: 'Alla källor',
      style: 'padding:1px 6px;font-size:10.5px',
      text: 'Hub'
     }),
     el(doc, 'button', {
      type: 'button',
      class: 'src-btn sm primary',
      'data-open-modal': 'new-source',
      title: 'Skapa ny källa',
      style: 'padding:1px 6px;font-size:11px',
      text: '+'
     })
    ])
   ]),
   ...[...host.catalog]
    .sort((a, b) => Number(host.isSourceStarred(b)) - Number(host.isSourceStarred(a)))
    .slice(0, 12)
    .map(src => {
     const isStar = host.isSourceStarred(src);
     return el(doc, 'div', {class: 'src-rail-row'}, [
      el(doc, 'button', {type: 'button', class: `src-nav-btn ${src.id === host.roomId ? 'on' : ''}`, 'data-open-source': src.id, title: src.title}, [
       el(doc, 'span', {text: src.title || 'Källa'}),
       el(doc, 'span', {class: 'src-nav-count', text: String(Number(src.objectCount || 0))})
      ]),
      el(doc, 'button', {
       type: 'button',
       class: `src-star-btn${isStar ? ' on' : ''}`,
       'data-star-source': src.id,
       title: isStar ? 'Ta bort stjärna' : 'Stjärnmärk källa',
       text: isStar ? '★' : '☆'
      })
     ]);
    }),
   el(doc, 'div', {class: 'src-rail-divider'})
  ]),
  el(doc, 'div', {class: 'src-rail-group'}, [
   el(doc, 'div', {class: 'src-rail-title'}, [
    el(doc, 'span', {text: 'Vyer'}),
    host.canMutate
     ? el(doc, 'button', {
        type: 'button',
        class: 'src-btn sm',
        'data-open-modal': 'new-view',
        title: 'Skapa ny vy',
        style: 'padding:1px 6px;font-size:11px',
        text: '+'
       })
     : null
   ]),
   ...views.map(v => {
    const cnt = evaluateSourceView(host.doc, v.id).total;
    const isBuiltIn = ['v_all', 'v_starred', 'v_approved', 'v_public'].includes(v.id);
    return el(doc, 'div', {class: 'src-rail-row'}, [
     el(doc, 'button', {type: 'button', class: `src-nav-btn ${host.activeViewId === v.id ? 'on' : ''}`, 'data-view-id': v.id}, [
      el(doc, 'span', {text: v.name}),
      el(doc, 'span', {class: 'src-nav-count', text: String(cnt)})
     ]),
     host.canMutate && !isBuiltIn ? el(doc, 'button', {type: 'button', class: 'src-star-btn', 'data-del-view': v.id, title: 'Ta bort vy', text: '×'}) : null
    ]);
   })
  ]),
  categories.length
   ? el(doc, 'div', {class: 'src-rail-group'}, [
      el(doc, 'div', {class: 'src-rail-title'}, el(doc, 'span', {text: 'Kategorier'})),
      el(doc, 'button', {type: 'button', class: `src-nav-btn ${!host.activeCategory ? 'on' : ''}`, 'data-cat': ''}, el(doc, 'span', {text: 'Alla kategorier'})),
      ...categories.map(c =>
       el(doc, 'button', {type: 'button', class: `src-nav-btn ${host.activeCategory === c ? 'on' : ''}`, 'data-cat': c}, el(doc, 'span', {text: c}))
      )
     ])
   : null,
  el(doc, 'div', {class: 'src-rail-group'}, [
   el(doc, 'button', {type: 'button', class: 'src-nav-btn', 'data-toggle-rules': true}, [
    el(doc, 'span', {text: `⚙ Regler (${(host.doc.rules || []).length})`}),
    el(doc, 'span', {text: host.rulesOpen ? '▾' : '▸'})
   ]),
   host.rulesOpen
    ? el(doc, 'div', {class: 'src-rules-drawer'}, [
       ...((host.doc.rules || []).length
        ? (host.doc.rules || []).map(r =>
           el(doc, 'div', {class: 'src-rule-row'}, [
            el(doc, 'div', {}, [
             el(doc, 'strong', {text: r.name}),
             el(doc, 'div', {
              style: 'opacity:.7',
              text: [r.match?.kind && `Typ:${r.match.kind}`, r.set?.category && `→ ${r.set.category}`].filter(Boolean).join(' ')
             })
            ]),
            host.canMutate ? el(doc, 'button', {type: 'button', class: 'src-star-btn', 'data-del-rule': r.id, title: 'Ta bort regel', text: '×'}) : null
           ])
          )
        : [el(doc, 'span', {style: 'opacity:.7', text: 'Inga regler än.'})]),
       host.canMutate
        ? el(doc, 'div', {style: 'display:flex;gap:4px;flex-wrap:wrap'}, [
           el(doc, 'button', {type: 'button', class: 'src-btn sm primary', 'data-open-modal': 'new-rule', text: '+ Ny regel'}),
           (host.doc.rules || []).length
            ? el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-run-rules': true, title: 'Kör alla regler på befintliga objekt', text: '▶ Kör'})
            : null
          ])
        : null
      ])
    : null
  ])
 ]);

 const work = el(doc, 'section', {class: 'src-work', 'data-drop-zone': true}, [
  el(doc, 'div', {class: 'src-drop-overlay', hidden: true, text: 'Släpp bilder eller filer här för att lägga till i Concept | Source'}),
  el(doc, 'header', {class: 'src-strip'}, [
   el(doc, 'input', {
    type: 'search',
    class: 'src-search',
    'data-src-search': true,
    placeholder: `Sök i ${host.doc.title || 'Source'}…`,
    value: host.searchQuery
   }),
   el(doc, 'div', {style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap'}, [
    items.length
     ? el(doc, 'button', {
        type: 'button',
        class: 'src-btn sm',
        'data-select-all': true,
        text: visibleSelectedCount === items.length ? 'Avmarkera alla' : `Markera alla (${items.length})`
       })
     : null,
    el(
     doc,
     'div',
     {class: 'src-seg', role: 'group', 'aria-label': 'Visningsläge'},
     SOURCE_VIEW_MODES.map(m => el(doc, 'button', {type: 'button', class: mode === m ? 'on' : '', 'data-mode-set': m, text: VIEW_MODE_LABELS[m]}))
    ),
    host.canMutate ? el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-open-modal': 'sqlite-connect', text: '🗄️ Databas / SQLite'}) : null,
    host.canMutate
     ? el(doc, 'div', {class: 'src-add-wrap'}, [
        el(doc, 'button', {type: 'button', class: 'src-btn primary', 'data-toggle-add': true, text: '+ Lägg till'}),
        host.addMenuOpen
         ? el(doc, 'div', {class: 'src-popover', role: 'menu'}, [
            el(doc, 'button', {type: 'button', 'data-pick-files': true, text: '🖼 Ladda upp bilder / filer…'}),
            el(doc, 'button', {type: 'button', 'data-open-kind': 'kpi', text: '📊 Nytt KPI-kort'}),
            el(doc, 'button', {type: 'button', 'data-open-kind': 'photo', text: '🖼 Nytt Fotokort'}),
            el(doc, 'button', {type: 'button', 'data-open-kind': 'event', text: '📅 Nytt Event'}),
            el(doc, 'button', {type: 'button', 'data-open-kind': 'person', text: '👤 Ny Person'}),
            el(doc, 'button', {type: 'button', 'data-open-kind': 'mail', text: '✉ Ny Mejlsignal'}),
            el(doc, 'button', {type: 'button', 'data-open-kind': 'decision', text: '⚖ Nytt Beslut'}),
            el(doc, 'button', {type: 'button', 'data-open-kind': 'card', text: '✦ Nytt kort / anteckning'}),
            el(doc, 'button', {type: 'button', 'data-sync-folder': true, text: '📁 Synka lokal mapp…'}),
            el(doc, 'button', {type: 'button', 'data-open-modal': 'sqlite-connect', text: '🗄️ Koppla databas / SQLite'}),
            el(doc, 'button', {type: 'button', 'data-open-modal': 'ingest', text: '⚡ Ta emot JSON / Webhook'})
           ])
         : null
       ])
     : null,
    host.canMutate ? el(doc, 'input', {type: 'file', multiple: true, hidden: true, 'data-file-input': true, accept: 'image/*,.md,.txt,.json,.pdf'}) : null,
    host.canMutate ? el(doc, 'input', {type: 'file', hidden: true, 'data-attach-input': true, accept: 'image/*,.pdf,.md,.txt,.json'}) : null
   ])
  ]),
  el(doc, 'div', {class: 'src-kind-bar', 'aria-label': 'Snabbfilter på typ'}, [
   el(doc, 'button', {
    type: 'button',
    class: `src-kind-chip ${!host.activeKindFilter ? 'on' : ''}`,
    'data-kind-filter': '',
    text: `Alla (${afterScopeCatSearch.length})`
   }),
   ...QUICK_FILTER_KINDS.filter(k => kindCounts.get(k) || host.activeKindFilter === k).map(k =>
    el(doc, 'button', {
     type: 'button',
     class: `src-kind-chip ${host.activeKindFilter === k ? 'on' : ''}`,
     'data-kind-filter': k,
     text: `${KIND_ICONS[k] || ''} ${KIND_LABELS[k] || k} (${kindCounts.get(k) || 0})`
    })
   )
  ]),
  host.statusBanner
   ? el(doc, 'div', {
      style: 'padding:7px 18px;font-size:12px;background:rgba(56,189,248,.14);border-bottom:1px solid rgba(56,189,248,.25)',
      text: host.statusBanner
     })
   : null,
  el(doc, 'div', {class: 'src-canvas'}, renderCanvasContentNodes(doc, items, mode, host))
 ]);

 const main = el(doc, 'div', {class: `src-main ${hasInspector ? 'has-inspector' : ''}`}, [
  rail,
  work,
  hasInspector ? renderInspectorNode(doc, host, categories, allObjects) : null
 ]);
 return {items, main, bulkDock: renderBulkDockNode(doc, host, allObjects), modal: renderSourceModalNode(doc, host, categories)};
}
