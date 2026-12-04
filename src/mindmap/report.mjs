// Rapportgenerator för Mindmap: strukturerad trädlista, Markdown, HTML och Mermaid.

import {escHtml} from '../core/sanitize.mjs';
import {buildStandardReport, buildWidgetCtx} from '../protocol/reportBase.mjs';
import {renderLiveWidgetsToPlainText} from '../suite/liveWidgets.mjs';

const esc = escHtml;

export function buildMindmapReport(state) {
 const wctx = buildWidgetCtx(state);
 const plain = v => renderLiveWidgetsToPlainText(v, wctx);
 const nodes = state.nodes ?? {};
 const children = new Map();
 for (const n of Object.values(nodes)) {
  if (!n.parentId || !nodes[n.parentId]) continue;
  const list = children.get(n.parentId) ?? [];
  list.push(n);
  children.set(n.parentId, list);
 }
 for (const list of children.values()) list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

 const lines = [];
 const visited = new Set();
 const walk = (id, depth) => {
  if (!id || visited.has(id) || depth > 200) return;
  const n = nodes[id];
  if (!n) return;
  visited.add(id);
  const votes = n.votes?.length ? ` (${n.votes.length} ⭐)` : '';
  lines.push(`${'  '.repeat(depth)}- ${plain(n.text)}${votes}`);
  for (const kid of children.get(id) ?? []) walk(kid.id, depth + 1);
 };
 walk(state.rootId, 0);

 const markdown = lines.join('\n');
 const itemCount = Math.max(0, Object.keys(nodes).length - 1);
 return buildStandardReport({
  kind: 'mindmap',
  id: state.id,
  title: plain(state.title || 'Tankekarta'),
  itemCount,
  summary: `${itemCount} grenar runt ”${plain(nodes[state.rootId]?.text ?? 'Kärna')}”`,
  markdown,
  extra: {mermaid: mindmapToMermaid(state)}
 });
}

export function mindmapToMermaid(state) {
 const wctx = buildWidgetCtx(state);
 const plain = v => renderLiveWidgetsToPlainText(v, wctx);
 const nodes = state.nodes ?? {};
 const lines = ['mindmap'];
 const children = new Map();
 for (const n of Object.values(nodes)) {
  if (!n.parentId || !nodes[n.parentId]) continue;
  const list = children.get(n.parentId) ?? [];
  list.push(n);
  children.set(n.parentId, list);
 }
 for (const list of children.values()) list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
 const visited = new Set();
 const walk = (id, depth) => {
  if (!id || visited.has(id) || depth > 200) return;
  const n = nodes[id];
  if (!n) return;
  visited.add(id);
  const label = plain(n.text).replace(/[()[\]]/g, '');
  lines.push(`${'  '.repeat(depth + 1)}${id === state.rootId ? `root((${label}))` : label}`);
  for (const kid of children.get(id) ?? []) walk(kid.id, depth + 1);
 };
 walk(state.rootId, 0);
 return lines.join('\n');
}

export function mindmapToMarkdown(report) {
 return `# ${report.title}\n\n${report.summary}\n\n${report.markdown}`;
}

export function mindmapToHtml(report) {
 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${esc(report.title)}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 16px;color:#18181b}pre{background:#f4f4f5;padding:16px;border-radius:8px;overflow:auto}</style></head><body><h1>${esc(report.title)}</h1><p>${esc(report.summary)}</p><pre>${esc(report.markdown)}</pre></body></html>`;
}
