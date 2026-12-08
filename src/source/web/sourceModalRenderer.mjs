// Pure DOM-renderare för modaler, inspektör, fältformulär, bulk-rad och Hub i <emergens-source> (noll innerHTML, < 700 rader).

import {UNBOUND_DRAFT_LABEL} from '../../core/conceptLifecycle.mjs';
import {sanitizeImageUrl, sanitizeUrl} from '../../core/sanitize.mjs';
import {sourceToCsv, sourceToHtml, sourceToMarkdown} from '../report.mjs';
import {KIND_ICONS, KIND_LABELS} from './sourceMediaController.mjs';
import {renderSourceSqliteModalNode} from './sourceSqliteModal.mjs';

export function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'value') node.value = String(v);
  else if (k === 'checked') node.checked = Boolean(v);
  else if (k === 'selected') node.selected = Boolean(v);
  else if (k === 'disabled') node.disabled = Boolean(v);
  else if (k === 'required') node.required = Boolean(v);
  else if (k === 'hidden') node.hidden = Boolean(v);
  else if (k === 'multiple') node.multiple = Boolean(v);
  else if (k === 'style') node.style.cssText = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const child of Array.isArray(children) ? children : [children]) {
  if (child === null || child === undefined || child === false) continue;
  node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
 }
 return node;
}

export function labeledInput(doc, labelText, attrs) {
 return el(doc, 'label', {class: 'src-field'}, [doc.createTextNode(labelText), el(doc, 'input', attrs)]);
}

export function labeledSelect(doc, labelText, attrs, options) {
 return el(doc, 'label', {class: 'src-field'}, [
  doc.createTextNode(labelText),
  el(
   doc,
   'select',
   attrs,
   options.map(o => el(doc, 'option', {value: o.value, selected: o.selected, text: o.label}))
  )
 ]);
}

export function kindOptions(selectedKind = '') {
 return Object.entries(KIND_LABELS).map(([id, lbl]) => ({value: id, selected: selectedKind === id, label: `${KIND_ICONS[id] || ''} ${lbl}`}));
}

