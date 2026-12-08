import {itemMetaManifestOps} from '../core/itemMeta.mjs';
import {defineToolManifest} from '../protocol/manifest.mjs';
import {applySourceOp} from './model.mjs';

export const SOURCE_MANIFEST = defineToolManifest({
 tool: 'source',
 label: 'Concept | Source',
 summary: 'Kurateringsbart källflöde med inkorg, regler, vyer, godkännande (Org / Publikt) och content-addressed Blob Store.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'toast'],
 apply: (doc, op, actor) => applySourceOp(doc, op, actor),
 ops: {
  'source.title': {
   description: 'Byt namn på Source-dokumentet.',
   risk: 'write',
   params: {title: 'string'}
  },
  'source.star': {
   description: 'Stjärnmärk eller avmarkera ett Source-dokument.',
   risk: 'write',
   params: {starred: 'boolean?'}
  },
  'source.upsert': {
   description: 'Skapa eller idempotent uppdatera ett källobjekt (matchar id eller sourceRef).',
   risk: 'write',
   params: {
    id: 'string?',
    kind: 'string?',
    title: 'string',
    summary: 'string?',
    body: 'string?',
    category: 'string?',
    tags: 'array?',
    status: 'string?',
    visibility: 'string?',
    media: 'array?'
   }
  },
  'source.upsertBatch': {
   description: 'Skapa eller idempotent uppdatera upp till 200 källobjekt i samma operation.',
   risk: 'write',
   params: {objects: 'array'}
  },
  'source.update': {
   description: 'Uppdatera fält eller status på ett befintligt objekt.',
   risk: 'write',
   params: {id: 'string', patch: 'object'}
  },
  'source.approve': {
   description: 'Godkänn eller ändra synlighet (t.ex. public-approved) för ett eller flera objekt.',
   risk: 'write',
   params: {ids: 'array', status: 'string?', visibility: 'string?'}
  },
  'source.delete': {
   description: 'Ta bort ett eller flera källobjekt.',
   risk: 'destructive',
   params: {ids: 'array'}
  },
  'rule.upsert': {
   description: 'Lägg till eller uppdatera en deterministisk kategoriseringsregel.',
   risk: 'write',
   params: {rule: 'object'}
  },
  'rule.delete': {
   description: 'Ta bort en regel.',
   risk: 'destructive',
   params: {ruleId: 'string'}
  },
  'rule.runAll': {
   description: 'Kör alla aktiva kategoriseringsregler över befintliga objekt.',
   risk: 'write',
   params: {}
  },
  'rule:accept': {
   description: 'Acceptera ett regelförslag (`föreslå`) med spårad `appliedByRuleId`.',
   risk: 'write',
   params: {ruleId: 'string', objectId: 'string?'}
  },
  'rule.accept': {
   description: 'Acceptera ett regelförslag (`föreslå`) med spårad `appliedByRuleId`.',
   risk: 'write',
   params: {ruleId: 'string', objectId: 'string?'}
  },
  'rule:revert': {
   description: 'Ångra ändringar eller förslag som applicerats av en specifik regel.',
   risk: 'write',
   params: {ruleId: 'string', objectId: 'string?', disableRule: 'boolean?'}
  },
  'rule.revert': {
   description: 'Ångra ändringar eller förslag som applicerats av en specifik regel.',
   risk: 'write',
   params: {ruleId: 'string', objectId: 'string?', disableRule: 'boolean?'}
  },
  'connector.upsert': {
   description: 'Lägg till eller uppdatera en extern källanslutning.',
   risk: 'write',
   params: {id: 'string?', connector: 'object?'}
  },
  'connector.delete': {
   description: 'Ta bort en källanslutning.',
   risk: 'destructive',
   params: {connectorId: 'string'}
  },
  'view.upsert': {
   description: 'Skapa eller uppdatera en namngiven vy med filter och layout.',
   risk: 'write',
   params: {view: 'object'}
  },
  'view.delete': {
   description: 'Ta bort en anpassad vy.',
   risk: 'destructive',
   params: {viewId: 'string'}
  },
  ...itemMetaManifestOps({id: 'string'})
 },
 summarize(doc, {focusId = null} = {}) {
  const objects = Object.values(doc?.objects || {});
  const byStatus = {inbox: 0, approved: 0, archived: 0, hidden: 0};
  for (const o of objects) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const shown = (focusId && doc?.objects?.[focusId] ? [doc.objects[focusId]] : objects).slice(0, 40);
  const lines = [
   `# Source: ${doc?.title || 'Concept | Source'} (${doc?.id || ''})`,
   `Objekt: ${objects.length} (inkorg: ${byStatus.inbox}, godkända: ${byStatus.approved}, arkiv: ${byStatus.archived})`,
   `Vyer: ${(doc?.views || []).map(v => `${v.id} (${v.name})`).join(', ')}`,
   ...shown.map(o => `- [${o.id}] (${o.kind} · ${o.status} · ${o.visibility}) ${o.title}${o.category ? ` [${o.category}]` : ''}`)
  ];
  return {
   data: {
    title: doc?.title,
    count: objects.length,
    byStatus,
    views: doc?.views || [],
    objects: shown
   },
   markdown: lines.join('\n')
  };
 }
});
