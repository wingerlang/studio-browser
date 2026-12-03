// Consid | Sample-connector för Concept | Source och Magic Finder (100 % syntetiska demodata).
import {SAMPLE_SCHEMAS, generateSampleSchemaRows} from '../../suite/datasets.mjs';
import {applySourceOp, createSourceState} from '../model.mjs';

export const SAMPLE_SOURCE_ID = 'src_consid_sample';
export const SAMPLE_SOURCE_LABEL = 'Consid | Sample';

/** Returnera metadata för samtliga officiella Consid | Sample-scheman, märkta DEMO. */
export function listSampleSchemas() {
 return SAMPLE_SCHEMAS.map(s => ({
  id: s.id,
  label: s.label,
  description: s.description,
  defaultRows: s.defaultRows,
  columns: s.columns,
  synthetic: true,
  badge: 'DEMO',
  sourceId: SAMPLE_SOURCE_ID
 }));
}

/** Bygg sökbara katalogposter för Magic Finder (alltid isolerade från äkta kontorsdata). */
export function buildSampleCatalogEntries(seed = 'consid_sample_v1') {
 return SAMPLE_SCHEMAS.map(schema => {
  const gen = generateSampleSchemaRows(schema.id, {rows: 3, seed});
  return {
   id: `sample_${schema.id}`,
   schemaId: schema.id,
   sourceId: SAMPLE_SOURCE_ID,
   sourceTitle: SAMPLE_SOURCE_LABEL,
   label: schema.label,
   description: schema.description,
   badge: 'DEMO',
   synthetic: true,
   command: `/sample ${schema.id}`,
   previewHeaders: gen?.headers || schema.columns.map(c => c.title),
   previewRows: gen?.rows?.slice(1, 4) || []
  };
 });
}

/** Skapa ett komplett Concept | Source-dokument laddat med syntetiska Consid | Sample-dataset. */
export function createSampleSourceState({seed = 'consid_sample_v1', rows = 6, actor = {id: 'system', name: SAMPLE_SOURCE_LABEL, role: 'admin'}} = {}) {
 const base = createSourceState({id: SAMPLE_SOURCE_ID, title: SAMPLE_SOURCE_LABEL});
 const objects = SAMPLE_SCHEMAS.map(schema => {
  const gen = generateSampleSchemaRows(schema.id, {rows, seed});
  return {
   id: `obj_sample_${schema.id}`,
   kind: 'table',
   title: `${schema.label} (Demo)`,
   summary: schema.description,
   category: 'Consid | Sample',
   tags: ['demo', 'syntetisk', schema.id],
   status: 'approved',
   visibility: 'org',
   fields: {schemaId: schema.id, synthetic: 'true', badge: 'DEMO', headers: (gen?.headers || []).join(', ')},
   rows: gen?.rows || [],
   sourceRef: {connectorId: 'consid_sample', externalId: `sample:${schema.id}`}
  };
 });
 const res = applySourceOp(base, {type: 'source.upsertBatch', objects}, actor);
 return res.ok ? res.state : base;
}
