// DOM-rendering för formel-autocomplete, slash-kommandon och smart '='-popup i Concept | Ark.

import {buildQuickCalcFormula, parseCellKey, previewFormulaResult} from '../formula.mjs';

function makeAcSpan(className, text) {
 const el = document.createElement('span');
 el.className = className;
 el.textContent = text;
 return el;
}

export function renderSmartEqPopup(host, anchorInput) {
 const acHost = host.shell?.querySelector('[data-ac-host]');
 const sheet = host.activeSheet();
 const st = host.smartEqState;
 if (!acHost || !anchorInput || !st || !sheet) return;
 const fn = st.fns[st.fnIndex] || 'SUMMA';
 const formula = buildQuickCalcFormula(fn, st.rangeRef);
 const res = previewFormulaResult(host.workingDoc(), sheet.id, st.key, formula, {now: new Date(), roomContext: host.getRoomContextValue()});
 const valText = res?.error ? res.error : res?.display || String(res?.value ?? '');
 const rect = anchorInput.getBoundingClientRect();
 const left = Math.max(8, Math.min((globalThis.innerWidth || 1000) - 420, rect.left));
 const top = Math.min((globalThis.innerHeight || 700) - 90, rect.bottom + 4);

 const pop = document.createElement('div');
 pop.className = 'a-smart-eq-pop';
 pop.style.left = `${Math.round(left)}px`;
 pop.style.top = `${Math.round(top)}px`;

 const commitBtn = document.createElement('button');
 commitBtn.type = 'button';
 commitBtn.className = 'a-smart-eq-commit';
 commitBtn.textContent = valText ? `${formula} → ${valText}` : formula;
 commitBtn.addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  commitSmartEqSuggestion(host);
 });
 pop.append(commitBtn);

 const fnWrap = document.createElement('div');
 fnWrap.className = 'a-smart-eq-fns';
 st.fns.forEach((f, idx) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `a-smart-eq-fn${idx === st.fnIndex ? ' on' : ''}`;
  b.textContent = f;
  b.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
   st.fnIndex = idx;
   renderSmartEqPopup(host, anchorInput);
  });
  fnWrap.append(b);
 });
 pop.append(fnWrap);
 pop.append(makeAcSpan('a-smart-eq-hint', 'Tab byt · Enter infoga · Pilar välj celler'));
 acHost.replaceChildren(pop);
}

export function cycleSmartEqFn(host, step = 1) {
 if (!host.smartEqState) return;
 const len = host.smartEqState.fns.length;
 host.smartEqState.fnIndex = (host.smartEqState.fnIndex + step + len) % len;
 renderSmartEqPopup(host, host.smartEqState.inputEl);
}

export function commitSmartEqSuggestion(host) {
 const st = host.smartEqState;
 const sheet = host.activeSheet();
 if (!st || !sheet) return false;
 const fn = st.fns[st.fnIndex] || 'SUMMA';
 const formula = buildQuickCalcFormula(fn, st.rangeRef);
 host.smartEqState = null;
 host.acState = null;
 renderAutocompletePopup(host, null);
 host.editingKey = null;
 host.editingDraft = '';
 host.sendOp({
  type: 'cell:set',
  sheetId: sheet.id,
  key: st.key,
  raw: formula,
  ...(fn === 'SUMMA' || fn === 'MEDEL' ? {bold: true} : {})
 });
 const kp = parseCellKey(st.key);
 if (kp) host.setSelection(kp.col, kp.row + 1, false);
 host.shell?.focus({preventScroll: true});
 return true;
}

/** Renderar autocomplete-/slash-popup med rena DOM-noder. */
export function renderAutocompletePopup(host, anchorInput) {
 const acHost = host.shell?.querySelector('[data-ac-host]');
 if (!acHost) return;
 if (!anchorInput || !host.acState?.items?.length) {
  acHost.replaceChildren();
  return;
 }
 const rect = anchorInput.getBoundingClientRect();
 const maxPopW = Math.min(460, (globalThis.innerWidth || 1000) - 24);
 const left = Math.max(8, Math.min((globalThis.innerWidth || 1000) - maxPopW - 8, rect.left));
 const top = Math.min((globalThis.innerHeight || 700) - 310, rect.bottom + 4);
 const mode = host.acState.mode;
 const isSlash = mode === 'slash';
 const isSlashArg = mode === 'slash-arg';
 const isProb = mode === 'prob';
 const ariaLbl = isSlashArg ? 'Argumentförslag' : isSlash ? 'Snabbkommandon' : 'Formelförslag';

 const pop = document.createElement('div');
 pop.className = 'a-ac-pop';
 pop.setAttribute('role', 'listbox');
 pop.setAttribute('aria-label', ariaLbl);
 pop.style.left = `${Math.round(left)}px`;
 pop.style.top = `${Math.round(top)}px`;

 const addHeader = (titleTxt, hintTxt) => {
  const head = document.createElement('div');
  head.className = 'a-ac-slash-head';
  const s1 = document.createElement('span');
  s1.textContent = titleTxt;
  const s2 = document.createElement('span');
  s2.className = 'a-ac-slash-hint';
  s2.textContent = hintTxt;
  head.append(s1, s2);
  pop.append(head);
 };

 let items = host.acState.items;
 if (isProb) {
  addHeader('Osäkerhet & Simulering (? / =)', '↑↓ + Tab/↵ infoga');
 } else if (isSlashArg) {
  const headTitle = host.acState.previewSummary ? `${host.acState.header} · Redo: ${host.acState.previewSummary}` : host.acState.header || 'Förslag';
  addHeader(headTitle, host.acState.canExecute ? 'Tab infoga · ↵ kör' : '↑↓ + Tab/↵ infoga');
  items = items.slice(0, 30);
 } else if (isSlash) {
  addHeader('Snabbkommandon', '↑↓ + Tab/↵');
  items = items.slice(0, 14);
 }

 items.forEach((it, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `a-ac-item${isSlash ? ' is-slash' : ''}${idx === host.acState.index ? ' on' : ''}`;
  btn.dataset.acIdx = String(idx);
  if (isSlash) {
   btn.append(
    makeAcSpan('a-ac-slash-ico', it.icon || '/'),
    makeAcSpan('a-ac-name', it.trigger || ''),
    makeAcSpan('a-ac-syntax', it.syntax || ''),
    makeAcSpan('a-ac-kind', it.category || ''),
    makeAcSpan('a-ac-desc', it.desc || '')
   );
  } else {
   const nameTxt = isSlashArg ? it.name || it.insertText || '' : it.name || '';
   const synTxt = isSlashArg ? it.example || it.syntax || '' : it.syntax || '';
   const kindTxt = isProb ? 'Osäkerhet' : isSlashArg ? it.category || 'Data' : it.kind === 'range' ? 'Område' : 'Formel';
   btn.append(makeAcSpan('a-ac-name', nameTxt), makeAcSpan('a-ac-syntax', synTxt), makeAcSpan('a-ac-kind', kindTxt), makeAcSpan('a-ac-desc', it.desc || ''));
  }
  btn.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
   host.acceptAutocompleteItem(host.acState?.inputEl, idx, {key: 'Tab'});
  });
  pop.append(btn);
 });

 acHost.replaceChildren(pop);
 acHost.querySelector('.a-ac-item.on')?.scrollIntoView?.({block: 'nearest'});
}