export function renderKindFieldsNode(doc, kind, obj = null, {canMutate = true} = {}) {
 const f = obj?.fields || {};
 const mediaUrl = obj?.media?.[0]?.url || '';
 const box = el(doc, 'div', {class: 'src-kind-box', 'data-kind-fields': kind});
 if (kind === 'kpi') {
  box.append(
   el(doc, 'div', {class: 'src-kind-box-title', text: '📊 KPI-mått & måluppfyllelse'}),
   el(doc, 'div', {class: 'src-form-row'}, [
    labeledInput(doc, 'Värde', {type: 'text', name: 'field_value', value: f.value ?? '', placeholder: 'T.ex. 304 eller 68', disabled: !canMutate}),
    labeledInput(doc, 'Enhet', {type: 'text', name: 'field_unit', value: f.unit ?? '', placeholder: 'MSEK, %, st', disabled: !canMutate})
   ]),
   el(doc, 'div', {class: 'src-form-row'}, [
    labeledInput(doc, 'Mål', {type: 'text', name: 'field_target', value: f.target ?? '', placeholder: 'T.ex. 320', disabled: !canMutate}),
    labeledInput(doc, 'Trend', {type: 'text', name: 'field_trend', value: f.trend ?? '', placeholder: '+12%, ↑, -3%', disabled: !canMutate}),
    labeledInput(doc, 'Period', {type: 'text', name: 'field_period', value: f.period ?? '', placeholder: 'Q4 2026', disabled: !canMutate})
   ])
  );
  return box;
 }
 if (kind === 'photo' || kind === 'file') {
  const safeMediaUrl = kind === 'photo' ? sanitizeImageUrl(mediaUrl) : sanitizeUrl(mediaUrl);
  box.append(el(doc, 'div', {class: 'src-kind-box-title', text: kind === 'photo' ? '🖼 Bild & förhandsvisning' : '📎 Fil & bilaga'}));
  if (safeMediaUrl && kind === 'photo') box.append(el(doc, 'img', {class: 'src-insp-preview', src: safeMediaUrl, alt: obj?.title || 'Förhandsvisning'}));
  box.append(
   el(doc, 'div', {class: 'src-form-row'}, [
    labeledInput(doc, `Ladda upp ${kind === 'photo' ? 'bild' : 'fil'}`, {
     type: 'file',
     'data-modal-file': true,
     accept: kind === 'photo' ? 'image/*' : 'image/*,.pdf,.md,.txt,.json',
     disabled: !canMutate
    }),
    labeledInput(doc, 'Eller klistra in URL', {
     type: 'text',
     name: 'media_url',
     value: safeMediaUrl,
     placeholder: 'https://… eller /api/blobs/…',
     disabled: !canMutate
    })
   ])
  );
  return box;
 }
 if (kind === 'event') {
  box.append(
   el(doc, 'div', {class: 'src-kind-box-title', text: '📅 Eventdetaljer'}),
   el(doc, 'div', {class: 'src-form-row'}, [
    labeledInput(doc, 'Datum & tid', {type: 'text', name: 'field_date', value: f.date ?? '', placeholder: '2026-12-12 18:00', disabled: !canMutate}),
    labeledInput(doc, 'Plats', {type: 'text', name: 'field_location', value: f.location ?? '', placeholder: 'Kontoret Kristianstad', disabled: !canMutate})
   ]),
   el(doc, 'div', {class: 'src-form-row'}, [
    labeledInput(doc, 'Ansvarig', {type: 'text', name: 'field_owner', value: f.owner ?? '', placeholder: 'Namn / team', disabled: !canMutate}),
    labeledInput(doc, 'Länk (valfri)', {type: 'text', name: 'field_link', value: f.link ?? '', placeholder: 'https://…', disabled: !canMutate})
   ])
  );
  return box;
 }
 if (kind === 'person') {
  box.append(
   el(doc, 'div', {class: 'src-kind-box-title', text: '👤 Personuppgifter'}),
   el(doc, 'div', {class: 'src-form-row'}, [
    labeledInput(doc, 'Roll', {type: 'text', name: 'field_role', value: f.role ?? '', placeholder: 'Kontorschef, Utvecklare…', disabled: !canMutate}),
    labeledInput(doc, 'Kontor', {type: 'text', name: 'field_office', value: f.office ?? '', placeholder: 'Kristianstad', disabled: !canMutate})
   ]),
   el(doc, 'div', {class: 'src-form-row'}, [
    labeledInput(doc, 'E-post', {type: 'text', name: 'field_email', value: f.email ?? '', placeholder: 'namn@consid.se', disabled: !canMutate}),
    labeledInput(doc, 'Team / Kompetens', {type: 'text', name: 'field_team', value: f.team ?? '', placeholder: 'Platform, Design…', disabled: !canMutate})
   ])
  );
  return box;
 }
 if (kind === 'mail') {
  box.append(
   el(doc, 'div', {class: 'src-kind-box-title', text: '✉ Mejlsignal'}),
   el(doc, 'div', {class: 'src-form-row'}, [
    labeledInput(doc, 'Avsändare', {type: 'text', name: 'field_sender', value: f.sender ?? '', placeholder: 'namn@consid.se', disabled: !canMutate}),
    labeledInput(doc, 'Ämne', {type: 'text', name: 'field_subject', value: f.subject ?? '', placeholder: 'Ämnesrad…', disabled: !canMutate})
   ])
  );
  return box;
 }
 return null;
}

