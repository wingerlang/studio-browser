// Programspecifika verktygs-addons för Concept | Notes (T-1861).
// Fungerar identiskt fristående och inbäddat via samma addon-kärna (0 innerHTML, 0 any, 0 node:*).

import {getDefaultToolAddonRegistry} from '../../core/toolAddons.mjs';

/** @typedef {import('../../types/suite.d.mts').ConceptToolAddonDefinition} ConceptToolAddonDefinition */

/** @type {ReadonlyArray<ConceptToolAddonDefinition>} */
export const NOTES_ADDONS = Object.freeze([
 {
  id: 'notes.blocks',
  tool: 'notes',
  title: 'Strukturblock',
  icon: '📝',
  description: 'Infoga rubriker, checklistor, beslut och inbäddade Ark',
  order: 10,
  surfaces: ['toolbar', 'contextMenu', 'commandPalette', 'embeddedBar'],
  getItems: () => [
   {
    id: 'notes-add-heading',
    label: '+ Rubrik',
    icon: 'H1',
    aliases: ['rubrik', 'heading'],
    run: async c => {
     await c.dispatchOp?.({type: 'block:add', pageId: c.extra?.pageId, kind: 'heading', text: 'Ny rubrik'});
    }
   },
   {
    id: 'notes-add-checklist',
    label: '+ Checklista',
    icon: '☑',
    aliases: ['checklista', 'todo'],
    run: async c => {
     await c.dispatchOp?.({type: 'block:add', pageId: c.extra?.pageId, kind: 'checklist'});
    }
   },
   {
    id: 'notes-add-decision',
    label: '+ Beslutskort',
    icon: '⚖',
    aliases: ['beslut', 'decision'],
    run: async c => {
     await c.dispatchOp?.({type: 'block:add', pageId: c.extra?.pageId, kind: 'paragraph', text: 'BESLUT: '});
    }
   },
   {
    id: 'notes-embed-ark',
    label: '+ Bädda in Ark',
    icon: '⊞',
    aliases: ['ark', 'kalkyl', 'embed'],
    run: async c => {
     await c.dispatchOp?.({type: 'block:add', pageId: c.extra?.pageId, kind: 'embed', embedTool: 'ark'});
    }
   }
  ]
 },
 {
  id: 'notes.living-data',
  tool: 'notes',
  title: 'Levande data',
  icon: '⚡',
  description: 'Live-referenser och what-if-sandbox i löptext',
  order: 20,
  surfaces: ['toolbar', 'commandPalette', 'embeddedBar'],
  getItems: () => [
   {
    id: 'notes-insert-live-ref',
    label: 'Infoga {{ref}}',
    icon: '🔗',
    aliases: ['ref', 'live', 'data'],
    run: async c => {
     await c.dispatchOp?.({type: 'notes:openRefPicker'});
    }
   },
   {
    id: 'notes-toggle-sandbox',
    label: 'What-if sandbox',
    icon: '🧪',
    aliases: ['sandbox', 'what-if'],
    run: async c => {
     await c.dispatchOp?.({type: 'notes:toggleSandbox'});
    }
   }
  ]
 }
]);

/** Registrerar alla Notes-addons i angivet eller globalt register. */
export function registerNotesAddons(registry = getDefaultToolAddonRegistry()) {
 const cleanups = NOTES_ADDONS.map(def => registry.register(def));
 return () => {
  for (const fn of cleanups) fn();
 };
}
