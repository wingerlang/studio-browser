// Programspecifika verktygs-addons för Concept | Ark (T-1861).
// Fungerar identiskt både fristående och inbäddat i Notes/Board via samma kärna (0 innerHTML, 0 any, 0 node:*).

import {getDefaultToolAddonRegistry, registerToolAddon} from '../../core/toolAddons.mjs';

const ARK_ICON_SCENARIOS = '⇄';
const ARK_ICON_FORMAT = '❖';
const ARK_ICON_LAYERS = '◈';

/** @typedef {import('../../types/suite.d.mts').ConceptToolAddonDefinition} ConceptToolAddonDefinition */

/** @type {ReadonlyArray<ConceptToolAddonDefinition>} */
export const ARK_ADDONS = Object.freeze([
 {
  id: 'ark.quick-calc',
  tool: 'ark',
  title: 'Snabbkalkyler',
  icon: '∑',
  description: 'Lägg till rader, kolumner och standardformler',
  order: 10,
  surfaces: ['toolbar', 'contextMenu', 'commandPalette', 'embeddedBar'],
  getItems: ctx => [
   {
    id: 'ark-add-row',
    label: '+ Rad',
    icon: '＋',
    description: 'Lägg till en ny rad i arket',
    aliases: ['rad', 'row', 'ny rad'],
    run: async c => {
     await c.dispatchOp?.({type: 'row:insert', sheetId: c.extra?.sheetId || 'sheet_1'});
     c.toast?.('Ny rad tillagd i Ark');
    }
   },
   {
    id: 'ark-add-col',
    label: '+ Kolumn',
    icon: '⊞',
    description: 'Lägg till en ny kolumn i arket',
    aliases: ['kolumn', 'col'],
    run: async c => {
     await c.dispatchOp?.({type: 'col:insert', sheetId: c.extra?.sheetId || 'sheet_1'});
     c.toast?.('Ny kolumn tillagd i Ark');
    }
   },
   {
    id: 'ark-sum',
    label: '=SUMMA',
    icon: '∑',
    description: 'Infoga summamall i aktiv cell',
    aliases: ['sum', 'summa'],
    run: async c => {
     await c.dispatchOp?.({type: 'cell:set', sheetId: c.extra?.sheetId || 'sheet_1', key: c.extra?.cellKey || 'A1', raw: '=SUMMA(A1:A10)'});
     c.toast?.('Infogade =SUMMA(A1:A10)');
    }
   },
   {
    id: 'ark-avg',
    label: '=MEDEL',
    icon: 'x̄',
    description: 'Infoga medelvärdesmall i aktiv cell',
    aliases: ['medel', 'average'],
    run: async c => {
     await c.dispatchOp?.({type: 'cell:set', sheetId: c.extra?.sheetId || 'sheet_1', key: c.extra?.cellKey || 'A1', raw: '=MEDEL(A1:A10)'});
     c.toast?.('Infogade =MEDEL(A1:A10)');
    }
   }
  ]
 },
 {
  id: 'ark.scenarios',
  tool: 'ark',
  title: 'Scenarier',
  icon: ARK_ICON_SCENARIOS,
  description: 'Växla eller skapa kalkylscenarier',
  order: 20,
  surfaces: ['toolbar', 'commandPalette', 'embeddedBar'],
  getItems: () => [
   {
    id: 'ark-scenario-base',
    label: 'Bas-scenario',
    icon: '◆',
    description: 'Aktivera bas-scenario',
    aliases: ['scenario', 'bas'],
    run: async c => {
     await c.dispatchOp?.({type: 'scenario:select', scenarioId: 'base'});
     c.toast?.('Bas-scenario aktivt');
    }
   },
   {
    id: 'ark-scenario-new',
    label: '+ Scenario',
    icon: ARK_ICON_SCENARIOS,
    description: 'Skapa nytt scenario för jämförelse',
    aliases: ['nytt scenario', 'what-if'],
    run: async c => {
     await c.dispatchOp?.({type: 'scenario:create', title: 'Nytt scenario'});
     c.toast?.('Nytt scenario skapat');
    }
   }
  ]
 },
 {
  id: 'ark.format-filter',
  tool: 'ark',
  title: 'Format & Formler',
  icon: ARK_ICON_FORMAT,
  description: 'Talformat och formelvisning',
  order: 30,
  surfaces: ['toolbar', 'contextMenu', 'commandPalette', 'embeddedBar'],
  getItems: () => [
   {
    id: 'ark-fmt-currency',
    label: 'Valuta (kr)',
    icon: 'kr',
    description: 'Formatera kolumn som SEK',
    aliases: ['valuta', 'sek', 'kr'],
    run: async c => {
     await c.dispatchOp?.({type: 'col:setFormat', format: 'currency', currency: 'SEK'});
     c.toast?.('Valutaformat SEK');
    }
   },
   {
    id: 'ark-fmt-percent',
    label: 'Procent (%)',
    icon: '%',
    description: 'Formatera kolumn som procent',
    aliases: ['procent', 'percent'],
    run: async c => {
     await c.dispatchOp?.({type: 'col:setFormat', format: 'percent'});
     c.toast?.('Procentformat');
    }
   },
   {
    id: 'ark-toggle-formulas',
    label: 'Visa formler',
    icon: 'ƒx',
    description: 'Växla mellan resultat och formler',
    aliases: ['formler', 'formulas'],
    run: async c => {
     await c.dispatchOp?.({type: 'view:toggleFormulas'});
    }
   }
  ]
 },
 {
  id: 'ark.layers',
  tool: 'ark',
  title: 'Skyddade lager',
  icon: ARK_ICON_LAYERS,
  description: 'Kolumn- och radbehörighet (döljs i Audience View)',
  order: 40,
  audienceSafe: false,
  requiredCapabilities: ['facilitate'],
  surfaces: ['toolbar', 'contextMenu', 'commandPalette'],
  getItems: () => [
   {
    id: 'ark-protect-col',
    label: 'Skydda kolumn (Chef/HR)',
    icon: ARK_ICON_LAYERS,
    audienceSafe: false,
    description: 'Begränsa läs- och skrivrättighet på vald kolumn',
    aliases: ['skydda', 'lager', 'behorighet'],
    run: async c => {
     await c.dispatchOp?.({type: 'col:setSecurity', sheetId: c.extra?.sheetId || 'sheet_1', col: c.extra?.col || '0', depthTier: 'elevated:manager'});
     c.toast?.('Kolumnskydd uppdaterat');
    }
   }
  ]
 }
]);

/** Registrerar alla Ark-addons i angivet eller globalt register. */
export function registerArkAddons(registry = getDefaultToolAddonRegistry()) {
 const cleanups = ARK_ADDONS.map(def => registry.register(def));
 return () => {
  for (const fn of cleanups) fn();
 };
}

export {registerToolAddon};