export function renderInspectorNode(doc, host, categories = [], allObjects = []) {
 if (!host.inspectedId || !host.doc?.objects?.[host.inspectedId]) return null;
 const o = host.doc.objects[host.inspectedId];
 const tagsStr = (o.tags || []).join(', ');
 const parentOptions = allObjects.filter(x => x.id !== o.id).slice(0, 80);
 const canEdit = host.canMutate;
 const form = el(doc, 'form', {class: 'src-insp-form', 'data-form': 'edit-object', 'data-edit-id': o.id}, [
  labeledInput(doc, 'Titel', {type: 'text', name: 'title', required: true, value: o.title, disabled: !canEdit}),
  el(doc, 'div', {class: 'src-form-row'}, [
   labeledSelect(doc, 'Typ', {name: 'kind', 'data-inspector-kind': true, disabled: !canEdit}, kindOptions(o.kind)),
   labeledSelect(doc, 'Status', {name: 'status', disabled: !canEdit}, [
    {value: 'inbox', selected: o.status === 'inbox', label: 'Inkorg'},
    {value: 'approved', selected: o.status === 'approved', label: '✓ Godkänd'},
    {value: 'archived', selected: o.status === 'archived', label: 'Arkiverad'},
    {value: 'hidden', selected: o.status === 'hidden', label: 'Dold'}
   ])
  ]),
  el(doc, 'div', {class: 'src-form-row'}, [
   labeledSelect(doc, 'Synlighet', {name: 'visibility', disabled: !canEdit}, [
    {value: 'org', selected: o.visibility === 'org', label: '🏢 Intern (Org)'},
    {value: 'public-approved', selected: o.visibility === 'public-approved', label: '🌐 Publikt godkänd'},
    {value: 'private', selected: o.visibility === 'private', label: '🔒 Privat'}
   ]),
   labeledInput(doc, 'Kategori', {
    type: 'text',
    name: 'category',
    list: 'src-cat-list',
    value: o.category || '',
    placeholder: 'T.ex. AW & Event',
    disabled: !canEdit
   })
  ]),
  renderKindFieldsNode(doc, o.kind, o, {canMutate: canEdit}),
  labeledInput(doc, 'Sammanfattning', {type: 'text', name: 'summary', value: o.summary || '', placeholder: 'Kort sammanfattning…', disabled: !canEdit}),
  el(doc, 'label', {class: 'src-field'}, [
   doc.createTextNode('Brödtext / anteckningar'),
   el(doc, 'textarea', {name: 'body', rows: '4', placeholder: 'Detaljerad beskrivning…', disabled: !canEdit, text: o.body || ''})
  ]),
  el(doc, 'div', {class: 'src-form-row'}, [
   labeledInput(doc, 'Taggar (kommaseparerade)', {type: 'text', name: 'tags', value: tagsStr, placeholder: 'aw, q4, kundcase', disabled: !canEdit}),
   labeledSelect(doc, 'Förälder (Trädvy)', {name: 'parentId', disabled: !canEdit}, [
    {value: '', selected: !o.parentId, label: 'Ingen (rotnivå)'},
    ...parentOptions.map(p => ({value: p.id, selected: o.parentId === p.id, label: p.title}))
   ])
  ]),
  el(doc, 'div', {class: 'src-form-row'}, [
   labeledInput(doc, 'Kopplat Koncept-ID', {
    type: 'text',
    name: 'boundConceptId',
    value: o.boundConceptId || '',
    placeholder: UNBOUND_DRAFT_LABEL,
    disabled: !canEdit
   }),
   labeledSelect(doc, 'Säkerhetspartition', {name: 'visibilityPartition', disabled: !canEdit}, [
    {value: 'office', selected: (o.visibilityPartition || 'office') === 'office', label: '🏢 Kontoret'},
    {value: 'shared', selected: o.visibilityPartition === 'shared', label: '👥 Delat'},
    {value: 'private', selected: o.visibilityPartition === 'private', label: '🔒 Privat'}
   ])
  ]),
  el(
   doc,
   'datalist',
   {id: 'src-cat-list'},
   categories.map(c => el(doc, 'option', {value: c}))
  ),
  canEdit
   ? el(doc, 'div', {class: 'src-insp-foot'}, [
      el(doc, 'div', {style: 'display:flex;gap:6px'}, [
       el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-duplicate-obj': o.id, text: 'Duplicera'}),
       el(doc, 'button', {type: 'button', class: 'src-btn sm danger', 'data-delete-obj': o.id, text: 'Ta bort'})
      ]),
      el(doc, 'button', {type: 'submit', class: 'src-btn primary', text: 'Spara ändringar'})
     ])
   : null
 ]);

 return el(doc, 'aside', {class: 'src-inspector', role: 'dialog', 'aria-label': `Redigera ${o.title}`}, [
  el(doc, 'div', {class: 'src-insp-head'}, [
   el(doc, 'div', {style: 'min-width:0'}, [
    el(doc, 'span', {class: 'src-badge', text: `${KIND_ICONS[o.kind] || '🗂'} ${KIND_LABELS[o.kind] || o.kind}`}),
    el(doc, 'strong', {class: 'src-insp-title', text: o.title})
   ]),
   el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-close-inspector': true, title: 'Stäng (Esc)', text: '✕'})
  ]),
  el(doc, 'div', {class: 'src-insp-quick'}, [
   el(doc, 'button', {
    type: 'button',
    class: `src-btn sm ${o.starred ? 'primary' : ''}`,
    'data-star-obj': o.id,
    'data-next-star': o.starred ? '0' : '1',
    disabled: !canEdit,
    text: o.starred ? '★ Stjärnmärkt' : '☆ Stjärna'
   }),
   el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-quick-send': o.id, 'data-target-tool': 'deck', text: '→ Deck'}),
   el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-quick-send': o.id, 'data-target-tool': 'board', text: '→ Board'}),
   el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-quick-send': o.id, 'data-target-tool': 'notes', text: '→ Notes'}),
   el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-quick-send': o.id, 'data-target-tool': 'ark', text: '→ Ark'}),
   el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-copy-obj-md': o.id, title: 'Kopiera objektet som Markdown', text: '📋 Kopiera'})
  ]),
  form
 ]);
}

