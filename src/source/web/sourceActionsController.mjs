// Arbetsytehändelser, formulär, export, drag-drop, media-visare och konceptbindning för <emergens-source> (noll innerHTML, < 700 rader).

import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {toggleSelection} from '../../suite/tokens.mjs';
import {sourceToCsv, sourceToHtml, sourceToMarkdown} from '../report.mjs';
import {createNewSource, toggleSourceStar} from './sourceController.mjs';
import {
 attachFileToObject,
 extractFieldsFromForm,
 formatObjectMarkdown,
 sendSourceItemsToTarget,
 slugifyFilename,
 syncBrowserDirectory,
 uploadFilesToSource,
 uploadSingleMediaFile
} from './sourceMediaController.mjs';
import {renderKindFieldsNode} from './sourceModalRenderer.mjs';
import {wireSourceSqliteModalEvents} from './sourceSqliteModal.mjs';

function wireSourceFormEvents(host) {
 host.shell.querySelector('[data-form="bind-concept"]')?.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const id = form.dataset.bindObjId;
  const conceptId = String(new FormData(form).get('boundConceptId') || '').trim();
  if (!id || !conceptId) return;
  await host.op({type: 'source.update', id, patch: {boundConceptId: conceptId}});
  host.modalKind = null;
  host.bindingObjectId = null;
  host.statusBanner = `Fäste objektet på konceptet ”${conceptId}”.`;
  host.announceLive(host.statusBanner);
  host.render();
 });

 host.shell.querySelector('[data-form="new-source"]')?.addEventListener('submit', e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  void createNewSource(host, {title: String(fd.get('title') || 'Concept | Source'), template: String(fd.get('template') || 'blank')});
 });

 host.shell.querySelector('[data-draft-kind]')?.addEventListener('change', e => {
  host.draftKind = e.target.value;
  const existing = host.shell.querySelector('[data-form="new-card"] [data-kind-fields]');
  const node = renderKindFieldsNode(document, host.draftKind, null, {canMutate: true}) || document.createElement('div');
  if (!node.hasAttribute('data-kind-fields')) node.setAttribute('data-kind-fields', '');
  if (existing) existing.replaceWith(node);
 });

 host.shell.querySelector('[data-form="new-card"]')?.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(form);
  const kind = String(fd.get('kind') || 'card');
  const fields = extractFieldsFromForm(kind, fd);
  const tags = String(fd.get('tags') || '')
   .split(',')
   .map(t => t.trim())
   .filter(Boolean);
  const media = [];
  const pickedFile = form.querySelector('[data-modal-file]')?.files?.[0];
  if (pickedFile) {
   const uploaded = await uploadSingleMediaFile(host, pickedFile);
   if (uploaded) media.push(uploaded);
  } else {
   const urlVal = String(fd.get('media_url') || '').trim();
   if (urlVal) media.push({url: urlVal, mime: kind === 'photo' ? 'image/jpeg' : 'application/octet-stream', filename: String(fd.get('title') || 'bilaga')});
  }
  await host.op({
   type: 'source.upsert',
   kind,
   title: String(fd.get('title') || ''),
   summary: String(fd.get('summary') || ''),
   body: String(fd.get('body') || ''),
   category: String(fd.get('category') || ''),
   tags,
   fields,
   media,
   visibility: String(fd.get('visibility') || 'org'),
   status: String(fd.get('status') || 'approved'),
   manualCurated: true
  });
  host.modalKind = null;
  host.render();
 });

 host.shell.querySelector('[data-form="edit-object"]')?.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const id = form.dataset.editId;
  const cur = host.doc?.objects?.[id];
  if (!cur) return;
  const fd = new FormData(form);
  const kind = String(fd.get('kind') || cur.kind || 'card');
  const fields = extractFieldsFromForm(kind, fd);
  const tags = String(fd.get('tags') || '')
   .split(',')
   .map(t => t.trim())
   .filter(Boolean);
  let media = cur.media || [];
  const pickedFile = form.querySelector('[data-modal-file]')?.files?.[0];
  if (pickedFile) {
   const uploaded = await uploadSingleMediaFile(host, pickedFile);
   if (uploaded) media = [uploaded];
  } else if (fd.has('media_url')) {
   const urlVal = String(fd.get('media_url') || '').trim();
   media = urlVal ? [{...(cur.media?.[0] || {}), url: urlVal, thumbUrl: urlVal}] : [];
  }
  await host.op({
   type: 'source.update',
   id,
   patch: {
    kind,
    title: String(fd.get('title') || cur.title),
    summary: String(fd.get('summary') || ''),
    body: String(fd.get('body') || ''),
    category: String(fd.get('category') || ''),
    tags,
    status: String(fd.get('status') || cur.status),
    visibility: String(fd.get('visibility') || cur.visibility),
    visibilityPartition: String(fd.get('visibilityPartition') || cur.visibilityPartition || 'office'),
    boundConceptId: String(fd.get('boundConceptId') || '').trim() || null,
    parentId: String(fd.get('parentId') || '') || null,
    fields,
    media
   }
  });
  host.statusBanner = `Sparade "${String(fd.get('title') || cur.title)}".`;
  host.render();
 });

 host.shell.querySelector('[data-form="new-view"]')?.addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const k = String(fd.get('kind') || '');
  const st = String(fd.get('status') || '');
  const vis = String(fd.get('visibility') || '');
  await host.op({
   type: 'view.upsert',
   view: {
    name: String(fd.get('name') || 'Ny vy'),
    layout: String(fd.get('layout') || 'cards'),
    sort: String(fd.get('sort') || 'newest'),
    filter: {
     kind: k ? [k] : [],
     status: st ? [st] : [],
     visibility: vis ? [vis] : [],
     category: String(fd.get('category') || ''),
     starred: fd.get('starred') === '1'
    }
   }
  });
  host.activeViewId = host.doc?.activeViewId || host.activeViewId;
  host.modalKind = null;
  host.render();
 });

 host.shell.querySelector('[data-form="new-rule"]')?.addEventListener('submit', async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const addTags = String(fd.get('addTags') || '')
   .split(',')
   .map(t => t.trim())
   .filter(Boolean);
  await host.op({
   type: 'rule.upsert',
   rule: {
    name: String(fd.get('name') || 'Ny regel'),
    match: {kind: String(fd.get('matchKind') || ''), titleContains: String(fd.get('titleContains') || ''), tag: String(fd.get('matchTag') || '')},
    set: {category: String(fd.get('setCategory') || ''), addTags, status: String(fd.get('setStatus') || ''), visibility: String(fd.get('setVisibility') || '')}
   }
  });
  host.rulesOpen = true;
  host.modalKind = null;
  host.render();
 });

 host.shell.querySelector('[data-form="ingest"]')?.addEventListener('submit', async e => {
  e.preventDefault();
  const rawText = String(new FormData(e.target).get('payload') || '').trim();
  try {
   const parsed = JSON.parse(rawText);
   let ingestedRemote = false;
   if (host.rt && host.getAttribute('server') !== 'local') {
    try {
     const res = await fetch(`${host.server}/api/sources/${encodeURIComponent(host.roomId)}/ingest`, {
      method: 'POST',
      headers: host.authHeaders({'content-type': 'application/json'}),
      credentials: 'same-origin',
      body: JSON.stringify(parsed)
     });
     ingestedRemote = res.ok;
    } catch {
     ingestedRemote = false;
    }
   }
   if (!ingestedRemote) {
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.objects) ? parsed.objects : [parsed];
    const objects = list
     .filter(o => o && typeof o === 'object')
     .map(o => ({
      kind: o.kind || 'card',
      title: o.title || o.name || 'Importerat objekt',
      summary: o.summary || o.description || '',
      body: o.body || '',
      category: o.category || host.activeCategory || '',
      tags: Array.isArray(o.tags) ? o.tags : [],
      fields: o.fields && typeof o.fields === 'object' ? o.fields : {},
      visibility: o.visibility || 'org',
      status: o.status || 'inbox'
     }));
    if (objects.length) await host.op({type: 'source.upsertBatch', objects});
   }
   host.modalKind = null;
   host.statusBanner = ingestedRemote ? 'Webhook/JSON importerad idempotent.' : 'JSON importerad lokalt.';
   host.render();
  } catch (err) {
   host.statusBanner = err?.message || 'Ogiltig JSON.';
   host.render();
  }
 });
}

