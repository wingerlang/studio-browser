// Apple-stilrent globalt Ctrl+J AI Prompt-fönster ovanpå ToolManifest & Concept Graph.
// Progressive Disclosure: osynligt i viloläge, 2-stegs Dry-Run-förhandsgranskning och 1-klicks Ångra.

import {escHtml} from '../core/sanitize.mjs';
import {isToolElementActiveForClipboard} from './clipboardHistory.mjs';
import {syncOverlayThemeMode} from './themes.mjs';
import {handleTopSuiteOverlayEscape, hasOpenSuiteOverlay, isTopSuiteOverlay, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

/**
 * Skapar kontroller för den globala AI-kommandopaletten (`Ctrl+J` / `Cmd+J`).
 * @param {{
 *  getServer?: () => string,
 *  getRoomId?: () => string,
 *  getHeaders?: () => Record<string, string>,
 *  getHostEl?: () => HTMLElement | null,
 *  hostEl?: HTMLElement | null,
 *  canUse?: () => boolean,
 *  onApplied?: ((data: Record<string, unknown>) => void) | null,
 *  onToast?: ((msg: string, opts?: Record<string, unknown>) => void) | null
 * }} [opts]
 */
export function createAiCommandBarController({
 getServer = () => '',
 getRoomId = () => '',
 getHeaders = () => ({}),
 getHostEl = () => globalThis.document?.body,
 hostEl = null,
 canUse = () => true,
 onApplied = null,
 onToast = null
} = {}) {
 let overlayEl = null;
 let isOpen = false;
 let promptText = '';
 let busy = false;
 let errorMsg = '';
 let plan = null;

 const base = () => String(getServer?.() || globalThis.location?.origin || '').replace(/\/+$/, '');
 const reqHeaders = () => ({
  'content-type': 'application/json',
  ...(getHeaders?.() || {})
 });

 function close() {
  if (!isOpen) return;
  isOpen = false;
  plan = null;
  errorMsg = '';
  busy = false;
  if (overlayEl) removeSuiteOverlay(overlayEl);
  overlayEl?.remove();
  overlayEl = null;
 }

 function open() {
  if (!canUse?.()) return;
  isOpen = true;
  errorMsg = '';
  render();
  if (overlayEl) pushSuiteOverlay({el: overlayEl, kind: 'ai-command-bar', close});
  setTimeout(() => overlayEl?.querySelector('[data-ai-input]')?.focus?.(), 20);
 }

 function toggle() {
  if (isOpen) close();
  else open();
 }

 async function runDryPlan() {
  const docId = getRoomId?.();
  if (!docId || !promptText.trim() || busy) return;
  busy = true;
  errorMsg = '';
  plan = null;
  render();
  try {
   const res = await fetch(`${base()}/api/ai/plan`, {
    method: 'POST',
    headers: reqHeaders(),
    body: JSON.stringify({docId, prompt: promptText.trim()})
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok || !data.ok) throw new Error(data.error || 'Kunde inte planera åtgärden.');
   plan = data;
  } catch (err) {
   errorMsg = err?.message || 'Kunde inte planera åtgärden.';
  } finally {
   busy = false;
   render();
  }
 }

 async function executePlan() {
  const docId = getRoomId?.();
  if (!docId || !plan?.ops?.length || busy) return;
  busy = true;
  errorMsg = '';
  render();
  try {
   const res = await fetch(`${base()}/api/ai/execute`, {
    method: 'POST',
    headers: reqHeaders(),
    body: JSON.stringify({
     docId,
     summary: plan.summary,
     ops: plan.ops,
     confirmed: true
    })
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok || !data.ok) throw new Error(data.error || 'Kunde inte köra planen.');
   const batchId = data.batchId;
   const appliedSummary = plan.summary;
   close();
   onApplied?.(data);
   onToast?.(`✓ ${appliedSummary} (Ctrl+Z ångrar)`, {
    actionLabel: 'Ångra',
    onAction: async () => {
     await fetch(`${base()}/api/docs/${encodeURIComponent(docId)}/undo`, {
      method: 'POST',
      headers: reqHeaders(),
      body: JSON.stringify(batchId ? {batchId} : {})
     });
    }
   });
  } catch (err) {
   errorMsg = err?.message || 'Körning misslyckades.';
   busy = false;
   render();
  }
 }

 function ensureEl() {
  if (overlayEl?.isConnected) return overlayEl;
  const host = getHostEl?.() || globalThis.document?.body;
  if (!host) return null;
  overlayEl = globalThis.document.createElement('div');
  overlayEl.className = 'suite-ai-backdrop';
  syncOverlayThemeMode(overlayEl, host);
  overlayEl.addEventListener('pointerdown', e => {
   if (e.target === overlayEl) close();
  });
  host.appendChild(overlayEl);
  return overlayEl;
 }

 function render() {
  if (!isOpen) return;
  const el = ensureEl();
  if (!el) return;

  el.innerHTML = `
   <div class="suite-ai-dialog" role="dialog" aria-label="Concept AI (Ctrl+J)">
    <div class="suite-ai-input-row">
     <span class="suite-ai-spark">✦</span>
     <input type="text" class="suite-ai-input" data-ai-input value="${escHtml(promptText)}" placeholder="Beskriv vad du vill bygga eller ändra (t.ex. Bygg slide med @offices.Malmö och todo på @Roger)…" ${busy ? 'disabled' : ''}>
     <button type="button" class="suite-pop-primary" data-ai-submit ${busy || !promptText.trim() ? 'disabled' : ''}>${plan ? (busy ? 'Kör…' : 'Kör ✓') : busy ? 'Planerar…' : 'Förhandsgranska'}</button>
    </div>
    <div class="suite-ai-meta">ToolManifest · Concept Graph · 1-klicks Ctrl+Z Ångra · Tryck Esc för att stänga</div>
    ${errorMsg ? `<div class="suite-ai-err">${escHtml(errorMsg)}</div>` : ''}
    ${
     plan
      ? `<div class="suite-ai-preview">
       <div class="suite-ai-prev-head">
        <strong>Dry-run: ${escHtml(plan.summary)}</strong>
        <span class="suite-ai-badge">${plan.ops.length} op</span>
       </div>
       ${plan.requiresConfirmation ? `<div class="suite-ai-warn">⚠ Bekräftelse krävs: ${(plan.risk?.warnings || []).map(escHtml).join(' · ')}</div>` : ''}
       <ul class="suite-ai-ops">
        ${plan.ops.map(op => `<li><code>${escHtml(op.type)}</code>${op.title ? ` · ${escHtml(op.title)}` : ''}${op.key ? ` · ${escHtml(op.key)}` : ''}</li>`).join('')}
       </ul>
       <div class="suite-ai-prev-acts">
        <button type="button" class="suite-doc-btn" data-ai-reset>Ändra prompt</button>
        <button type="button" class="suite-pop-primary" data-ai-confirm>${plan.requiresConfirmation ? 'Bekräfta & Kör' : 'Applicera i dokumentet ✓'}</button>
       </div>
      </div>`
      : ''
    }
   </div>
  `;

  const inp = el.querySelector('[data-ai-input]');
  inp?.addEventListener('input', () => {
   promptText = inp.value;
   plan = null;
   errorMsg = '';
   const btn = el.querySelector('[data-ai-submit]');
   if (btn) btn.disabled = busy || !promptText.trim();
  });
  inp?.addEventListener('keydown', e => {
   if (e.key === 'Escape') {
    if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(overlayEl)) return;
    handleTopSuiteOverlayEscape(e, overlayEl, close);
    return;
   }
   e.stopPropagation();
   if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (plan) void executePlan();
    else void runDryPlan();
   }
  });
  el.querySelector('[data-ai-submit]')?.addEventListener('click', () => {
   if (plan) void executePlan();
   else void runDryPlan();
  });
  el.querySelector('[data-ai-confirm]')?.addEventListener('click', () => void executePlan());
  el.querySelector('[data-ai-reset]')?.addEventListener('click', () => {
   plan = null;
   render();
   el.querySelector('[data-ai-input]')?.focus?.();
  });
 }

 const resolveOwnerEl = () => {
  if (hostEl) return hostEl;
  const target = getHostEl?.();
  const root = /** @type {{ host?: Element } | null} */ (target?.getRootNode?.());
  return root?.host || target || null;
 };

 const onGlobalKeyDown = e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'j') {
   if (!canUse?.()) return;
   const ownerEl = resolveOwnerEl();
   if (ownerEl && /^EMERGENS-/i.test(ownerEl.tagName || '') && !isToolElementActiveForClipboard(ownerEl, e, {allowEditable: true})) {
    return;
   }
   e.preventDefault();
   e.stopPropagation();
   toggle();
  } else if (e.key === 'Escape' && isOpen) {
   if (overlayEl?.isConnected === false) {
    close();
    return;
   }
   handleTopSuiteOverlayEscape(e, overlayEl, close);
  }
 };
 globalThis.addEventListener?.('keydown', onGlobalKeyDown, true);

 function destroy() {
  close();
  globalThis.removeEventListener?.('keydown', onGlobalKeyDown, true);
 }

 return {open, close, toggle, destroy, isOpen: () => isOpen};
}