export function renderBulkDockNode(doc, host, allObjects) {
 const ids = [...host.selectedIds].filter(id => allObjects.some(o => o.id === id));
 if (!ids.length) return null;
 const actions = [
  ...(host.canMutate
   ? [
      {id: 'approve', label: '✓ Godkänn'},
      {id: 'public', label: '🌐 Publik'}
     ]
   : []),
  {id: 'to-deck', label: '→ Deck'},
  {id: 'to-board', label: '→ Board'},
  {id: 'to-notes', label: '→ Notes'},
  {id: 'to-ark', label: '→ Ark'},
  ...(host.canMutate ? [{id: 'delete', label: 'Ta bort', danger: true}] : [])
 ];
 return el(
  doc,
  'div',
  {class: 'src-bulk-dock'},
  el(doc, 'div', {class: 'suite-bulk-bar'}, [
   el(doc, 'span', {class: 'suite-bulk-count', text: `${ids.length} valda`}),
   ...actions.map(a => el(doc, 'button', {type: 'button', class: `suite-bulk-btn${a.danger ? ' is-danger' : ''}`, 'data-bulk-act': a.id, text: a.label})),
   el(doc, 'button', {type: 'button', class: 'suite-bulk-clear', 'data-bulk-act': 'clear', title: 'Rensa markering', text: '✕'})
  ])
 );
}

