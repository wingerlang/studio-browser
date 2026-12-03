// Floating text-selection review toolbar ("Kommentera" & "Föreslå rättning")
// Works across Shadow DOM ranges, contentEditable blocks, and <input>/<textarea> selections.

function el(tag, className, text) {
 const node = document.createElement(tag);
 if (className) node.className = className;
 if (text !== undefined && text !== null) node.textContent = String(text);
 return node;
}

function getSelectionRange(rootEl) {
 const shadowSel = typeof rootEl?.getSelection === 'function' ? rootEl.getSelection() : null;
 const docSel = typeof document?.getSelection === 'function' ? document.getSelection() : null;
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
 const rect = range.getBoundingClientRect?.();
 return {kind: 'dom', range, text, anchorEl: commonEl, rect};
}

function getInputSelection(rootEl) {
 const active = rootEl?.activeElement || document.activeElement;
 if (!active || !(active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) return null;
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

function clampPosition(left, top, width, height) {
 const vw = globalThis.innerWidth || 1200;
 const vh = globalThis.innerHeight || 800;
 return {
  left: Math.round(Math.max(10, Math.min(vw - width - 10, left))),
  top: Math.round(Math.max(10, Math.min(vh - height - 10, top)))
 };
}

/**
 * Attaches a selection-triggered review bar ("Kommentera" / "Föreslå rättning")
 * inside a tool shadow root (or DOM container).
 */
export function attachSelectionReviewToolbar(
 rootEl,
 {tool = 'notes', hostEl = null, getRoomId = () => '', getTargetForSelection = null, onSubmit = null} = {}
) {
 if (!rootEl || typeof rootEl.addEventListener !== 'function') return () => {};
 const mountTarget = rootEl.nodeType === 11 ? rootEl : rootEl;
 let bar = null;
 let pop = null;
 let currentCapture = null;
 let debounceTimer = null;

 const closePop = () => {
  pop?.remove();
  pop = null;
 };

 const closeBar = () => {
  bar?.remove();
  bar = null;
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
   const dispatcher = hostEl || rootEl.host || rootEl;
   dispatcher.dispatchEvent(new CustomEvent('concept-review-submit', {bubbles: true, composed: true, detail: payload}));
   onSubmit?.(payload);
   closeAll();
  });
  actions.append(cancelBtn, submitBtn);

  card.append(head, meta, quote, body, actions);
  const rect = sel.rect || {left: 240, bottom: 180};
  const pos = clampPosition(rect.left, (rect.bottom || rect.top || 160) + 8, 340, 290);
  card.style.left = `${pos.left}px`;
  card.style.top = `${pos.top}px`;
  card.addEventListener('pointerdown', e => e.stopPropagation());
  card.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Escape') {
    e.preventDefault();
    closeAll();
   }
   if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submitBtn.click();
  });

  mountTarget.appendChild(card);
  pop = card;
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

  const r = sel.rect || {left: 200, top: 140, width: 80};
  const pos = clampPosition(r.left, (r.top || 120) - 38, 290, 34);
  barEl.style.left = `${pos.left}px`;
  barEl.style.top = `${pos.top}px`;
  mountTarget.appendChild(barEl);
  bar = barEl;
 };

 const scheduleCheck = () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(showToolbarForSelection, 40);
 };

 const onPointerDown = e => {
  if (e.target?.closest?.('.c-rev-bar, .c-rev-pop')) return;
  closeBar();
  if (pop && !pop.contains(e.target)) closePop();
 };
 const onMouseUp = () => scheduleCheck();
 const onKeyUp = e => {
  if (e.shiftKey || e.key === 'a' || e.key === 'A') scheduleCheck();
 };

 const onKeyDown = e => {
  if (e.key === 'Escape' && (bar || pop)) {
   e.preventDefault();
   e.stopPropagation();
   closeAll();
  }
 };

 rootEl.addEventListener('pointerdown', onPointerDown);
 rootEl.addEventListener('mouseup', onMouseUp);
 rootEl.addEventListener('keyup', onKeyUp);
 rootEl.addEventListener('keydown', onKeyDown, true);
 rootEl.addEventListener('select', onMouseUp, true);

 return () => {
  clearTimeout(debounceTimer);
  closeAll();
  rootEl.removeEventListener('pointerdown', onPointerDown);
  rootEl.removeEventListener('mouseup', onMouseUp);
  rootEl.removeEventListener('keyup', onKeyUp);
  rootEl.removeEventListener('keydown', onKeyDown, true);
  rootEl.removeEventListener('select', onMouseUp, true);
 };
}
