// CSV/TSV/JSON-import, filhanteringsväljare och tvåvägssparande för Concept | Ark.

import {buildImportOpsFromDataSpec, parseDataFileToArkSpec, serializeSheetToCsv, serializeSheetToJson} from '../dataFiles.mjs';

/** Öppnar filväljare för CSV, TSV eller tabulär JSON. */
export async function openDataFilePicker(host) {
 if (!host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }
 if (typeof globalThis.showOpenFilePicker === 'function') {
  try {
   const [handle] = await globalThis.showOpenFilePicker({
    multiple: false,
    types: [
     {
      description: 'CSV, TSV eller tabulär JSON',
      accept: {
       'text/csv': ['.csv'],
       'text/tab-separated-values': ['.tsv'],
       'application/json': ['.json']
      }
     }
    ]
   });
   if (!handle) return;
   const file = await handle.getFile();
   const text = await file.text();
   importDataFileContent(host, text, file.name, handle);
   return;
  } catch (err) {
   if (err?.name === 'AbortError') return;
  }
 }
 const inp = document.createElement('input');
 inp.type = 'file';
 inp.accept = '.csv,.tsv,.json,text/csv,application/json,text/tab-separated-values';
 inp.addEventListener('change', async () => {
  const file = inp.files?.[0];
  if (!file) return;
  const text = await file.text();
  importDataFileContent(host, text, file.name, null);
 });
 inp.click();
}

/** Importerar textinnehåll från CSV/TSV/JSON till aktivt eller nytt blad. */
export function importDataFileContent(host, text, filename = 'data.csv', handle = null, {replaceSheetId = null} = {}) {
 const sheet = replaceSheetId ? host.doc?.sheets?.[replaceSheetId] : host.activeSheet();
 if (!host.doc || !sheet) return false;
 const spec = parseDataFileToArkSpec(text, {filename});
 if (!spec.ok) {
  host.showToast(spec.error || 'Kunde inte öppna filen.');
  return false;
 }
 const isEmptySheet = Object.keys(sheet.cells || {}).length === 0;
 const target = replaceSheetId || isEmptySheet ? 'replace-sheet' : 'new-sheet';
 const targetSid = target === 'replace-sheet' ? sheet.id : `sheet_file_${Date.now().toString(36)}`;
 const ops = buildImportOpsFromDataSpec(spec, {
  target,
  sheetId: targetSid,
  existingSheet: sheet
 });
 if (target === 'replace-sheet') {
  ops.unshift({
   type: 'sheet:rename',
   sheetId: targetSid,
   name: spec.sheetName
  });
 }
 for (const op of ops) {
  host.sendOp({...op, _fromFileSync: true});
 }
 host.linkedFiles.set(targetSid, {
  handle,
  filename: spec.meta?.filename || filename,
  format: spec.format,
  meta: spec.meta,
  dirty: false,
  canWriteBack: Boolean(handle?.createWritable)
 });
 host.render();
 const truncNote = spec.truncated ? ` (kapad till ${spec.rows.length + 1}×${spec.headers.length})` : '';
 host.showToast(`Öppnade ${filename}${truncNote} · tvåvägssparande redo`);
 return true;
}

/** Sparar tillbaka ändringar till kopplad CSV/JSON-fil eller laddar ner kopia. */
export async function saveLinkedDataFile(host, sheetId = null) {
 const sid = sheetId || host.activeSheet()?.id;
 const linked = sid ? host.linkedFiles.get(sid) : null;
 if (!sid || !linked || !host.doc) return false;
 const content =
  linked.format === 'json'
   ? serializeSheetToJson(host.doc, sid, linked.meta)
   : serializeSheetToCsv(host.doc, sid, {
      delimiter: linked.meta?.delimiter || ','
     });

 if (linked.handle?.createWritable) {
  try {
   const writable = await linked.handle.createWritable();
   await writable.write(content);
   await writable.close();
   linked.dirty = false;
   host.render();
   host.showToast(`Sparade ändringar till ${linked.filename}`);
   return true;
  } catch (err) {
   host.showToast(`Kunde inte skriva till filen (${err?.message || 'nekat'}) — laddar ner kopia`);
  }
 } else if (typeof globalThis.showSaveFilePicker === 'function') {
  try {
   const handle = await globalThis.showSaveFilePicker({
    suggestedName: linked.filename
   });
   const writable = await handle.createWritable();
   await writable.write(content);
   await writable.close();
   linked.handle = handle;
   linked.filename = handle.name || linked.filename;
   linked.canWriteBack = true;
   linked.dirty = false;
   host.render();
   host.showToast(`Sparade & kopplade till ${linked.filename}`);
   return true;
  } catch (err) {
   if (err?.name === 'AbortError') return false;
  }
 }
 const mime = linked.format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
 const blob = new Blob([content], {type: mime});
 const url = URL.createObjectURL(blob);
 const a = document.createElement('a');
 a.href = url;
 a.download = linked.filename || `export.${linked.format || 'csv'}`;
 a.click();
 setTimeout(() => URL.revokeObjectURL(url), 500);
 linked.dirty = false;
 host.render();
 host.showToast(`Laddade ner uppdaterad ${linked.filename}`);
 return true;
}

/** Läser in en kopplad fil från disk på nytt. */
export async function reloadLinkedDataFile(host, sheetId = null) {
 const sid = sheetId || host.activeSheet()?.id;
 const linked = sid ? host.linkedFiles.get(sid) : null;
 if (!sid || !linked?.handle) return false;
 const file = await linked.handle.getFile();
 const text = await file.text();
 return importDataFileContent(host, text, file.name, linked.handle, {
  replaceSheetId: sid
 });
}