export function renderSourceModalNode(doc, host, categories = []) {
 const mk = host.modalKind;
 if (!mk) return null;
 if (mk === 'bind-concept') {
  const obj = host.doc?.objects?.[host.bindingObjectId];
  if (!obj) return null;
  return el(
   doc,
   'div',
   {class: 'src-modal-bg'},
   el(doc, 'form', {class: 'src-modal', 'data-form': 'bind-concept', 'data-bind-obj-id': obj.id}, [
    el(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center'}, [
     el(doc, 'strong', {text: '📌 Fäst på Koncept…'}),
     el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-close-modal': true, text: '✕'})
    ]),
    el(doc, 'p', {style: 'margin:0;font-size:12.5px;color:var(--suite-muted)', text: `Koppla "${obj.title}" till ett Koncept.`}),
    labeledInput(doc, 'Koncept-ID eller namn', {
     type: 'text',
     name: 'boundConceptId',
     required: true,
     value: obj.boundConceptId || '',
     placeholder: 'T.ex. manadsmote_dec'
    }),
    el(doc, 'div', {style: 'display:flex;justify-content:flex-end;gap:8px'}, [
     el(doc, 'button', {type: 'button', class: 'src-btn', 'data-close-modal': true, text: 'Avbryt'}),
     el(doc, 'button', {type: 'submit', class: 'src-btn primary', text: 'Fäst på Koncept ✓'})
    ])
   ])
  );
 }
 if (mk === 'new-card') {
  const k = host.draftKind || 'card';
  return el(
   doc,
   'div',
   {class: 'src-modal-bg'},
   el(doc, 'form', {class: 'src-modal', 'data-form': 'new-card'}, [
    el(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center'}, [
     el(doc, 'strong', {text: 'Nytt objekt i Concept | Source'}),
     el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-close-modal': true, text: '✕'})
    ]),
    el(doc, 'div', {class: 'src-form-row'}, [
     el(doc, 'label', {class: 'src-field', style: 'flex:2'}, [
      doc.createTextNode('Titel'),
      el(doc, 'input', {type: 'text', name: 'title', required: true, placeholder: 'T.ex. Kvartalets omsättning eller Sommar-AW'})
     ]),
     el(doc, 'label', {class: 'src-field', style: 'flex:1'}, [
      doc.createTextNode('Typ'),
      el(
       doc,
       'select',
       {name: 'kind', 'data-draft-kind': true},
       kindOptions(k).map(o => el(doc, 'option', {value: o.value, selected: o.selected, text: o.label}))
      )
     ])
    ]),
    renderKindFieldsNode(doc, k, null, {canMutate: true}) || el(doc, 'div', {'data-kind-fields': true}),
    labeledInput(doc, 'Sammanfattning', {type: 'text', name: 'summary', placeholder: 'Kort beskrivning…'}),
    el(doc, 'label', {class: 'src-field'}, [
     doc.createTextNode('Brödtext (valfri)'),
     el(doc, 'textarea', {name: 'body', rows: '2', placeholder: 'Mer kontext eller anteckningar…'})
    ]),
    el(doc, 'div', {class: 'src-form-row'}, [
     labeledInput(doc, 'Kategori', {type: 'text', name: 'category', list: 'src-cat-list', value: host.activeCategory, placeholder: 'T.ex. AW & Event'}),
     labeledInput(doc, 'Taggar', {type: 'text', name: 'tags', placeholder: 't.ex. q4, kundcase'})
    ]),
    el(doc, 'div', {class: 'src-form-row'}, [
     labeledSelect(doc, 'Status', {name: 'status'}, [
      {value: 'approved', selected: true, label: '✓ Godkänd direkt'},
      {value: 'inbox', selected: false, label: 'Inkorg (granskas)'}
     ]),
     labeledSelect(doc, 'Synlighet', {name: 'visibility'}, [
      {value: 'org', selected: true, label: '🏢 Intern (Org)'},
      {value: 'public-approved', selected: false, label: '🌐 Publikt godkänd'},
      {value: 'private', selected: false, label: '🔒 Privat'}
     ])
    ]),
    el(
     doc,
     'datalist',
     {id: 'src-cat-list'},
     categories.map(c => el(doc, 'option', {value: c}))
    ),
    el(doc, 'div', {style: 'display:flex;justify-content:flex-end;gap:8px'}, [
     el(doc, 'button', {type: 'button', class: 'src-btn', 'data-close-modal': true, text: 'Avbryt'}),
     el(doc, 'button', {type: 'submit', class: 'src-btn primary', text: 'Skapa & spara'})
    ])
   ])
  );
 }
 if (mk === 'new-view') {
  return el(
   doc,
   'div',
   {class: 'src-modal-bg'},
   el(doc, 'form', {class: 'src-modal', 'data-form': 'new-view'}, [
    el(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center'}, [
     el(doc, 'strong', {text: 'Skapa sparad vy'}),
     el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-close-modal': true, text: '✕'})
    ]),
    labeledInput(doc, 'Namn på vy', {type: 'text', name: 'name', required: true, placeholder: 'T.ex. Q4 KPI:er eller AW-foton'}),
    el(doc, 'div', {class: 'src-form-row'}, [
     labeledSelect(doc, 'Layout', {name: 'layout'}, [
      {value: 'cards', label: 'Kort'},
      {value: 'gallery', label: 'Galleri'},
      {value: 'table', label: 'Tabell'},
      {value: 'tree', label: 'Träd'}
     ]),
     labeledSelect(doc, 'Sortering', {name: 'sort'}, [
      {value: 'newest', label: 'Senaste först'},
      {value: 'oldest', label: 'Äldsta först'},
      {value: 'title', label: 'A–Ö'}
     ])
    ]),
    el(doc, 'div', {class: 'src-form-row'}, [
     labeledSelect(doc, 'Filtrera typ', {name: 'kind'}, [{value: '', label: 'Alla typer'}, ...kindOptions()]),
     labeledSelect(doc, 'Filtrera status', {name: 'status'}, [
      {value: '', label: 'Alla'},
      {value: 'approved', label: 'Endast godkända'},
      {value: 'inbox', label: 'Endast inkorg'}
     ])
    ]),
    el(doc, 'div', {class: 'src-form-row'}, [
     labeledSelect(doc, 'Filtrera synlighet', {name: 'visibility'}, [
      {value: '', label: 'Alla'},
      {value: 'org', label: 'Intern (Org)'},
      {value: 'public-approved', label: 'Publikt godkänd'}
     ]),
     labeledInput(doc, 'Kategori', {type: 'text', name: 'category', placeholder: 'Valfri kategori'})
    ]),
    el(doc, 'label', {style: 'display:flex;align-items:center;gap:8px;font-size:12.5px'}, [
     el(doc, 'input', {type: 'checkbox', name: 'starred', value: '1'}),
     doc.createTextNode(' Visa endast ★ stjärnmärkta objekt')
    ]),
    el(doc, 'div', {style: 'display:flex;justify-content:flex-end;gap:8px'}, [
     el(doc, 'button', {type: 'button', class: 'src-btn', 'data-close-modal': true, text: 'Avbryt'}),
     el(doc, 'button', {type: 'submit', class: 'src-btn primary', text: 'Spara vy'})
    ])
   ])
  );
 }
 if (mk === 'new-rule') {
  return el(
   doc,
   'div',
   {class: 'src-modal-bg'},
   el(doc, 'form', {class: 'src-modal', 'data-form': 'new-rule'}, [
    el(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center'}, [
     el(doc, 'strong', {text: 'Skapa automatisk regel'}),
     el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-close-modal': true, text: '✕'})
    ]),
    labeledInput(doc, 'Regelnamn', {type: 'text', name: 'name', required: true, placeholder: 'T.ex. Foton till AW & Event'}),
    el(doc, 'div', {class: 'src-form-row'}, [
     labeledSelect(doc, 'Matcha typ', {name: 'matchKind'}, [{value: '', label: 'Valfri typ'}, ...kindOptions()]),
     labeledInput(doc, 'Matcha text i titel', {type: 'text', name: 'titleContains', placeholder: 't.ex. aw'}),
     labeledInput(doc, 'Matcha tagg', {type: 'text', name: 'matchTag', placeholder: 't.ex. event'})
    ]),
    el(doc, 'div', {class: 'src-form-row'}, [
     labeledInput(doc, 'Sätt kategori', {type: 'text', name: 'setCategory', placeholder: 'AW & Event'}),
     labeledInput(doc, 'Lägg till taggar', {type: 'text', name: 'addTags', placeholder: 'aw, event'})
    ]),
    el(doc, 'div', {class: 'src-form-row'}, [
     labeledSelect(doc, 'Sätt status', {name: 'setStatus'}, [
      {value: '', label: 'Oförändrad'},
      {value: 'approved', label: 'Godkänn automatiskt'},
      {value: 'inbox', label: 'Lägg i inkorg'}
     ]),
     labeledSelect(doc, 'Sätt synlighet', {name: 'setVisibility'}, [
      {value: '', label: 'Oförändrad'},
      {value: 'org', label: 'Intern (Org)'},
      {value: 'public-approved', label: 'Publikt godkänd'}
     ])
    ]),
    el(doc, 'div', {style: 'display:flex;justify-content:flex-end;gap:8px'}, [
     el(doc, 'button', {type: 'button', class: 'src-btn', 'data-close-modal': true, text: 'Avbryt'}),
     el(doc, 'button', {type: 'submit', class: 'src-btn primary', text: 'Spara & kör regel'})
    ])
   ])
  );
 }
 if (mk === 'ingest') {
  return el(
   doc,
   'div',
   {class: 'src-modal-bg'},
   el(doc, 'form', {class: 'src-modal', 'data-form': 'ingest'}, [
    el(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center'}, [
     el(doc, 'strong', {text: 'Ta emot JSON / Webhook-data'}),
     el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-close-modal': true, text: '✕'})
    ]),
    el(doc, 'p', {style: 'margin:0;font-size:12px;color:var(--suite-muted)'}, [
     doc.createTextNode('Endpoint: '),
     el(doc, 'code', {text: `POST /api/sources/${host.roomId}/ingest`})
    ]),
    el(doc, 'label', {class: 'src-field'}, [
     doc.createTextNode('Klistra in JSON-objekt eller lista'),
     el(doc, 'textarea', {name: 'payload', rows: '6', placeholder: '[{"kind":"kpi","title":"NPS Q4","fields":{"value":"68","target":"65","trend":"+5"}}]'})
    ]),
    el(doc, 'div', {style: 'display:flex;justify-content:flex-end;gap:8px'}, [
     el(doc, 'button', {type: 'button', class: 'src-btn', 'data-close-modal': true, text: 'Avbryt'}),
     el(doc, 'button', {type: 'submit', class: 'src-btn primary', text: 'Importera'})
    ])
   ])
  );
 }
 if (mk === 'new-source') {
  return el(
   doc,
   'div',
   {class: 'src-modal-bg'},
   el(doc, 'form', {class: 'src-modal', 'data-form': 'new-source'}, [
    el(doc, 'strong', {text: 'Skapa ny Concept | Source'}),
    labeledInput(doc, 'Namn på källa', {type: 'text', name: 'title', required: true, placeholder: 'T.ex. Kvartalets kundcase eller Mediebank'}),
    labeledSelect(doc, 'Startmall', {name: 'template'}, [
     {value: 'blank', label: 'Tom källa (förval)'},
     {value: 'aw_gallery', label: 'AW & Event-galleri'},
     {value: 'org_directory', label: 'Organisationskatalog'},
     {value: 'events_feed', label: 'Eventflöde'}
    ]),
    el(doc, 'div', {style: 'display:flex;justify-content:flex-end;gap:8px'}, [
     el(doc, 'button', {type: 'button', class: 'src-btn', 'data-close-modal': true, text: 'Avbryt'}),
     el(doc, 'button', {type: 'submit', class: 'src-btn primary', text: 'Skapa källa'})
    ])
   ])
  );
 }
 if (mk === 'export') {
  const content =
   host.exportTab === 'md'
    ? sourceToMarkdown(host.doc)
    : host.exportTab === 'csv'
      ? sourceToCsv(host.doc)
      : host.exportTab === 'json'
        ? JSON.stringify(host.doc, null, 2)
        : sourceToHtml(host.doc);
  return el(
   doc,
   'div',
   {class: 'src-modal-bg'},
   el(doc, 'div', {class: 'src-modal', style: 'width:min(760px,100%)'}, [
    el(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap'}, [
     el(doc, 'strong', {text: 'Exportera Concept | Source'}),
     el(doc, 'div', {style: 'display:flex;gap:6px;flex-wrap:wrap'}, [
      el(doc, 'button', {type: 'button', class: `src-btn sm ${host.exportTab === 'html' ? 'primary' : ''}`, 'data-exp-tab': 'html', text: 'HTML'}),
      el(doc, 'button', {type: 'button', class: `src-btn sm ${host.exportTab === 'md' ? 'primary' : ''}`, 'data-exp-tab': 'md', text: 'Markdown'}),
      el(doc, 'button', {type: 'button', class: `src-btn sm ${host.exportTab === 'csv' ? 'primary' : ''}`, 'data-exp-tab': 'csv', text: 'CSV'}),
      el(doc, 'button', {type: 'button', class: `src-btn sm ${host.exportTab === 'json' ? 'primary' : ''}`, 'data-exp-tab': 'json', text: 'JSON'}),
      el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-exp-copy': true, text: '📋 Kopiera'}),
      el(doc, 'button', {type: 'button', class: 'src-btn sm primary', 'data-exp-download': true, text: '⬇ Ladda ner'}),
      el(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-close-modal': true, text: 'Stäng'})
     ])
    ]),
    host.exportTab === 'html'
     ? el(doc, 'iframe', {sandbox: true, style: 'width:100%;height:340px;border:0;border-radius:10px;background:#fff', srcdoc: content})
     : el(doc, 'pre', {
        style:
         'max-height:340px;overflow:auto;padding:12px;background:var(--surface-2,rgba(2,6,23,.8));color:var(--ink,#f8fafc);border:1px solid var(--line,rgba(148,163,184,.2));border-radius:10px;font-size:12px;white-space:pre-wrap',
        text: content
       })
   ])
  );
 }
 if (mk === 'sqlite-connect') return renderSourceSqliteModalNode(doc, host);
 return null;
}

