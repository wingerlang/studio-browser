// DOM-kontroller för levande prosa i Concept | Notes: inline sifferreglage, mini-diagram & 1-klicks "Skicka som Ark-förslag".
// Strikt utan innerHTML-tilldelning, < 500 rader, ren ESM.

import {queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {
 createNotesSandboxSession,
 deriveSliderBounds,
 fmtLivingNumber,
 parseLivingChartToken,
 parseLivingSliderToken,
 resolveArkCellTarget
} from './livingProseSandbox.mjs';

export {createNotesSandboxSession, deriveSliderBounds, parseLivingChartToken, parseLivingSliderToken, resolveArkCellTarget};

const SVG_NS = 'http://www.w3.org/2000/svg';
const safeStr = v => (v === null || v === undefined ? '' : String(v));

function createSvgNode(doc, tag, attrs = {}, text = '') {
 const node = doc.createElementNS(SVG_NS, tag);
 for (const [k, v] of Object.entries(attrs)) {
  if (v !== undefined && v !== null) node.setAttribute(k, String(v));
 }
 if (text !== '') node.textContent = text;
 return node;
}

/**
 * @typedef {{ labels?: string[], series?: Array<{ color?: string, values?: number[] }>, isEmpty?: boolean }} MiniChartDataset
 */
/**
 * Bygger en ren SVG-DOM-nod för ett mini-diagram i Notes (utan innerHTML-tilldelning).
 * @param {MiniChartDataset | null} dataset
 * @param {{ type?: string, title?: string, width?: number, height?: number, documentObj?: Document }} [opts]
 */
export function renderMiniChartSvgDom(dataset, {type = 'bar', title = '', width = 240, height = 92, documentObj = globalThis.document} = {}) {
 const doc = documentObj;
 const svg = createSvgNode(doc, 'svg', {
  viewBox: `0 0 ${width} ${height}`,
  class: 'n-lp-chart-svg',
  role: 'img',
  'aria-label': title || 'Mini-diagram'
 });
 const labels = Array.isArray(dataset?.labels) ? dataset.labels : [];
 const series = Array.isArray(dataset?.series) ? dataset.series : [];
 if (!dataset || dataset.isEmpty || !labels.length || !series.length) {
  svg.append(
   createSvgNode(doc, 'text', {x: width / 2, y: height / 2, 'text-anchor': 'middle', fill: 'currentColor', opacity: '0.55', 'font-size': '10'}, 'Inga värden')
  );
  return svg;
 }

 const padL = 8;
 const padR = 8;
 const padT = 14;
 const padB = 18;
 const plotW = Math.max(40, width - padL - padR);
 const plotH = Math.max(24, height - padT - padB);
 const s0 = series[0];
 const vals = Array.isArray(s0.values) ? s0.values : [];
 const min = Math.min(0, ...(vals.length ? vals : [0]));
 const max = Math.max(1, ...(vals.length ? vals : [1]));
 const span = Math.max(1e-6, max - min);
 const yFor = v => padT + ((max - v) / span) * plotH;
 const zeroY = yFor(0);
 const color = s0.color || '#38bdf8';

 if (type === 'line' || type === 'area') {
  const pts = vals.map((v, i) => ({
   x: vals.length === 1 ? padL + plotW / 2 : padL + (i / (vals.length - 1)) * plotW,
   y: yFor(v),
   v
  }));
  if (type === 'area' && pts.length >= 2) {
   const d = `M ${pts[0].x.toFixed(1)} ${zeroY.toFixed(1)} ${pts.map(p => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} L ${pts[pts.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} Z`;
   svg.append(createSvgNode(doc, 'path', {d, fill: color, 'fill-opacity': '0.22'}));
  }
  if (pts.length >= 2) {
   svg.append(
    createSvgNode(doc, 'polyline', {
     fill: 'none',
     stroke: color,
     'stroke-width': '2',
     'stroke-linejoin': 'round',
     'stroke-linecap': 'round',
     points: pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
    })
   );
  }
  for (const p of pts) svg.append(createSvgNode(doc, 'circle', {cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: '2.8', fill: color}));
 } else {
  const stepX = plotW / Math.max(1, vals.length);
  const bw = Math.max(6, stepX * 0.66);
  vals.forEach((v, i) => {
   const x = padL + i * stepX + (stepX - bw) / 2;
   const vy = yFor(v);
   const topY = Math.min(vy, zeroY);
   const h = Math.max(2, Math.abs(vy - zeroY));
   svg.append(createSvgNode(doc, 'rect', {x: x.toFixed(1), y: topY.toFixed(1), width: bw.toFixed(1), height: h.toFixed(1), rx: '2', fill: color}));
   svg.append(
    createSvgNode(
     doc,
     'text',
     {x: (x + bw / 2).toFixed(1), y: Math.max(9, topY - 3).toFixed(1), 'text-anchor': 'middle', fill: 'currentColor', 'font-size': '8.5'},
     fmtLivingNumber(v, 1)
    )
   );
  });
 }

 labels.forEach((lbl, i) => {
  const x =
   type === 'line' || type === 'area'
    ? vals.length === 1
     ? padL + plotW / 2
     : padL + (i / (vals.length - 1)) * plotW
    : padL + (i + 0.5) * (plotW / Math.max(1, vals.length));
  const shortLbl = lbl.length > 8 ? `${lbl.slice(0, 7)}…` : lbl;
  svg.append(
   createSvgNode(doc, 'text', {x: x.toFixed(1), y: height - 4, 'text-anchor': 'middle', fill: 'currentColor', opacity: '0.7', 'font-size': '8.5'}, shortLbl)
  );
 });
 return svg;
}

/**
 * Kopplar levande prosa, sandlådeutvärdering, mini-diagram och 1-klicks `"Skicka som Ark-förslag"` till `<emergens-notes>`.
 * Använder enbart DOM-nodskapande utan innerHTML-tilldelning.
 */
export function attachLivingProseController(el, opts = {}) {
 const getDocs = () => {
  const custom = typeof opts.getSourceDocs === 'function' ? opts.getSourceDocs() : [];
  const space = el ? queryLiveSpaceDocs(el) : [];
  const extra = Array.isArray(el?._livingProseDocs) ? el._livingProseDocs : [];
  return [...custom, ...space, ...extra];
 };

 const sendProposalToHost = async item => {
  if (typeof opts.onSendProposal === 'function') return await opts.onSendProposal(item);
  const ev = new CustomEvent('notes-ark-proposal', {bubbles: true, composed: true, cancelable: true, detail: item});
  if (el?.dispatchEvent && !el.dispatchEvent(ev)) return {ok: true, via: 'studio'};
  const base = safeStr(el?.apiBase || el?.server || '').replace(/\/$/, '');
  if (!base || typeof fetch !== 'function') return {ok: false, via: 'none'};
  const hdrs = {'content-type': 'application/json', ...(el?.graphHeaders?.() || {}), ...(el?.csrfHeaders?.() || {})};
  const res = await fetch(`${base}/api/docs/${encodeURIComponent(item.arkDocId)}/op`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: hdrs,
   body: JSON.stringify({op: item.op})
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
 };

 const session = createNotesSandboxSession({
  getSourceDocs: getDocs,
  getConstants: () => el?._graphCatalog?.constants || [],
  getStreams: () => el?._graphCatalog?.streams || [],
  getActor: () => el?.me || null,
  onSendProposal: sendProposalToHost
 });

 function syncChartsInRoot(rootNode = el?.shell) {
  if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return;
  const docObj = rootNode.ownerDocument || globalThis.document;
  for (const chip of rootNode.querySelectorAll('.c-chip-chart[data-chip-raw]')) {
   const canvas = chip.querySelector?.('[data-lp-chart-canvas]') || chip.querySelector?.('.n-lp-chart-canvas');
   if (!canvas) continue;
   const info = session.resolveToken(chip.dataset?.chipRaw || chip.getAttribute?.('data-chip-raw') || '');
   if (!info || info.kind !== 'chart') continue;
   const lbl = chip.querySelector?.('.c-chip-lbl');
   if (lbl && info.display) lbl.textContent = info.display;
   const svg = renderMiniChartSvgDom(/** @type {MiniChartDataset | null} */ (info.dataset || null), {
    type: info.chartType,
    title: info.title,
    documentObj: docObj
   });
   canvas.replaceChildren(svg);
  }
 }

 function syncSandboxBar(rootNode = el?.shell) {
  if (!rootNode) return;
  const docObj = rootNode.ownerDocument || globalThis.document;
  const snap = session.getSnapshot();
  let bar = rootNode.querySelector?.('.n-lp-sandbox-bar');
  if (!snap.active) {
   bar?.remove?.();
   return;
  }
  if (!bar) {
   bar = docObj.createElement('div');
   bar.className = 'n-lp-sandbox-bar';
   bar.setAttribute('role', 'status');
   rootNode.append(bar);
  }
  const badge = docObj.createElement('span');
  badge.className = 'n-lp-sb-badge';
  badge.textContent = `🧪 Sandlåda (${snap.count} ändring${snap.count === 1 ? '' : 'ar'})`;
  const summary = docObj.createElement('span');
  summary.className = 'n-lp-sb-summary';
  summary.textContent = snap.headline || 'Lokala antaganden aktiva (original-Ark orört)';
  const resetBtn = docObj.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'n-btn n-lp-sb-reset';
  resetBtn.dataset.lpReset = '1';
  resetBtn.textContent = 'Återställ';
  const sendBtn = docObj.createElement('button');
  sendBtn.type = 'button';
  sendBtn.className = 'n-btn primary n-lp-sb-send';
  sendBtn.dataset.lpSendProposal = '1';
  sendBtn.textContent = 'Skicka som Ark-förslag';
  bar.replaceChildren(badge, summary, resetBtn, sendBtn);
 }

 function syncLiveConsequenceDom(rootNode = el?.shell) {
  if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return;
  for (const chip of rootNode.querySelectorAll('.c-chip[data-chip-raw]')) {
   const kind = chip.dataset?.chipKind || chip.getAttribute?.('data-chip-kind');
   const raw = chip.dataset?.chipRaw || chip.getAttribute?.('data-chip-raw') || '';
   if (!raw) continue;
   if (kind === 'slider' || kind === 'data') {
    const res = session.resolveToken(raw);
    if (!res || !res.ok) continue;
    const lbl = chip.querySelector?.('.c-chip-lbl');
    if (lbl && lbl.textContent !== res.display) lbl.textContent = res.display;
    if (kind === 'slider') {
     const rangeEl = chip.querySelector?.('[data-lp-slider]');
     if (rangeEl && Number(rangeEl.value) !== res.value) rangeEl.value = String(res.value);
    }
    chip.classList?.toggle?.('is-sandbox-dirty', Boolean(res.dirty));
    if (chip.dataset) chip.dataset.chipPlain = res.display;
   }
  }
  syncChartsInRoot(rootNode);
  syncSandboxBar(rootNode);
 }

 function bindRootEvents(rootNode = el?.shell) {
  if (!rootNode || rootNode._lpBound) return;
  rootNode._lpBound = true;
  const onSliderInput = ev => {
   const target = ev.target?.closest?.('[data-lp-slider]');
   if (!target) return;
   ev.stopPropagation();
   const chip = target.closest?.('.c-chip[data-chip-raw]');
   const raw = chip?.dataset?.chipRaw || chip?.getAttribute?.('data-chip-raw') || '';
   if (!raw) return;
   if (session.setValue(raw, Number(target.value)).ok) syncLiveConsequenceDom(rootNode);
  };
  rootNode.addEventListener('input', onSliderInput, true);
  rootNode.addEventListener('change', onSliderInput, true);
  rootNode.addEventListener('click', ev => {
   if (ev.target?.closest?.('[data-lp-reset]')) {
    ev.preventDefault();
    ev.stopPropagation();
    session.reset();
    syncLiveConsequenceDom(rootNode);
    el?.showToast?.('Sandlådan återställd');
    return;
   }
   if (ev.target?.closest?.('[data-lp-send-proposal]')) {
    ev.preventDefault();
    ev.stopPropagation();
    void session
     .sendProposals({author: el?.me || null})
     .then(res => {
      syncLiveConsequenceDom(rootNode);
      if (res.ok) el?.showToast?.(`Skickade ${res.sent.length} Ark-förslag ✓`);
      else el?.showToast?.(res.error || 'Kunde inte skicka förslag');
     })
     .catch(err => el?.showToast?.(`Kunde inte skicka förslag (${err?.message || 'fel'})`));
   }
  });
  let dragState = null;
  rootNode.addEventListener('pointerdown', ev => {
   const numChip = ev.target?.closest?.('.c-chip[data-lp-ark-num="1"]');
   if (!numChip) return;
   const raw = numChip.dataset?.chipRaw || numChip.getAttribute?.('data-chip-raw') || '';
   const res = session.resolveToken(raw);
   if (!res || !res.ok || !res.isArkNumeric) return;
   const base = Number(res.value) || 0;
   const step = Math.abs(base) >= 100 ? Math.max(1, Math.round(Math.abs(base) / 50)) : 1;
   dragState = {raw, startX: ev.clientX || 0, base, step, moved: false};
  });
  rootNode.addEventListener('pointermove', ev => {
   if (!dragState) return;
   const dx = (ev.clientX || 0) - dragState.startX;
   if (!dragState.moved && Math.abs(dx) < 4) return;
   dragState.moved = true;
   const next = dragState.base + Math.round(dx / 6) * dragState.step;
   if (session.setValue(dragState.raw, next).ok) syncLiveConsequenceDom(rootNode);
  });
  rootNode.addEventListener('pointerup', () => {
   dragState = null;
  });
 }

 return {
  session,
  resolveTokenForRender: raw => session.resolveToken(raw),
  syncDom: rootNode => {
   bindRootEvents(rootNode);
   syncLiveConsequenceDom(rootNode);
  },
  syncChartsInRoot,
  syncSandboxBar,
  sendProposals: optsArg => session.sendProposals(optsArg)
 };
}
