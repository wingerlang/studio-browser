import {defineToolManifest} from '../protocol/manifest.mjs';
import {applyStudioOp} from './model.mjs';

export const STUDIO_MANIFEST = defineToolManifest({
 tool: 'studio',
 label: 'Concept | Space',
 summary: 'Arbetsyta med flikar, split-screen, synkade teman och inbäddade verktyg.',
 facilitateCapabilities: ['lockEditing', 'revealHidden', 'advanceStagePhase', 'toast'],
 apply: (doc, op) => applyStudioOp(doc, op),
 ops: {
  'studio:setTitle': {description: 'Byt titel på arbetsytan.', risk: 'write', params: {title: 'string'}},
  'studio:setTheme': {description: 'Byt tema i arbetsytan.', risk: 'write', params: {theme: 'string'}},
  'studio:setSurface': {description: 'Byt bakgrundsyta i arbetsytan.', risk: 'write', params: {surface: 'string'}},
  'studio:setWatermark': {description: 'Uppdatera vattenmärke för arbetsytan.', risk: 'write', params: {watermark: 'object?'}},
  'studio:setTimer': {description: 'Starta eller stoppa arbetsyte-timer.', risk: 'write', params: {timer: 'object?'}},
  'studio:setLayout': {description: 'Byt split-layout (1, 2-col, 3-col, 2x2, sidebar).', risk: 'write', params: {layout: 'string'}},
  'studio:setSplitRatio': {description: 'Justera storleksfördelning mellan split-rutor.', risk: 'write', params: {splitRatio: 'number'}},
  'studio:setActivePane': {description: 'Sätt aktiv split-ruta via paneIndex.', risk: 'write', params: {paneIndex: 'number'}},
  'studio:addTab': {
   description: 'Lägg till en ny verktygsflik i arbetsytan.',
   risk: 'write',
   params: {tool: 'string', roomId: 'string', title: 'string?', tabId: 'string?'}
  },
  'studio:duplicateTab': {description: 'Duplicera en befintlig verktygsflik.', risk: 'write', params: {tabId: 'string'}},
  'studio:closeTab': {description: 'Stäng en flik i arbetsytan.', risk: 'destructive', params: {tabId: 'string'}},
  'studio:renameTab': {description: 'Byt namn på en flik.', risk: 'write', params: {tabId: 'string', title: 'string'}},
  'studio:togglePinTab': {description: 'Fäst eller lossa en flik.', risk: 'write', params: {tabId: 'string'}},
  'studio:activateTab': {description: 'Aktivera en flik i aktiv ruta.', risk: 'write', params: {tabId: 'string', paneIndex: 'number?'}},
  'studio:closePane': {description: 'Stäng en aktiv split-ruta.', risk: 'write', params: {paneIndex: 'number'}},
  'studio:moveTabToPane': {description: 'Flytta en flik till en specifik split-ruta.', risk: 'write', params: {tabId: 'string', paneIndex: 'number'}},
  'studio:savePreset': {description: 'Spara nuvarande layout och flikar som en preset.', risk: 'write', params: {name: 'string', id: 'string?'}},
  'studio:loadPreset': {description: 'Ladda en sparad arbetsyte-preset.', risk: 'write', params: {presetId: 'string'}}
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
