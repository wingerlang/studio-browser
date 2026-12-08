// Pure DOM-modal och klientkontroller för Intranät-, Snödalen- och SQLite-kopplingar i <emergens-source> (noll innerHTML).

import {buildSourceAuthHeaders} from './sourceMediaController.mjs';

function dom(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'value') node.value = String(v);
  else if (k === 'checked') node.checked = Boolean(v);
  else if (k === 'selected') node.selected = Boolean(v);
  else if (k === 'disabled') node.disabled = Boolean(v);
  else if (k === 'hidden') node.hidden = Boolean(v);
  else if (k === 'style') node.style.cssText = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const ch of Array.isArray(children) ? children : [children]) {
  if (ch === null || ch === undefined || ch === false) continue;
  node.append(typeof ch === 'string' ? doc.createTextNode(ch) : ch);
 }
 return node;
}

function ensureState(host) {
 if (!host._sqliteState) {
  host._sqliteState = {
   tab: 'catalog',
   loading: false,
   catalogLoaded: false,
   unavailableReason: '',
   error: '',
   busy: false,
   sources: [],
   selectedKey: '',
   preview: null,
   titleColumn: '',
   uploadFile: null,
   uploadTables: [],
   uploadTable: '',
   uploadPreview: null,
   uploadTitleColumn: ''
  };
 }
 return host._sqliteState;
}

async function fetchJsonSafe(url, opts) {
 const res = await fetch(url, opts);
 const data = await res.json().catch(() => null);
 return {res, data};
}

export async function loadSqliteCatalog(host, {force = false} = {}) {
 const st = ensureState(host);
 if (st.loading || (st.catalogLoaded && !force)) return;
 if (!host.roomId) return;
 st.loading = true;
 st.error = '';
 st.unavailableReason = '';
 host.render();
 try {
  const {res, data} = await fetchJsonSafe(`${host.apiBase}/api/sources/${encodeURIComponent(host.roomId)}/sqlite/catalog`, {
   method: 'GET',
   credentials: 'same-origin',
   headers: buildSourceAuthHeaders(host, {Accept: 'application/json'})
  });
  if (res.status === 404) {
   st.unavailableReason = 'SQLite-kopplingar kräver C3 Intranät-servern (endpointen saknas lokalt).';
   st.sources = [];
  } else if (!res.ok) {
   st.error = data?.error || data?.message || `Kunde inte hämta datakällor (HTTP ${res.status}).`;
  } else {
   st.sources = Array.isArray(data?.sources) ? data.sources : [];
   st.catalogLoaded = true;
   if (!st.selectedKey && st.sources.length) {
    const first = st.sources[0];
    st.selectedKey = `${first.sourceId}::${first.table}`;
   }
  }
 } catch (err) {
  st.error = err instanceof Error && err.message ? err.message : 'Kunde inte nå servern.';
 } finally {
  st.loading = false;
  host.render();
 }
}

async function runCatalogPreview(host) {
 const st = ensureState(host);
 const chosen = st.sources.find(s => `${s.sourceId}::${s.table}` === st.selectedKey);
 if (!chosen || st.busy) return;
 st.busy = true;
 st.error = '';
 host.render();
 try {
  const {res, data} = await fetchJsonSafe(`${host.apiBase}/api/sources/${encodeURIComponent(host.roomId)}/sqlite/preview`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: buildSourceAuthHeaders(host, {'Content-Type': 'application/json', Accept: 'application/json'}),
   body: JSON.stringify({source_id: chosen.sourceId, table: chosen.table, limit: 15})
  });
  if (!res.ok) st.error = data?.error || data?.message || `Kunde inte förhandsvisa tabell (HTTP ${res.status}).`;
  else {
   st.preview = data;
   const cols = Array.isArray(data?.columns) ? data.columns : [];
   if (!cols.includes(st.titleColumn)) st.titleColumn = cols[0] || '';
  }
 } catch (err) {
  st.error = err instanceof Error ? err.message : 'Nätverksfel vid förhandsvisning.';
 } finally {
  st.busy = false;
  host.render();
 }
}