export function wireSourceEvents(host, visibleItems = []) {
 host.shell.querySelector('[data-hub-home]')?.addEventListener('click', () => host.openSourceHub());
 host.shell.querySelectorAll('[data-open-source]').forEach(btn => btn.addEventListener('click', () => host.openSourceRoom(btn.dataset.openSource)));
 host.shell.querySelectorAll('[data-curation-scope]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.curationScope = btn.dataset.curationScope || 'all';
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-star-source]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   void toggleSourceStar(host, btn.dataset.starSource);
  })
 );
 host.shell.querySelectorAll('[data-star-obj]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   void host.op({type: 'source.update', id: btn.dataset.starObj, patch: {starred: btn.dataset.nextStar === '1'}});
  })
 );
 host.shell.querySelectorAll('[data-bind-concept-obj]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.bindingObjectId = btn.dataset.bindConceptObj;
   host.modalKind = 'bind-concept';
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-view-id]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.activeViewId = btn.dataset.viewId;
   host.layoutOverride = null;
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-del-view]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.delView;
   if (host.activeViewId === id) host.activeViewId = 'v_all';
   void host.op({type: 'view.delete', viewId: id});
  })
 );
 host.shell.querySelectorAll('[data-cat]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.activeCategory = btn.dataset.cat;
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-kind-filter]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.activeKindFilter = btn.dataset.kindFilter;
   host.render();
  })
 );
 host.shell.querySelector('[data-toggle-rules]')?.addEventListener('click', () => {
  host.rulesOpen = !host.rulesOpen;
  host.render();
 });
 host.shell.querySelector('[data-run-rules]')?.addEventListener('click', () => {
  void host.op({type: 'rule.runAll'});
  host.statusBanner = 'Körde alla automatiska regler på objekten.';
  host.render();
 });
 host.shell.querySelectorAll('[data-del-rule]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   void host.op({type: 'rule.delete', ruleId: btn.dataset.delRule});
  })
 );
 host.shell.querySelector('[data-src-search]')?.addEventListener('input', e => {
  host.searchQuery = e.target.value;
  host.render();
 });
 host.shell.querySelector('[data-select-all]')?.addEventListener('click', () => {
  const allVisSelected = visibleItems.length > 0 && visibleItems.every(o => host.selectedIds.has(o.id));
  if (allVisSelected) {
   for (const o of visibleItems) host.selectedIds.delete(o.id);
  } else {
   for (const o of visibleItems) host.selectedIds.add(o.id);
  }
  host.render();
 });
 host.shell.querySelectorAll('[data-mode-set]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.layoutOverride = btn.dataset.modeSet;
   host.render();
  })
 );
 host.shell.querySelector('[data-toggle-add]')?.addEventListener('click', e => {
  e.stopPropagation();
  host.addMenuOpen = !host.addMenuOpen;
  host.render();
 });
 const fileInput = host.shell.querySelector('[data-file-input]');
 fileInput?.addEventListener('change', () => void uploadFilesToSource(host, fileInput.files));
 const attachInput = host.shell.querySelector('[data-attach-input]');
 attachInput?.addEventListener('change', async () => {
  const file = attachInput.files?.[0];
  const targetId = host.pendingAttachObjectId;
  host.pendingAttachObjectId = null;
  if (file && targetId) await attachFileToObject(host, targetId, file);
 });
 host.shell.querySelectorAll('[data-pick-files]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.addMenuOpen = false;
   fileInput?.click();
  })
 );
 host.shell.querySelectorAll('[data-attach-media]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.pendingAttachObjectId = btn.dataset.attachMedia;
   attachInput?.click();
  })
 );
 host.shell.querySelector('[data-sync-folder]')?.addEventListener('click', () => {
  host.addMenuOpen = false;
  void syncBrowserDirectory(host);
 });
 host.shell.querySelectorAll('[data-open-kind]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.addMenuOpen = false;
   host.draftKind = btn.dataset.openKind || 'card';
   host.modalKind = 'new-card';
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-open-modal]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.addMenuOpen = false;
   if (btn.dataset.openModal === 'new-card') host.draftKind = 'card';
   if (btn.dataset.openModal === 'sqlite-connect' && host._sqliteState) host._sqliteState.error = '';
   host.modalKind = btn.dataset.openModal;
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-close-modal]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.modalKind = null;
   host.bindingObjectId = null;
   host.render();
  })
 );
 host.shell.querySelector('[data-close-inspector]')?.addEventListener('click', () => {
  host.inspectedId = null;
  host.render();
 });
 host.shell.querySelectorAll('[data-exp-tab]').forEach(btn =>
  btn.addEventListener('click', () => {
   host.exportTab = btn.dataset.expTab;
   host.render();
  })
 );
 const currentExportContent = () => {
  if (host.exportTab === 'md') return {ext: 'md', mime: 'text/markdown', text: sourceToMarkdown(host.doc)};
  if (host.exportTab === 'csv') return {ext: 'csv', mime: 'text/csv;charset=utf-8', text: sourceToCsv(host.doc)};
  if (host.exportTab === 'json') return {ext: 'json', mime: 'application/json', text: JSON.stringify(host.doc, null, 2)};
  return {ext: 'html', mime: 'text/html;charset=utf-8', text: sourceToHtml(host.doc)};
 };
 host.shell.querySelector('[data-exp-copy]')?.addEventListener('click', async () => {
  try {
   await navigator.clipboard?.writeText(currentExportContent().text);
   host.statusBanner = 'Export kopierad till urklipp.';
  } catch {
   host.statusBanner = 'Kunde inte kopiera till urklipp.';
  }
  host.render();
 });
 host.shell.querySelector('[data-exp-download]')?.addEventListener('click', () => {
  const {ext, mime, text} = currentExportContent();
  const blob = new Blob([text], {type: mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFilename(host.doc?.title)}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
 });
 host.shell.querySelectorAll('[data-src-enlarge]').forEach(el =>
  el.addEventListener('click', e => {
   e.stopPropagation();
   const obj = host.doc?.objects?.[el.dataset.srcEnlarge];
   const url = obj?.media?.[0]?.url || el.getAttribute?.('src') || '';
   if (url) openMediaViewer(host.root, {src: url, title: obj?.title || 'Bild', caption: obj?.summary || ''});
  })
 );
 host.shell.querySelectorAll('.src-insp-preview').forEach(img =>
  img.addEventListener('click', e => {
   e.stopPropagation();
   const url = img.getAttribute('src') || img.src;
   if (url) openMediaViewer(host.root, {src: url, title: img.alt || 'Förhandsvisning'});
  })
 );
 host.shell.querySelectorAll('[data-approve-id]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   void host.op({type: 'source.approve', ids: [btn.dataset.approveId], status: 'approved'});
  })
 );
 host.shell.querySelectorAll('[data-toggle-vis]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   void host.op({type: 'source.update', id: btn.dataset.toggleVis, patch: {visibility: btn.dataset.nextVis}});
  })
 );
 host.shell.querySelectorAll('[data-kpi-step]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.objId;
   const step = Number(btn.dataset.kpiStep);
   const obj = host.doc?.objects?.[id];
   const cur = Number(obj?.fields?.value);
   if (!obj || !Number.isFinite(cur) || !Number.isFinite(step)) return;
   void host.op({type: 'source.update', id, patch: {fields: {...(obj.fields || {}), value: String(Math.round((cur + step) * 100) / 100)}}});
  })
 );
 host.shell.querySelectorAll('[data-quick-send]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const obj = host.doc?.objects?.[btn.dataset.quickSend];
   if (obj) sendSourceItemsToTarget(host, btn.dataset.targetTool || 'deck', [obj]);
  })
 );
 host.shell.querySelectorAll('[data-copy-obj-md]').forEach(btn =>
  btn.addEventListener('click', async e => {
   e.stopPropagation();
   const obj = host.doc?.objects?.[btn.dataset.copyObjMd];
   if (!obj) return;
   try {
    await navigator.clipboard?.writeText(formatObjectMarkdown(obj));
    host.statusBanner = `Kopierade "${obj.title}" som Markdown.`;
   } catch {
    host.statusBanner = 'Kunde inte kopiera.';
   }
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-select-obj]').forEach(inp => {
  inp.addEventListener('click', e => e.stopPropagation());
  inp.addEventListener('change', e => {
   e.stopPropagation();
   const id = inp.dataset.selectObj;
   if (inp.checked) host.selectedIds.add(id);
   else host.selectedIds.delete(id);
   host.lastClickedId = id;
   host.render();
  });
 });
 host.shell.querySelectorAll('[data-inspect-obj]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.inspectedId = btn.dataset.inspectObj;
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-obj-card]').forEach(card =>
  card.addEventListener('click', e => {
   if (e.target.closest('button, input, label, a, select, textarea')) return;
   const id = card.dataset.objCard;
   if (e.ctrlKey || e.metaKey || e.shiftKey) {
    host.selectedIds = toggleSelection(host.selectedIds, id, {additive: true});
    host.lastClickedId = id;
    host.render();
    return;
   }
   host.inspectedId = id;
   host.render();
  })
 );
 host.shell.querySelectorAll('[data-obj-row]').forEach(row =>
  row.addEventListener('click', e => {
   if (e.target.closest('button, input, label, a')) return;
   host.inspectedId = row.dataset.objRow;
   host.render();
  })
 );
 const dropZone = host.shell.querySelector('[data-drop-zone]');
 const dropOverlay = host.shell.querySelector('.src-drop-overlay');
 if (dropZone && host.canMutate) {
  dropZone.addEventListener('dragover', e => {
   if (!e.dataTransfer?.types?.includes('Files')) return;
   e.preventDefault();
   if (dropOverlay) dropOverlay.hidden = false;
  });
  dropZone.addEventListener('dragleave', e => {
   if (!dropZone.contains(e.relatedTarget) && dropOverlay) dropOverlay.hidden = true;
  });
  dropZone.addEventListener('drop', e => {
   if (dropOverlay) dropOverlay.hidden = true;
   const files = e.dataTransfer?.files;
   if (files?.length) {
    e.preventDefault();
    void uploadFilesToSource(host, files);
   }
  });
 }
 host.shell.querySelector('.src-bulk-dock')?.addEventListener('click', e => {
  const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
  if (!act) return;
  const ids = [...host.selectedIds];
  const picked = ids.map(id => host.doc?.objects?.[id]).filter(Boolean);
  if (act === 'clear') {
   host.selectedIds = new Set();
   host.render();
  } else if (act === 'approve') {
   void host.op({type: 'source.approve', ids, status: 'approved'});
   host.selectedIds = new Set();
  } else if (act === 'public') {
   void host.op({type: 'source.approve', ids, status: 'approved', visibility: 'public-approved'});
   host.selectedIds = new Set();
  } else if (act === 'to-deck') sendSourceItemsToTarget(host, 'deck', picked);
  else if (act === 'to-board') sendSourceItemsToTarget(host, 'whiteboard', picked);
  else if (act === 'to-notes') sendSourceItemsToTarget(host, 'notes', picked);
  else if (act === 'to-ark') sendSourceItemsToTarget(host, 'ark', picked);
  else if (act === 'delete') {
   if (ids.includes(host.inspectedId)) host.inspectedId = null;
   void host.op({type: 'source.delete', ids});
   host.selectedIds = new Set();
  }
 });
 host.shell.querySelector('[data-inspector-kind]')?.addEventListener('change', async e => {
  const id = e.target.closest('[data-form="edit-object"]')?.dataset.editId;
  if (id) await host.op({type: 'source.update', id, patch: {kind: e.target.value}});
 });
 host.shell.querySelector('[data-duplicate-obj]')?.addEventListener('click', async e => {
  const o = host.doc?.objects?.[e.currentTarget.dataset.duplicateObj];
  if (!o) return;
  await host.op({
   type: 'source.upsert',
   kind: o.kind,
   title: `${o.title} (kopia)`,
   summary: o.summary,
   body: o.body,
   category: o.category,
   tags: [...(o.tags || [])],
   fields: {...(o.fields || {})},
   media: [...(o.media || [])],
   visibility: o.visibility,
   status: o.status,
   manualCurated: true
  });
  host.statusBanner = `Duplicerade "${o.title}".`;
  host.render();
 });
 host.shell.querySelector('[data-delete-obj]')?.addEventListener('click', async e => {
  const id = e.currentTarget.dataset.deleteObj;
  host.inspectedId = null;
  host.selectedIds.delete(id);
  await host.op({type: 'source.delete', ids: [id]});
 });
 wireSourceFormEvents(host);
 wireSourceSqliteModalEvents(host);
}
