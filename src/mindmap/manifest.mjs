import {itemMetaManifestOps} from '../core/itemMeta.mjs';
import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyMindmapOp} from './model.mjs';

export const MINDMAP_MANIFEST = defineToolManifest({
 tool: 'mindmap',
 label: 'Concept | Mind',
 summary: 'Tankekarta med radiell/organisk/träd-layout, riktade grenar, hopfällning, färger och röstning.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'toggleAnonymousVotes', 'pingMention', 'rollDice', 'toast'],
 apply: (doc, op, actor) => applyMindmapOp(doc, op, actor),
 ops: {
  'node.add': {
   description: 'Lägg till en undergren under parentId.',
   risk: 'write',
   params: {id: 'string?', parentId: 'string', text: 'string', color: 'string?', side: 'string?'}
  },
  'node.update': {
   description: 'Ändra text, färg, dx/dy, beskrivning eller taggar på en nod.',
   risk: 'write',
   params: {id: 'string', text: 'string?', color: 'string?', description: 'string?', dx: 'number?', dy: 'number?'}
  },
  'node.delete': {description: 'Ta bort en nod och dess underträd.', risk: 'destructive', params: {id: 'string'}},
  'node.move': {
   description: 'Flytta nod under ny föräldranod.',
   risk: 'write',
   params: {id: 'string', newParentId: 'string'}
  },
  'node.toggleCollapse': {description: 'Fäll ihop eller expandera en nod.', risk: 'write', params: {id: 'string'}},
  'node.vote': {description: 'Rösta på en gren.', risk: 'write', params: {id: 'string'}},
  'mindmap.settings': {
   description: 'Ändra layoutläge, detaljnivå, tema, timer, vattenmärke eller redigeringsbehörighet.',
   risk: 'write',
   params: {layoutMode: 'string?', detailMode: 'string?', theme: 'string?', permissions: 'object?', timer: 'object?', watermark: 'object?'}
  },
  'mindmap.resetLayout': {description: 'Återställ manuella nodpositioner till automatisk layout.', risk: 'write', params: {}},
  'widget.update': {
   description: 'Uppdatera inbäddad live-widget (timer, poll, etc.).',
   risk: 'write',
   params: {id: 'string', kind: 'string', action: 'string?'}
  },
  'projection.bind': {description: 'Koppla tankekartan till ett live-Ark 1:1.', risk: 'write', params: {binding: 'object'}},
  'projection.unbind': {description: 'Koppla loss en aktiv 1:1-projektion.', risk: 'destructive', params: {id: 'string?', targetRoomId: 'string?'}},
  ...itemMetaManifestOps({id: 'string'})
 },
 summarize(doc, {focusId = null} = {}) {
  const nodes = Object.values(doc.nodes || {});
  const root = doc.nodes?.[doc.rootId];
  const sample = (focusId && doc.nodes?.[focusId] ? [doc.nodes[focusId], ...nodes.filter(n => n.id !== focusId)] : nodes)
   .slice(0, 45)
   .map(n => ({id: n.id, parentId: n.parentId || null, text: n.text || '', votes: n.votes?.length || 0}));
  const lines = [
   `# Mind: ${doc.title || root?.text || 'Tankekarta'} (${doc.id || ''})`,
   `Rot: ${doc.rootId || '-'} | Layout: ${doc.layoutMode || 'radial'} | Noder: ${nodes.length}`,
   ...sample.map(n => `- [${n.id}]${n.parentId ? ` (← ${n.parentId})` : ' (ROT)'} ${n.text}`)
  ];
  return {
   data: {title: doc.title, rootId: doc.rootId, layoutMode: doc.layoutMode, nodeCount: nodes.length, nodes: sample},
   markdown: lines.join('\n')
  };
 }
});