async function runCatalogSync(host) {
 const st = ensureState(host);
 const chosen = st.sources.find(s => `${s.sourceId}::${s.table}` === st.selectedKey);
 if (!chosen || st.busy) return;
 st.busy = true;
 st.error = '';
 host.render();
 try {
  const {res, data} = await fetchJsonSafe(`${host.apiBase}/api/sources/${encodeURIComponent(host.roomId)}/sqlite/sync`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: buildSourceAuthHeaders(host, {'Content-Type': 'application/json', Accept: 'application/json'}),
   body: JSON.stringify({
    source_id: chosen.sourceId,
    table: chosen.table,
    ...(st.titleColumn ? {title_column: st.titleColumn} : {})
   })
  });
  if (!res.ok) {
   st.error = data?.error || data?.message || `Kunde inte synka tabell (HTTP ${res.status}).`;
  } else {
   if (data?.state) host.doc = data.state;
   host.modalKind = null;
   host.statusBanner = `Synkade ${Number(data?.imported ?? 0)} rader från ${chosen.label} ✓`;
   host.announceLive(host.statusBanner);
  }
 } catch (err) {
  st.error = err instanceof Error ? err.message : 'Nätverksfel vid synk.';
 } finally {
  st.busy = false;
  host.render();
 }
}

async function runQuickC3Import(host, dataset, label) {
 const st = ensureState(host);
 if (st.busy || !host.roomId) return;
 st.busy = true;
 st.error = '';
 host.render();
 try {
  const {res, data} = await fetchJsonSafe(`${host.apiBase}/api/sources/${encodeURIComponent(host.roomId)}/import-c3`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: buildSourceAuthHeaders(host, {'Content-Type': 'application/json', Accept: 'application/json'}),
   body: JSON.stringify({dataset})
  });
  if (!res.ok) st.error = data?.error || data?.message || `Kunde inte importera ${label} (HTTP ${res.status}).`;
  else {
   if (data?.state) host.doc = data.state;
   host.modalKind = null;
   host.statusBanner = `Importerade ${Number(data?.imported ?? 0)} objekt (${label}) ✓`;
   host.announceLive(host.statusBanner);
  }
 } catch (err) {
  st.error = err instanceof Error ? err.message : 'Nätverksfel vid import.';
 } finally {
  st.busy = false;
  host.render();
 }
}

async function runUploadPreview(host, file, table = '') {
 const st = ensureState(host);
 if (!file || st.busy) return;
 st.uploadFile = file;
 st.busy = true;
 st.error = '';
 host.render();
 try {
  const fd = new FormData();
  fd.append('file', file);
  if (table) fd.append('table', table);
  const {res, data} = await fetchJsonSafe(`${host.apiBase}/api/sources/${encodeURIComponent(host.roomId)}/sqlite/upload-preview`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: buildSourceAuthHeaders(host, {Accept: 'application/json'}),
   body: fd
  });
  if (!res.ok) {
   st.error = data?.error || data?.message || `Kunde inte läsa SQLite-filen (HTTP ${res.status}).`;
  } else {
   st.uploadTables = Array.isArray(data?.tables) ? data.tables : [];
   st.uploadTable = String(data?.table || st.uploadTables[0]?.name || '');
   st.uploadPreview = data?.preview || null;
   const cols = Array.isArray(st.uploadPreview?.columns) ? st.uploadPreview.columns : [];
   if (!cols.includes(st.uploadTitleColumn)) st.uploadTitleColumn = cols[0] || '';
  }
 } catch (err) {
  st.error = err instanceof Error ? err.message : 'Kunde inte läsa SQLite-filen.';
 } finally {
  st.busy = false;
  host.render();
 }
}

