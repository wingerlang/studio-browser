// Floating text-selection review toolbar ("Kommentera" & "Föreslå rättning")
// Works across Shadow DOM ranges, contentEditable blocks, and <input>/<textarea> selections.

import {openContextMenu} from './contextMenu.mjs';
import {syncOverlayThemeMode} from './themes.mjs';
import {
 getDeepActiveElement,
 handleTopSuiteOverlayEscape,
 hasOpenSuiteOverlay,
 isTopSuiteOverlay,
 pushSuiteOverlay,
 registerSelectionReviewMenuProvider,
 removeSuiteOverlay
} from './toolElementBase.mjs';

function el(tag, className, text) {
 const node = document.createElement(tag);
 if (className) node.className = className;
 if (text !== undefined && text !== null) node.textContent = String(text);
 return node;
}

function readValidClientRects(range) {
 const list = typeof range?.getClientRects === 'function' ? [...range.getClientRects()] : [];
 return list.filter(r => r && (r.width > 0 || r.height > 0));
}

function getSelectionRange(rootEl) {
 const shadowSel = typeof rootEl?.getSelection === 'function' ? rootEl.getSelection() : null;
 const docObj = rootEl.ownerDocument || globalThis.document;
 const docSel = typeof docObj?.getSelection === 'function' ? docObj.getSelection() : null;
 const sel = shadowSel && !shadowSel.isCollapsed ? shadowSel : docSel;
 if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
 const range = sel.getRangeAt(0);
 const common = range.commonAncestorContainer;
 const commonEl = common?.nodeType === 1 ? common : common?.parentElement;
 if (!commonEl) return null;
 if (!rootEl.contains(commonEl)) return null;
 if (commonEl.closest?.('[data-rev-skip], .c-rev-bar, .c-rev-pop')) return null;
 const text = String(sel.toString() || '').trim();
 if (text.length < 2) return null;
 const clientRects = readValidClientRects(range);
 const rawBound = range.getBoundingClientRect?.();
 const elBound = commonEl.getBoundingClientRect?.();
 const bound = rawBound && (rawBound.width > 0 || rawBound.height > 0) ? rawBound : elBound;
 const firstRect = clientRects[0] || bound;
 const lastRect = clientRects[clientRects.length - 1] || bound;
 const preferBelow = Boolean(commonEl.closest?.('.deck-free-block'));
 return {kind: 'dom', range, text, anchorEl: commonEl, rect: bound, firstRect, lastRect, preferBelow};
}

function getInputSelection(rootEl) {
 const rawActive = getDeepActiveElement(rootEl || document);
 if (!rawActive || !(rawActive.tagName === 'TEXTAREA' || rawActive.tagName === 'INPUT')) return null;
 const active = /** @type {HTMLInputElement | HTMLTextAreaElement} */ (rawActive);
 if (!rootEl.contains(active)) return null;
 if (active.closest?.('[data-rev-skip], .c-rev-bar, .c-rev-pop')) return null;
 const type = (active.type || 'text').toLowerCase();
 if (active.tagName === 'INPUT' && !['text', 'search', 'url'].includes(type)) return null;
 const start = Number(active.selectionStart ?? 0);
 const end = Number(active.selectionEnd ?? 0);
 if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
 const rawVal = String(active.value || '');
 const text = rawVal.slice(start, end).trim();
 if (text.length < 2) return null;
 const rect = active.getBoundingClientRect?.();
 return {kind: 'input', inputEl: active, start, end, text, anchorEl: active, rect};
}

