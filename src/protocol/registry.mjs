// Centralt register över alla Concept-verktygs ToolManifest.

import {WHITEBOARD_MANIFEST} from '../whiteboard/manifest.mjs';
import {DECK_MANIFEST} from '../deck/manifest.mjs';
import {NOTES_MANIFEST} from '../notes/manifest.mjs';
import {ARK_MANIFEST} from '../ark/manifest.mjs';
import {MINDMAP_MANIFEST} from '../mindmap/manifest.mjs';
import {PULSE_MANIFEST} from '../pulse/manifest.mjs';
import {SOURCE_MANIFEST} from '../source/manifest.mjs';
import {MESSAGES_MANIFEST} from '../messages/manifest.mjs';
import {STUDIO_MANIFEST} from '../studio/manifest.mjs';

const ALIASES = {
 board: 'whiteboard',
 mind: 'mindmap',
 src: 'source',
 msg: 'messages',
 mail: 'messages',
 inbox: 'messages',
 space: 'studio'
};

export const TOOL_MANIFESTS = {
 whiteboard: WHITEBOARD_MANIFEST,
 deck: DECK_MANIFEST,
 notes: NOTES_MANIFEST,
 ark: ARK_MANIFEST,
 mindmap: MINDMAP_MANIFEST,
 pulse: PULSE_MANIFEST,
 source: SOURCE_MANIFEST,
 messages: MESSAGES_MANIFEST,
 studio: STUDIO_MANIFEST
};

export function resolveToolName(tool) {
 const key = String(tool || '')
  .trim()
  .toLowerCase();
 return ALIASES[key] || key;
}

export function getToolManifest(tool) {
 return TOOL_MANIFESTS[resolveToolName(tool)] || null;
}

export function listToolManifests() {
 return Object.values(TOOL_MANIFESTS);
}

export function getAllManifestSchemas() {
 return Object.fromEntries(listToolManifests().map(m => [m.tool, m.toJsonSchema()]));
}

export function summarizeDocument(tool, doc, opts = {}) {
 const m = getToolManifest(tool);
 if (!m)
  return {
   tool,
   id: doc?.id || '',
   title: doc?.title || '',
   markdown: JSON.stringify(doc, null, 2)
  };
 return m.summarize(doc, opts);
}

export function dryRunDocumentOps(tool, doc, ops, actor) {
 const m = getToolManifest(tool);
 if (!m) return {ok: false, error: `Okänt verktyg: ${tool}`, failedIndex: 0};
 return m.dryRunBatch(doc, ops, actor);
}