export function renderSourceHubNode(doc, host) {
 const q = host.catalogSearch.trim().toLowerCase();
 const list = [...host.catalog]
  .filter(
   s =>
    (!host.catalogOnlyStarred || host.isSourceStarred(s)) &&
    (!q ||
     String(s.title || '')
      .toLowerCase()
      .includes(q))
  )
  .sort((a, b) => Number(host.isSourceStarred(b)) - Number(host.isSourceStarred(a)) || (b.updatedAt || 0) - (a.updatedAt || 0));
 const starredCount = host.catalog.filter(s => host.isSourceStarred(s)).length;
 const base = doc.querySelector('meta[name=emergens-base]')?.content || '';

 return el(doc, 'div', {class: 'src-hub'}, [
  el(doc, 'header', {class: 'src-hub-head'}, [
   el(doc, 'div', {}, [
    el(doc, 'h1', {class: 'src-hub-title', text: '✦ Concept | Source'}),
    el(doc, 'p', {class: 'src-hub-sub', text: 'Skapa, kurera och stjärnmärk återanvändbara datakällor, bilagor & signaler för hela Concept.'})
   ]),
   el(doc, 'div', {style: 'display:flex;gap:8px;align-items:center'}, [
    host.isStandaloneApp() ? el(doc, 'a', {class: 'src-btn', href: `${base}/`, style: 'text-decoration:none', text: '← Startsida'}) : null,
    el(doc, 'button', {type: 'button', class: 'src-btn primary', 'data-open-modal': 'new-source', text: '+ Ny källa'})
   ])
  ]),
  el(doc, 'div', {class: 'src-hub-bar'}, [
   el(doc, 'input', {type: 'search', class: 'src-search', 'data-hub-search': true, placeholder: 'Sök bland källor…', value: host.catalogSearch}),
   el(doc, 'div', {class: 'src-seg', role: 'group', 'aria-label': 'Filtrera källor'}, [
    el(doc, 'button', {type: 'button', class: !host.catalogOnlyStarred ? 'on' : '', 'data-hub-filter': 'all', text: `Alla (${host.catalog.length})`}),
    el(doc, 'button', {type: 'button', class: host.catalogOnlyStarred ? 'on' : '', 'data-hub-filter': 'starred', text: `★ Stjärnmärkta (${starredCount})`})
   ])
  ]),
  list.length
   ? el(
      doc,
      'div',
      {class: 'src-hub-grid'},
      list.map(s => {
       const star = host.isSourceStarred(s);
       return el(doc, 'article', {class: 'src-hub-card', 'data-open-source': s.id}, [
        el(doc, 'div', {class: 'src-hub-card-top'}, [
         el(doc, 'h3', {class: 'src-card-title', text: `✦ ${s.title || 'Namnlös källa'}`}),
         el(doc, 'button', {
          type: 'button',
          class: `src-star-btn${star ? ' on' : ''}`,
          'data-star-source': s.id,
          title: star ? 'Ta bort stjärnmärkning' : 'Stjärnmärk källa',
          text: star ? '★' : '☆'
         })
        ]),
        el(doc, 'div', {class: 'src-badges'}, [
         el(doc, 'span', {class: 'src-badge', text: `${Number(s.objectCount || 0)} objekt`}),
         el(doc, 'span', {class: 'src-badge', text: `${Array.isArray(s.views) ? s.views.length : 0} vyer`}),
         el(doc, 'span', {class: 'src-badge', text: s.access?.mode === 'public' ? '🌐 Publik' : s.access?.mode === 'invite' ? '👥 Inbjudna' : '🔒 Privat'})
        ])
       ]);
      })
     )
   : el(doc, 'div', {class: 'src-empty'}, [
      el(doc, 'strong', {
       text: host.catalogLoading ? 'Hämtar källor…' : host.catalogOnlyStarred ? 'Inga stjärnmärkta källor ännu' : 'Inga källor skapade ännu'
      }),
      el(doc, 'p', {text: 'Skapa din första Concept | Source för bilder, bilagor, KPI-tabeller eller webhook-flöden.'}),
      el(doc, 'button', {type: 'button', class: 'src-btn primary', 'data-open-modal': 'new-source', text: '+ Skapa källa'})
     ])
 ]);
}