export function computeWordDiff(before, after) {
 const a = String(before ?? '').match(/\S+|\s+/g) || [];
 const b = String(after ?? '').match(/\S+|\s+/g) || [];
 const n = a.length;
 const m = b.length;
 if (n * m > 40000) {
  const out = [];
  if (before) out.push({type: 'del', text: String(before)});
  if (after) out.push({type: 'add', text: String(after)});
  return out;
 }
 const dp = Array.from({length: n + 1}, () => new Int32Array(m + 1));
 for (let i = n - 1; i >= 0; i -= 1) {
  for (let j = m - 1; j >= 0; j -= 1) {
   dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
 }
 const spans = [];
 let i = 0;
 let j = 0;
 const push = (type, text) => {
  if (!text) return;
  const last = spans[spans.length - 1];
  if (last && last.type === type) last.text += text;
  else spans.push({type, text});
 };
 while (i < n && j < m) {
  if (a[i] === b[j]) {
   push('equal', a[i]);
   i += 1;
   j += 1;
  } else if (dp[i + 1][j] >= dp[i][j + 1]) {
   push('del', a[i]);
   i += 1;
  } else {
   push('add', b[j]);
   j += 1;
  }
 }
 while (i < n) {
  push('del', a[i]);
  i += 1;
 }
 while (j < m) {
  push('add', b[j]);
  j += 1;
 }
 return spans;
}

function renderDiffPreviewInto(container, before, after) {
 if (!container) return;
 container.textContent = '';
 const spans = computeWordDiff(before, after);
 const doc = container.ownerDocument || globalThis.document;
 if (!doc) return;
 for (const part of spans) {
  const tag = part.type === 'del' ? 'del' : part.type === 'add' ? 'ins' : 'span';
  const node = doc.createElement(tag);
  node.className = part.type === 'del' ? 'c-diff-del' : part.type === 'add' ? 'c-diff-ins' : 'c-diff-eq';
  node.textContent = part.text;
  container.appendChild(node);
 }
}

function clampPosition(left, top, width, height, viewportWidth = globalThis.innerWidth || 1200, viewportHeight = globalThis.innerHeight || 800) {
 return {
  left: Math.round(Math.max(10, Math.min(viewportWidth - width - 10, left))),
  top: Math.round(Math.max(10, Math.min(viewportHeight - height - 10, top)))
 };
}

/**
 * Beräknar säker placering för textmarkeringsmenyn ovanför eller nedanför markeringen utan att täcka ordet.
 * @param {{
 *   firstRect?: { left?: number, top?: number, bottom?: number, width?: number, height?: number } | null,
 *   lastRect?: { left?: number, top?: number, bottom?: number, width?: number, height?: number } | null,
 *   barWidth?: number,
 *   barHeight?: number,
 *   viewportWidth?: number,
 *   viewportHeight?: number,
 *   preferBelow?: boolean,
 *   gap?: number
 * }} [options]
 */
export function computeReviewBarPosition({
 firstRect,
 lastRect = firstRect,
 barWidth = 280,
 barHeight = 36,
 viewportWidth = 1200,
 viewportHeight = 800,
 preferBelow = false,
 gap = 14
} = {}) {
 const f = firstRect || {left: 200, top: 140, bottom: 164, width: 80, height: 24};
 const l = lastRect || f;
 const fTop = Number.isFinite(Number(f.top)) ? Number(f.top) : 140;
 const fBottom = Number.isFinite(Number(f.bottom)) ? Number(f.bottom) : fTop + (Number(f.height) || 24);
 const lBottom = Number.isFinite(Number(l.bottom)) ? Number(l.bottom) : fBottom;
 const anchorCenterX = (Number(f.left) || 0) + (Number(f.width) || 0) / 2;
 const preferredLeft = anchorCenterX > 0 ? anchorCenterX - barWidth / 2 : Number(f.left) || 200;

 const aboveTop = fTop - barHeight - gap;
 const belowTop = lBottom + gap;
 const fitsAbove = aboveTop >= 12;
 const fitsBelow = belowTop + barHeight <= viewportHeight - 10;

 let chosenTop;
 if (preferBelow) {
  chosenTop = fitsBelow ? belowTop : fitsAbove ? aboveTop : belowTop;
 } else if (fitsAbove) {
  chosenTop = aboveTop;
 } else if (fitsBelow) {
  chosenTop = belowTop;
 } else {
  const spaceAbove = fTop;
  const spaceBelow = viewportHeight - lBottom;
  chosenTop = spaceBelow >= spaceAbove ? belowTop : aboveTop;
 }

 return clampPosition(preferredLeft, chosenTop, barWidth, barHeight, viewportWidth, viewportHeight);
}

/**
 * Attaches a selection-triggered review bar ("Kommentera" / "Föreslå rättning")
 * inside a tool shadow root (or DOM container).
 * @param {HTMLElement | ShadowRoot | null} rootEl
 * @param {{
 *  tool?: string,
 *  hostEl?: HTMLElement | null,
 *  getRoomId?: () => string,
 *  trigger?: 'contextmenu' | 'selection',
 *  getTargetForSelection?: ((sel: { kind: string, text: string, anchorEl: HTMLElement, rect?: DOMRect, range?: Range, inputEl?: HTMLInputElement | HTMLTextAreaElement, start?: number, end?: number }) => Record<string, unknown> | null) | null,
 *  onSubmit?: ((payload: Record<string, unknown>) => unknown) | null
 * }} [opts]
 */
export function attachSelectionReviewToolbar(
 rootEl,
 {tool = 'notes', hostEl = null, getRoomId = () => '', trigger = 'contextmenu', getTargetForSelection = null, onSubmit = null} = {}
) {
 if (!rootEl || typeof rootEl.addEventListener !== 'function') return () => {};
 const mountTarget = rootEl.nodeType === 11 ? rootEl : rootEl;
 let bar = null;
 let pop = null;
 let activeSubmit = null;
 let currentCapture = null;
 let debounceTimer = null;
 let globalListenersAttached = false;
 const doc = rootEl.ownerDocument || globalThis.document;

 const isOverlayPath = e => {
  const path = typeof e?.composedPath === 'function' ? e.composedPath() : [e?.target];
  return path.some(
   node =>
    node === bar ||
    node === pop ||
    node?.classList?.contains?.('c-rev-bar') ||
    node?.classList?.contains?.('c-rev-pop') ||
    Boolean(node?.closest?.('.c-rev-bar, .c-rev-pop'))
  );
 };

 const syncGlobalListeners = () => {
  const need = Boolean(bar || pop);
  if (need && !globalListenersAttached) {
   globalThis.addEventListener?.('pointerdown', onGlobalPointerDown, true);
   globalThis.addEventListener?.('keydown', onGlobalKeyDown, true);
   doc?.addEventListener?.('selectionchange', onSelectionChange);
   globalListenersAttached = true;
  } else if (!need && globalListenersAttached) {
   globalThis.removeEventListener?.('pointerdown', onGlobalPointerDown, true);
   globalThis.removeEventListener?.('keydown', onGlobalKeyDown, true);
   doc?.removeEventListener?.('selectionchange', onSelectionChange);
   globalListenersAttached = false;
  }
 };

 const closePop = () => {
  if (pop) removeSuiteOverlay(pop);
  pop?.remove();
  pop = null;
  activeSubmit = null;
  syncGlobalListeners();
 };

 const closeBar = () => {
  if (bar) removeSuiteOverlay(bar);
  bar?.remove();
  bar = null;
  syncGlobalListeners();
 };

 const closeAll = () => {
  closePop();
  closeBar();
  currentCapture = null;
 };

 const openReviewModal = mode => {
  if (!currentCapture) return;
  const {sel, target} = currentCapture;
  closeBar();
  closePop();

  const card = el('div', 'c-rev-pop');
  card.setAttribute('role', 'dialog');
  card.dataset.revSkip = '1';

  const head = el('div', 'c-rev-pop-head');
  const title = el('span', 'c-rev-pop-title', mode === 'suggestion' ? 'Föreslå rättning' : 'Lägg till kommentar');
  const closeBtn = el('button', 'c-rev-x', '×');
  closeBtn.type = 'button';
  closeBtn.title = 'Stäng';
  closeBtn.addEventListener('click', () => closeAll());
  head.append(title, closeBtn);

  const metaParts = [target.anchorLabel || tool.toUpperCase()];
  if (target.authorName) metaParts.push(`Skrivet av ${target.authorName}`);
  const meta = el('div', 'c-rev-meta', metaParts.join(' · '));

  const quote = el('blockquote', 'c-rev-quote', sel.text);

  let suggestInput = null;
  let commentInput = null;
  let notifyChk = null;

  const body = el('div', 'c-rev-pop-body');
  if (mode === 'suggestion') {
   const sLbl = el('label', 'c-rev-lbl', 'Föreslagen ersättning');
   suggestInput = el('textarea', 'c-rev-input');
   suggestInput.rows = 2;
   suggestInput.value = sel.text;
   sLbl.append(suggestInput);
   body.append(sLbl);

   const diffLbl = el('div', 'c-rev-lbl', 'Förhandsgranskning av ändring');
   const diffPreview = el('div', 'c-rev-diff-preview');
   renderDiffPreviewInto(diffPreview, sel.text, suggestInput.value);
   suggestInput.addEventListener('input', () => {
    renderDiffPreviewInto(diffPreview, sel.text, suggestInput.value);
   });
   diffLbl.append(diffPreview);
   body.append(diffLbl);
  }

  const cLbl = el('label', 'c-rev-lbl', mode === 'suggestion' ? 'Motivering (valfritt)' : 'Kommentar');
  commentInput = el('textarea', 'c-rev-input');
  commentInput.rows = mode === 'suggestion' ? 2 : 3;
  commentInput.placeholder = mode === 'suggestion' ? 'T.ex. "Uppdaterad siffra från Q4-rapporten"' : 'Skriv din kommentar eller fråga…';
  cLbl.append(commentInput);
  body.append(cLbl);

  const isOtherAuthor = Boolean(target.authorName && (!target.currentUserName || target.authorName !== target.currentUserName));
  if (target.authorName) {
   const chkRow = el('label', 'c-rev-chk');
   notifyChk = el('input');
   notifyChk.type = 'checkbox';
   notifyChk.checked = isOtherAuthor;
   chkRow.append(notifyChk, el('span', '', `Skicka notis i chatten till ${target.authorName}`));
   body.append(chkRow);
  }

  const errEl = el('div', 'c-rev-err');
  body.append(errEl);

  const actions = el('div', 'c-rev-actions');
  const cancelBtn = el('button', 'c-rev-btn', 'Avbryt');
  cancelBtn.type = 'button';
  cancelBtn.addEventListener('click', () => closeAll());

  const submitBtn = el('button', 'c-rev-btn primary', mode === 'suggestion' ? 'Skicka förslag' : 'Spara kommentar');
  submitBtn.type = 'button';
  submitBtn.addEventListener('click', () => {
   const suggestedText = suggestInput ? suggestInput.value : null;
   const commentText = commentInput.value.trim();
   if (mode === 'comment' && !commentText) {
    errEl.textContent = 'Skriv en kommentar innan du sparar.';
    commentInput.focus();
    return;
   }
   if (mode === 'suggestion' && String(suggestedText ?? '').trim() === sel.text.trim() && !commentText) {
    errEl.textContent = 'Ändra texten eller skriv en motivering.';
    suggestInput?.focus();
    return;
   }
   const payload = {
    roomId: typeof getRoomId === 'function' ? getRoomId() : '',
    tool,
    kind: mode,
    targetType: target.targetType || tool,
    targetId: String(target.targetId || ''),
    anchorLabel: target.anchorLabel || '',
    selectedText: sel.text,
    suggestedText: mode === 'suggestion' ? String(suggestedText ?? '') : null,
    commentText: commentText || null,
    authorName: target.authorName || null,
    authorId: target.authorId || null,
    notifyAuthor: Boolean(notifyChk?.checked)
   };
   const dispatcher = hostEl || ('host' in rootEl ? rootEl.host : null) || rootEl;
   dispatcher.dispatchEvent(new CustomEvent('concept-review-submit', {bubbles: true, composed: true, detail: payload}));
   onSubmit?.(payload);
   closeAll();
  });
  actions.append(cancelBtn, submitBtn);

  card.append(head, meta, quote, body, actions);
  syncOverlayThemeMode(card, hostEl || rootEl);
  const firstRect = sel.firstRect || sel.rect || {left: 240, top: 140, bottom: 180, width: 80};
  const lastRect = sel.lastRect || sel.rect || firstRect;
  const vw = globalThis.innerWidth || 1200;
  const vh = globalThis.innerHeight || 800;
  const popW = 340;
  const popH = 310;
  const belowTop = (lastRect.bottom || lastRect.top || 160) + 14;
  const aboveTop = (firstRect.top || 160) - popH - 14;
  const chosenTop = belowTop + popH <= vh - 10 || aboveTop < 12 ? belowTop : aboveTop;
  const pos = clampPosition(firstRect.left || 240, chosenTop, popW, popH, vw, vh);
  card.style.left = `${pos.left}px`;
  card.style.top = `${pos.top}px`;
  const triggerSubmit = () => submitBtn.click();
  activeSubmit = triggerSubmit;
  card.addEventListener('pointerdown', e => e.stopPropagation());
  card.addEventListener('keydown', e => {
   if (e.key === 'Escape') {
    if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(card)) return;
    handleTopSuiteOverlayEscape(e, card, closeAll);
    return;
   }
   if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(card)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation?.();
    triggerSubmit();
    return;
   }
   e.stopPropagation();
  });

  mountTarget.appendChild(card);
  pop = card;
  pushSuiteOverlay({el: card, kind: 'review-pop', close: closeAll, onCtrlEnter: triggerSubmit});
  syncGlobalListeners();
  setTimeout(() => (mode === 'suggestion' ? suggestInput : commentInput)?.focus(), 10);
 };

 const showToolbarForSelection = () => {
  if (pop) return;
  const sel = getInputSelection(rootEl) || getSelectionRange(rootEl);
  if (!sel) {
   closeBar();
   currentCapture = null;
   return;
  }
  const target = typeof getTargetForSelection === 'function' ? getTargetForSelection(sel) : null;
  if (!target) {
   closeBar();
   currentCapture = null;
   return;
  }
  currentCapture = {sel, target};
  closeBar();

  const barEl = el('div', 'c-rev-bar');
  barEl.dataset.revSkip = '1';
  const isOtherAuthor = Boolean(target.authorName && (!target.currentUserName || target.authorName !== target.currentUserName));

  const commentBtn = el('button', `c-rev-btn${isOtherAuthor ? '' : ' primary'}`, '💬 Kommentera');
  commentBtn.type = 'button';
  commentBtn.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
  });
  commentBtn.addEventListener('click', e => {
   e.stopPropagation();
   openReviewModal('comment');
  });

  const suggestBtn = el('button', `c-rev-btn${isOtherAuthor ? ' primary' : ''}`, '✎ Föreslå rättning');
  suggestBtn.type = 'button';
  suggestBtn.title = isOtherAuthor ? `Föreslå rättning till ${target.authorName}` : 'Föreslå en textändring';
  suggestBtn.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
  });
  suggestBtn.addEventListener('click', e => {
   e.stopPropagation();
   openReviewModal('suggestion');
  });

  barEl.append(commentBtn, suggestBtn);
  if (isOtherAuthor && target.authorName) {
   barEl.append(el('span', 'c-rev-author', target.authorName));
  }

  syncOverlayThemeMode(barEl, hostEl || rootEl);
  barEl.style.visibility = 'hidden';
  mountTarget.appendChild(barEl);
  const measured = barEl.getBoundingClientRect?.();
  const barW = measured?.width > 20 ? measured.width : 280;
  const barH = measured?.height > 12 ? measured.height : 36;
  const pos = computeReviewBarPosition({
   firstRect: sel.firstRect || sel.rect || {left: 200, top: 140, bottom: 164, width: 80},
   lastRect: sel.lastRect || sel.rect || {left: 200, top: 140, bottom: 164, width: 80},
   barWidth: barW,
   barHeight: barH,
   viewportWidth: globalThis.innerWidth || 1200,
   viewportHeight: globalThis.innerHeight || 800,
   preferBelow: Boolean(sel.preferBelow),
   gap: 14
  });
  barEl.style.left = `${pos.left}px`;
  barEl.style.top = `${pos.top}px`;
  barEl.style.visibility = '';
  bar = barEl;
  pushSuiteOverlay({el: barEl, kind: 'review-bar', close: closeBar});
  syncGlobalListeners();
 };

 const syncBarSelection = () => {
  if (!bar || pop) return;
  if (bar.isConnected === false) {
   closeBar();
   return;
  }
  const sel = getInputSelection(rootEl) || getSelectionRange(rootEl);
  if (!sel) closeBar();
 };

 const scheduleCheck = () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(showToolbarForSelection, 40);
 };

 const onSelectionChange = () => syncBarSelection();

 const onGlobalPointerDown = e => {
  if (!bar && !pop) return;
  if ((pop && pop.isConnected === false) || (bar && bar.isConnected === false && !pop)) {
   closeAll();
   return;
  }
  if (isOverlayPath(e)) return;
  if (pop) closeAll();
  else closeBar();
 };

 const onGlobalKeyDown = e => {
  if (!bar && !pop) return;
  const activeOverlay = pop || bar;
  if (activeOverlay?.isConnected === false) {
   closeAll();
   return;
  }
  if (e.key === 'Escape') {
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(activeOverlay)) return;
   handleTopSuiteOverlayEscape(e, activeOverlay, closeAll);
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && pop && activeSubmit) {
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(pop)) return;
   e.preventDefault();
   e.stopPropagation();
   e.stopImmediatePropagation?.();
   activeSubmit();
  }
 };

 const onPointerDown = e => {
  if (isOverlayPath(e)) return;
  closeBar();
  if (pop && !pop.contains(e.target)) closeAll();
 };
 const onMouseUp = () => scheduleCheck();
 const onInput = () => syncBarSelection();
 const onKeyUp = e => {
  if (e.shiftKey || e.key === 'a' || e.key === 'A') scheduleCheck();
  else syncBarSelection();
 };

 const onKeyDown = e => {
  if (e.key === 'Escape' && (bar || pop)) {
   const activeOverlay = pop || bar;
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(activeOverlay)) return;
   handleTopSuiteOverlayEscape(e, activeOverlay, closeAll);
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && pop && activeSubmit) {
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(pop)) return;
   e.preventDefault();
   e.stopPropagation();
   e.stopImmediatePropagation?.();
   activeSubmit();
  }
 };

 const captureCurrentReviewTarget = () => {
  const sel = getInputSelection(rootEl) || getSelectionRange(rootEl);
  if (!sel) return null;
  const target = typeof getTargetForSelection === 'function' ? getTargetForSelection(sel) : null;
  if (!target) return null;
  return {sel, target};
 };

 const buildMenuItemsForSelection = () => {
  const cap = captureCurrentReviewTarget();
  if (!cap) return [];
  const suffix = cap.target?.authorName ? ` (${cap.target.authorName})` : '';
  return [
   {
    id: 'review-comment',
    label: '💬 Kommentera markerad text',
    onSelect: () => {
     currentCapture = cap;
     openReviewModal('comment');
    }
   },
   {
    id: 'review-suggest',
    label: `✎ Föreslå rättning${suffix}`,
    onSelect: () => {
     currentCapture = cap;
     openReviewModal('suggestion');
    }
   }
  ];
 };

 const onContextMenu = e => {
  if (e?.defaultPrevented || pop) return;
  const menuItems = buildMenuItemsForSelection();
  if (!menuItems.length) return;
  e.preventDefault();
  e.stopPropagation();
  openContextMenu(rootEl, {
   x: e.clientX,
   y: e.clientY,
   title: 'Markerad text',
   items: menuItems
  });
 };

 registerSelectionReviewMenuProvider(rootEl, buildMenuItemsForSelection);

 rootEl.addEventListener('pointerdown', onPointerDown);
 rootEl.addEventListener('contextmenu', onContextMenu);
 rootEl.addEventListener('keydown', onKeyDown, true);
 if (trigger === 'selection') {
  rootEl.addEventListener('mouseup', onMouseUp);
  rootEl.addEventListener('input', onInput);
  rootEl.addEventListener('keyup', onKeyUp);
  rootEl.addEventListener('select', onMouseUp, true);
 }

 return () => {
  clearTimeout(debounceTimer);
  closeAll();
  syncGlobalListeners();
  registerSelectionReviewMenuProvider(rootEl, null);
  rootEl.removeEventListener('pointerdown', onPointerDown);
  rootEl.removeEventListener('contextmenu', onContextMenu);
  rootEl.removeEventListener('keydown', onKeyDown, true);
  if (trigger === 'selection') {
   rootEl.removeEventListener('mouseup', onMouseUp);
   rootEl.removeEventListener('input', onInput);
   rootEl.removeEventListener('keyup', onKeyUp);
   rootEl.removeEventListener('select', onMouseUp, true);
  }
 };
}
