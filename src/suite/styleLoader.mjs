// Delad stil-laddare för Shadow DOM-komponenter som eliminerar FOUC (flash of unstyled content)
// genom att dölja visuella barn tills samtliga stilmallar laddats eller timeout nåtts.

const loadedHrefs = new Set();

/**
 * Infogar kritisk host-CSS, en tillfällig opacity-spärr samt <link rel="stylesheet">-element
 * i en ShadowRoot, och tar bort spärren först när alla nya stilmallar laddat.
 * @param {ShadowRoot} root
 * @param {{hrefs?: string[], hostCss?: string, revealEl?: Element | null, timeoutMs?: number}} [options]
 */
export function attachToolStyles(root, {hrefs = [], hostCss = '', revealEl = null, timeoutMs = 1500} = {}) {
 const existingCritical = root.querySelector('style[data-suite-critical]');
 const existingGate = root.querySelector('style[data-suite-css-gate]');
 existingCritical?.remove();
 existingGate?.remove();

 const critical = document.createElement('style');
 critical.dataset.suiteCritical = '';
 critical.textContent = `:host{display:flex;flex-direction:column;width:100%;height:100%;background:var(--c-bg,var(--bg,transparent));color:var(--c-ink,var(--ink,inherit))}${hostCss}`;

 const gate = document.createElement('style');
 gate.dataset.suiteCssGate = '';
 gate.textContent = ':host > :not(style):not(link){opacity:0 !important;pointer-events:none !important}';

 const links = hrefs.filter(Boolean).map(href => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  return link;
 });

 root.prepend(critical, gate, ...links);

 const pending = links.filter(link => !loadedHrefs.has(link.href) && !link.sheet);

 let settled = false;
 const reveal = () => {
  if (settled) return;
  settled = true;
  gate.remove();
  if (revealEl) {
   revealEl.classList?.remove?.('is-loading');
   revealEl.classList?.add?.('ready');
  }
 };

 if (pending.length === 0) {
  for (const link of links) loadedHrefs.add(link.href);
  reveal();
  return {links, ready: Promise.resolve()};
 }

 /** @type {Promise<void>} */
 const ready = new Promise(
  /** @param {(value?: void) => void} resolve */ resolve => {
   let remaining = pending.length;
   let timer = null;
   const finish = () => {
    if (timer !== null) {
     clearTimeout(timer);
     timer = null;
    }
    reveal();
    resolve();
   };
   const onDone = link => {
    loadedHrefs.add(link.href);
    remaining -= 1;
    if (remaining <= 0) finish();
   };
   for (const link of pending) {
    link.addEventListener('load', () => onDone(link), {once: true});
    link.addEventListener('error', () => onDone(link), {once: true});
   }
   timer = setTimeout(finish, timeoutMs);
   timer.unref?.();
  }
 );

 return {links, ready};
}
