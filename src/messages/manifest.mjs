// ToolManifest för Concept | Messages (`T-1810`) på det gemensamma exekveringsplanet (Single Execution Plane).
// Alla sammanfattningar projiceras alltid genom Zero-Leak `projectMessagesState`.

import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyMessagesOp} from './model.mjs';
import {projectMessagesState} from './record.mjs';

export const MESSAGES_MANIFEST = defineToolManifest({
 tool: 'messages',
 label: 'Concept | Messages',
 summary: 'Enhetlig kommunikationsbas för mejl, interna meddelanden, @notiser och förhandsvisade utskick med Zero-Leak-partitioner.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'toast'],
 apply: (doc, op, actor) => applyMessagesOp(doc, op, actor),
 ops: {
  'messages.title': {
   description: 'Byt namn på Messages-dokumentet.',
   risk: 'write',
   params: {title: 'string'}
  },
  'msg:upsert': {
   description: 'Skapa eller idempotent uppdatera ett meddelande inom samma säkerhetspartition.',
   risk: 'write',
   params: {message: 'object?'}
  },
  'msg:upsertBatch': {
   description: 'Skapa eller uppdatera upp till 200 meddelanden idempotent i en batch.',
   risk: 'write',
   params: {messages: 'array'}
  },
  'msg:markRead': {
   description: 'Markera ett eller flera synliga meddelanden som lästa/olästa enbart för aktuell aktör.',
   risk: 'write',
   params: {id: 'string?', ids: 'array?', read: 'boolean?'}
  },
  'msg:markThreadRead': {
   description: 'Markera alla synliga meddelanden i en tråd som lästa/olästa för aktuell aktör.',
   risk: 'write',
   params: {threadId: 'string', read: 'boolean?'}
  },
  'msg:archive': {
   description: 'Arkivera eller återställ meddelanden i aktuell aktörs vy.',
   risk: 'write',
   params: {id: 'string?', ids: 'array?', archived: 'boolean?'}
  },
  'msg:star': {
   description: 'Stjärnmärk eller avmarkera meddelanden för aktuell aktör.',
   risk: 'write',
   params: {id: 'string?', ids: 'array?', starred: 'boolean?'}
  },
  'msg:snooze': {
   description: 'Skjut upp (snooze) meddelanden till angiven tidpunkt för aktuell aktör.',
   risk: 'write',
   params: {id: 'string?', ids: 'array?', until: 'number?'}
  },
  'msg:bindConcept': {
   description: 'Fäst eller lossa ett eller flera meddelanden mot ett Koncept.',
   risk: 'write',
   params: {id: 'string?', ids: 'array?', conceptId: 'string?'}
  },
  'msg:approve': {
   description: 'Godkänn eller ändra synlighet (t.ex. public-approved) på icke-privata meddelanden.',
   risk: 'write',
   params: {id: 'string?', ids: 'array?', status: 'string?', visibility: 'string?', visibilityPartition: 'string?'}
  },
  'msg:prepareBroadcastDraft': {
   description: 'Skapa eller uppdatera ett utskicksutkast för manuell förhandsvisning (skickar aldrig automatiskt).',
   risk: 'write',
   params: {
    id: 'string?',
    title: 'string',
    bodyText: 'string?',
    body: 'string?',
    kind: 'string?',
    recipientScope: 'string?',
    recipientCount: 'number?',
    boundConceptId: 'string?',
    status: 'string?'
   }
  },
  'msg:delete': {
   description: 'Ta bort ett eller flera synliga meddelanden och rensa dess lässtatus.',
   risk: 'destructive',
   params: {id: 'string?', ids: 'array?'}
  }
 },
 summarize(doc, {focusId = null, actor = null, audienceView = false} = {}) {
  const hasActorId = Boolean(actor && (actor.principalId || actor.id));
  const safeActor = hasActorId ? actor : {id: 'g:anon', role: 'guest', isGuest: true};
  const projected = projectMessagesState(doc, safeActor, {audienceView: Boolean(audienceView)});
  const items = Object.values(projected.objects || {});
  const shown = (focusId && projected.objects?.[focusId] ? [projected.objects[focusId]] : items).slice(0, 40);
  const lines = [
   `# Concept | Messages: ${projected.title || 'Concept | Messages'} (${projected.id || ''})`,
   `Synliga meddelanden: ${projected.counts?.total ?? items.length} (olästa: ${projected.counts?.unread ?? 0})`,
   ...shown.map(m => `- [${m.id}] (${m.channel} · ${m.visibilityPartition} · ${m.status}) ${m.subject} — ${m.from?.name || 'Okänd'}`)
  ];
  return {
   data: {
    title: projected.title,
    counts: projected.counts,
    items: shown
   },
   markdown: lines.join('\n')
  };
 }
});