async function runUploadSync(host) {
 const st = ensureState(host);
 if (!st.uploadFile || !st.uploadTable || st.busy) return;
 st.busy = true;
 st.error = '';
 host.render();
 try {
  const fd = new FormData();
  fd.append('file', st.uploadFile);
  fd.append('table', st.uploadTable);
  if (st.uploadTitleColumn) fd.append('title_column', st.uploadTitleColumn);
  const {res, data} = await fetchJsonSafe(`${host.apiBase}/api/sources/${encodeURIComponent(host.roomId)}/sqlite/upload-sync`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: buildSourceAuthHeaders(host, {Accept: 'application/json'}),
   body: fd
  });
  if (!res.ok) {
   st.error = data?.error || data?.message || `Kunde inte importera tabell (HTTP ${res.status}).`;
  } else {
   if (data?.state) host.doc = data.state;
   host.modalKind = null;
   host.statusBanner = `Importerade ${Number(data?.imported ?? 0)} rader från ${st.uploadTable} ✓`;
   host.announceLive(host.statusBanner);
  }
 } catch (err) {
  st.error = err instanceof Error ? err.message : 'Nätverksfel vid import.';
 } finally {
  st.busy = false;
  host.render();
 }
}

function renderPreviewTable(doc, preview) {
 const cols = Array.isArray(preview?.columns) ? preview.columns : [];
 const rows = Array.isArray(preview?.rows) ? preview.rows : [];
 if (!cols.length) return dom(doc, 'div', {class: 'src-sqlite-empty', text: 'Inga kolumner att visa.'});
 return dom(doc, 'div', {class: 'src-sqlite-table-wrap'}, [
  dom(doc, 'div', {
   class: 'src-sqlite-meta',
   text: `Visar ${rows.length} av ${Number(preview?.totalRows ?? rows.length)} rader (skrivskyddad förhandsvisning)`
  }),
  dom(doc, 'table', {class: 'src-sqlite-tbl'}, [
   dom(
    doc,
    'thead',
    {},
    dom(
     doc,
     'tr',
     {},
     cols.map(c => dom(doc, 'th', {text: c}))
    )
   ),
   dom(
    doc,
    'tbody',
    {},
    rows.slice(0, 15).map(r =>
     dom(
      doc,
      'tr',
      {},
      cols.map((_, ci) => dom(doc, 'td', {text: r?.[ci] === null || r?.[ci] === undefined ? '' : String(r[ci])}))
     )
    )
   )
  ])
 ]);
}

