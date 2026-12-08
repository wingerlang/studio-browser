// Programspecifika verktygs-addons för Concept | Board (T-1861).
// Fungerar identiskt fristående och inbäddat via samma addon-kärna (0 innerHTML, 0 any, 0 node:*).

import {getDefaultToolAddonRegistry} from '../../core/toolAddons.mjs';

/** @typedef {import('../../types/suite.d.mts').ConceptToolAddonDefinition} ConceptToolAddonDefinition */

/** @type {ReadonlyArray<ConceptToolAddonDefinition>} */
export const BOARD_ADDONS = Object.freeze([
 {
  id: 'board.facilitation',
  tool: 'whiteboard',
  title: 'Board-verktyg',
  icon: '◫',
  description: 'Lappar, sektioner, tyst runda och röstning',
  order: 10,
  surfaces: ['toolbar', 'contextMenu', 'commandPalette', 'embeddedBar'],
  getItems: () => [
   {
    id: 'board-new-note',
    label: '+ Ny lapp',
    icon: '🗒',
    aliases: ['lapp', 'note', 'kort'],
    run: async c => {
     await c.dispatchOp?.({type: 'note.create', title: 'Ny lapp'});
    }
   },
   {
    id: 'board-new-section',
    label: '+ Sektion',
    icon: '▭',
    aliases: ['sektion', 'kolumn'],
    run: async c => {
     await c.dispatchOp?.({type: 'section.create', title: 'Ny sektion'});
    }
   },
   {
    id: 'board-silent-round',
    label: 'Tyst runda',
    icon: '🤫',
    aliases: ['tyst', 'silent'],
    run: async c => {
     await c.dispatchOp?.({type: 'session.setSilent', silent: true});
    }
   },
   {
    id: 'board-voting',
    label: 'Röstning (3)',
    icon: '★',
    aliases: ['rosta', 'vote'],
    run: async c => {
     await c.dispatchOp?.({type: 'session.setVoting', votesPerUser: 3});
    }
   }
  ]
 },
 {
  id: 'board.embeds',
  tool: 'whiteboard',
  title: 'Inbäddade vyer',
  icon: '🧩',
  description: 'Bädda in Ark eller ordna rutnät',
  order: 20,
  surfaces: ['toolbar', 'commandPalette'],
  getItems: () => [
   {
    id: 'board-embed-ark',
    label: '+ Bädda in Ark',
    icon: '⊞',
    aliases: ['ark', 'embed'],
    run: async c => {
     await c.dispatchOp?.({type: 'embed.create', kind: 'tool', tool: 'ark'});
    }
   },
   {
    id: 'board-auto-grid',
    label: 'Auto-rutnät',
    icon: '▦',
    aliases: ['rutnat', 'grid', 'ordna'],
    run: async c => {
     await c.dispatchOp?.({type: 'layout.autoGrid'});
    }
   }
  ]
 }
]);

/** Registrerar alla Board-addons i angivet eller globalt register. */
export function registerBoardAddons(registry = getDefaultToolAddonRegistry()) {
 const cleanups = BOARD_ADDONS.map(def => registry.register(def));
 return () => {
  for (const fn of cleanups) fn();
 };
}
