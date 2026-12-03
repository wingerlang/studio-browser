import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyStudioOp} from './model.mjs';

export const STUDIO_MANIFEST = defineToolManifest({
 tool: 'studio',
 label: 'Concept | Space',
 summary: 'Arbetsyta med flikar, split-screen, synkade teman och inbäddade verktyg.',
 apply: (doc, op) => applyStudioOp(doc, op),
 ops: {
  'studio:setTitle': {description: 'Byt titel på arbetsytan.', risk: 'write', params: {title: 'string'}},
  'studio:setTheme': {description: 'Byt tema i arbetsytan.', risk: 'write', params: {theme: 'string'}},
  'studio:setLayout': {description: 'Byt split-layout (1, 2-col, 2-row, 2x2, sidebar).', risk: 'write', params: {layout: 'string'}},
  'studio:addTab': {description: 'Lägg till en ny verktygsflik i arbetsytan.', risk: 'write', params: {tool: 'string', roomId: 'string', title: 'string?'}},
  'studio:closeTab': {description: 'Stäng en flik i arbetsytan.', risk: 'destructive', params: {tabId: 'string'}},
  'studio:renameTab': {description: 'Byt namn på en flik.', risk: 'write', params: {tabId: 'string', title: 'string'}},
  'studio:activateTab': {description: 'Aktivera en flik i aktiv ruta.', risk: 'write', params: {tabId: 'string'}}
 },
 summarize(doc) {
  const tabs = Array.isArray(doc.tabs) ? doc.tabs : [];
  const lines = [
   `# Space: ${doc.title || 'Arbetsyta'} (${doc.id || ''})`,
   `Layout: ${doc.layout || '1'} | Tema: ${doc.theme || 'space'} | Flikar (${tabs.length}):`,
   ...tabs.map(t => `- [${t.tabId}] (${t.tool} -> ${t.roomId}) ${t.title || t.tool}`)
  ];
  return {
   data: {title: doc.title, layout: doc.layout, panes: doc.panes || [], tabs},
   markdown: lines.join('\n')
  };
 }
});
