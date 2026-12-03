import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyMindmapOp} from './model.mjs';

export const MINDMAP_MANIFEST = defineToolManifest({
 tool: 'mindmap',
 label: 'Concept | Mind',
 summary: 'Tankekarta med radiell/organisk/träd-layout, riktade grenar, hopfällning, färger och röstning.',
 apply: (doc, op, actor) => applyMindmapOp(doc, op, actor),
 ops: {
  'node.add': {
   description: 'Lägg till en undergren under parentId.',
   risk: 'write',
   params: {id: 'string?', parentId: 'string', text: 'string', color: 'string?', side: 'string?'}
  },
  'node.update': {
   description: 'Ändra text, färg, beskrivning eller taggar på en nod.',
   risk: 'write',
   params: {id: 'string', text: 'string?', color: 'string?', description: 'string?'}
  },
  'node.delete': {description: 'Ta bort en nod och dess underträd.', risk: 'destructive', params: {id: 'string'}},
  'node.move': {
   description: 'Flytta nod under ny förälder eller manuell dx/dy.',
   risk: 'write',
   params: {id: 'string', parentId: 'string?', dx: 'number?', dy: 'number?'}
  },
  'node.toggleCollapse': {description: 'Fäll ihop eller expandera en nod.', risk: 'write', params: {id: 'string'}},
  'node.vote': {description: 'Rösta på en gren.', risk: 'write', params: {id: 'string'}},
  'mindmap.settings': {description: 'Ändra layoutläge, tema eller redigeringsbehörighet.', risk: 'write', params: {layoutMode: 'string?', theme: 'string?'}},
  'mindmap.resetLayout': {description: 'Återställ manuella nodpositioner till automatisk layout.', risk: 'write', params: {}}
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