export function renderSourceSqliteModalNode(doc, host) {
 const st = ensureState(host);
 if (!st.catalogLoaded && !st.loading && !st.error && !st.unavailableReason && host.roomId) {
  queueMicrotask(() => void loadSqliteCatalog(host));
 }
 const chosen = st.sources.find(s => `${s.sourceId}::${s.table}` === st.selectedKey) || null;
 const previewCols = Array.isArray(st.preview?.columns) ? st.preview.columns : [];
 const uploadCols = Array.isArray(st.uploadPreview?.columns) ? st.uploadPreview.columns : [];

 return dom(
  doc,
  'div',
  {class: 'src-modal-bg'},
  dom(doc, 'div', {class: 'src-modal src-sqlite-modal', style: 'width:min(780px,100%)'}, [
   dom(doc, 'div', {style: 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap'}, [
    dom(doc, 'div', {style: 'display:flex;flex-direction:column;gap:2px'}, [
     dom(doc, 'strong', {text: '🗄️ Koppla databas, Snödalen & SQLite'}),
     dom(doc, 'span', {
      style: 'font-size:12px;color:var(--suite-muted)',
      text: 'Skrivskyddad import från intranätets tabeller eller en lokal .sqlite/.db-fil.'
     })
    ]),
    dom(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-close-modal': true, text: '✕'})
   ]),
   dom(doc, 'div', {class: 'src-seg', role: 'tablist', 'aria-label': 'SQLite-läge'}, [
    dom(doc, 'button', {type: 'button', class: st.tab === 'catalog' ? 'on' : '', 'data-sqlite-tab': 'catalog', text: 'Intranät & Snödalen'}),
    dom(doc, 'button', {type: 'button', class: st.tab === 'upload' ? 'on' : '', 'data-sqlite-tab': 'upload', text: 'Ladda upp .sqlite-fil'})
   ]),
   st.error ? dom(doc, 'div', {class: 'src-sqlite-alert is-error', text: st.error}) : null,
   st.unavailableReason ? dom(doc, 'div', {class: 'src-sqlite-alert', text: st.unavailableReason}) : null,
   st.tab === 'catalog'
    ? dom(doc, 'div', {class: 'src-sqlite-body'}, [
       dom(doc, 'div', {class: 'src-sqlite-quick'}, [
        dom(doc, 'span', {style: 'font-size:11.5px;color:var(--suite-muted);font-weight:600', text: 'Snabbimport från C3:'}),
        dom(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-c3-quick': 'colleagues', disabled: st.busy, text: '👤 Kollegor'}),
        dom(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-c3-quick': 'events', disabled: st.busy, text: '📅 Event'}),
        dom(doc, 'button', {type: 'button', class: 'src-btn sm', 'data-c3-quick': 'photos', disabled: st.busy, text: '🖼 Foton'})
       ]),
       st.loading
        ? dom(doc, 'div', {class: 'src-sqlite-empty', text: 'Hämtar godkända SQLite- & intranätkällor…'})
        : st.sources.length
          ? dom(doc, 'div', {class: 'src-sqlite-grid'}, [
             dom(
              doc,
              'div',
              {class: 'src-sqlite-list', role: 'listbox', 'aria-label': 'Datakällor'},
              st.sources.map(src => {
               const k = `${src.sourceId}::${src.table}`;
               return dom(doc, 'button', {type: 'button', class: `src-sqlite-item ${st.selectedKey === k ? 'on' : ''}`, 'data-sqlite-pick': k}, [
                dom(doc, 'strong', {text: src.label}),
                dom(doc, 'small', {text: src.description || `${src.sourceId} · ${src.table}`})
               ]);
              })
             ),
             dom(doc, 'div', {class: 'src-sqlite-detail'}, [
              chosen
               ? dom(doc, 'div', {class: 'src-sqlite-head'}, [
                  dom(doc, 'div', {}, [
                   dom(doc, 'strong', {text: chosen.label}),
                   dom(doc, 'div', {style: 'font-size:11.5px;color:var(--suite-muted)', text: `Tabell: ${chosen.table}`})
                  ]),
                  dom(doc, 'div', {style: 'display:flex;gap:6px;flex-wrap:wrap'}, [
                   dom(doc, 'button', {
                    type: 'button',
                    class: 'src-btn sm',
                    'data-sqlite-preview': true,
                    disabled: st.busy,
                    text: st.busy ? 'Läser…' : 'Förhandsvisa'
                   }),
                   dom(doc, 'button', {
                    type: 'button',
                    class: 'src-btn sm primary',
                    'data-sqlite-sync': true,
                    disabled: st.busy,
                    text: st.busy ? 'Synkar…' : 'Synka till Source'
                   })
                  ])
                 ])
               : null,
              previewCols.length
               ? dom(doc, 'label', {class: 'src-field'}, [
                  dom(doc, 'span', {text: 'Titelkolumn på korten'}),
                  dom(
                   doc,
                   'select',
                   {'data-sqlite-title-col': true},
                   previewCols.map(c => dom(doc, 'option', {value: c, selected: st.titleColumn === c, text: c}))
                  )
                 ])
               : null,
              st.preview
               ? renderPreviewTable(doc, st.preview)
               : dom(doc, 'div', {class: 'src-sqlite-empty', text: 'Välj en tabell till vänster och klicka Förhandsvisa eller Synka till Source.'})
             ])
            ])
          : dom(doc, 'div', {class: 'src-sqlite-empty', text: 'Inga databastabeller tillgängliga.'})
      ])
    : dom(doc, 'div', {class: 'src-sqlite-body'}, [
       dom(doc, 'div', {class: 'src-sqlite-upload-bar'}, [
        dom(doc, 'label', {class: 'src-btn', style: 'display:inline-flex;align-items:center;gap:6px'}, [
         doc.createTextNode(st.uploadFile ? `📂 ${st.uploadFile.name}` : '📁 Välj .sqlite / .db-fil…'),
         dom(doc, 'input', {type: 'file', accept: '.sqlite,.sqlite3,.db', 'data-sqlite-file': true, hidden: true})
        ]),
        st.uploadTables.length
         ? dom(
            doc,
            'select',
            {'data-sqlite-upload-table': true, class: 'src-btn sm'},
            st.uploadTables.map(t =>
             dom(doc, 'option', {value: t.name, selected: st.uploadTable === t.name, text: `${t.name} (${Number(t.rowCount ?? 0)} rader)`})
            )
           )
         : null,
        st.uploadTable
         ? dom(doc, 'button', {
            type: 'button',
            class: 'src-btn sm primary',
            'data-sqlite-upload-sync': true,
            disabled: st.busy,
            text: st.busy ? 'Importerar…' : 'Importera till Source'
           })
         : null
       ]),
       uploadCols.length
        ? dom(doc, 'label', {class: 'src-field'}, [
           dom(doc, 'span', {text: 'Titelkolumn på korten'}),
           dom(
            doc,
            'select',
            {'data-sqlite-upload-title-col': true},
            uploadCols.map(c => dom(doc, 'option', {value: c, selected: st.uploadTitleColumn === c, text: c}))
           )
          ])
        : null,
       st.uploadPreview
        ? renderPreviewTable(doc, st.uploadPreview)
        : dom(doc, 'div', {class: 'src-sqlite-empty', text: 'Välj en lokal SQLite-fil (.sqlite, .sqlite3, .db) för att bläddra i dess tabeller.'})
      ])
  ])
 );
}

export function wireSourceSqliteModalEvents(host) {
 const modal = host.shell.querySelector('.src-sqlite-modal');
 if (!modal) return;
 const st = ensureState(host);
 modal.querySelectorAll('[data-sqlite-tab]').forEach(btn =>
  btn.addEventListener('click', () => {
   st.tab = btn.dataset.sqliteTab === 'upload' ? 'upload' : 'catalog';
   st.error = '';
   host.render();
  })
 );
 modal.querySelectorAll('[data-c3-quick]').forEach(btn =>
  btn.addEventListener('click', () => {
   const ds = btn.dataset.c3Quick;
   if (ds) void runQuickC3Import(host, ds, btn.textContent?.trim() || ds);
  })
 );
 modal.querySelectorAll('[data-sqlite-pick]').forEach(btn =>
  btn.addEventListener('click', () => {
   st.selectedKey = btn.dataset.sqlitePick || '';
   st.preview = null;
   st.titleColumn = '';
   void runCatalogPreview(host);
  })
 );
 modal.querySelector('[data-sqlite-preview]')?.addEventListener('click', () => void runCatalogPreview(host));
 modal.querySelector('[data-sqlite-sync]')?.addEventListener('click', () => void runCatalogSync(host));
 modal.querySelector('[data-sqlite-title-col]')?.addEventListener('change', e => {
  st.titleColumn = e.target.value;
 });
 modal.querySelector('[data-sqlite-file]')?.addEventListener('change', e => {
  const file = e.target.files?.[0];
  if (file) void runUploadPreview(host, file);
 });
 modal.querySelector('[data-sqlite-upload-table]')?.addEventListener('change', e => {
  st.uploadTable = e.target.value;
  if (st.uploadFile) void runUploadPreview(host, st.uploadFile, st.uploadTable);
 });
 modal.querySelector('[data-sqlite-upload-title-col]')?.addEventListener('change', e => {
  st.uploadTitleColumn = e.target.value;
 });
 modal.querySelector('[data-sqlite-upload-sync]')?.addEventListener('click', () => void runUploadSync(host));
}
