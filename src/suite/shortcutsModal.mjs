// Gemensam snabbguide för tangentbordsgenvägar och musgester i hela Concept-sviten (`?`).
// Ren ESM utan externa beroenden; använder svitens delade `.suite-info-*`-modalmönster.

import {normalizeBrandToolKey, toolFullName, toolShortName} from './brand.mjs';

const CANVAS_TOOLS = new Set(['deck', 'whiteboard', 'mindmap']);

const COMMON_SHORTCUTS = Object.freeze([
 {keys: 'Ctrl+K', label: 'Command Palette (kommandon, dokument & Magic Finder)'},
 {keys: 'Ctrl+Alt+V', label: 'Urklippshistorik'},
 {keys: 'Ctrl+Klick', label: 'Kopiera objekt, kort, nod eller cell direkt'},
 {keys: 'Ctrl+C / Ctrl+V', label: 'Kopiera och klistra in hela objekt/entiteter'},
 {keys: 'Ctrl+S', label: 'Spara'},
 {keys: 'Ctrl+Z / Ctrl+Y', label: 'Ångra / Gör om'},
 {keys: 'Ctrl+Enter', label: 'Spara & avsluta edit'},
 {keys: 'Esc', label: 'Stäng / lämna edit / avmarkera'},
 {keys: '?', label: 'Visa denna översikt'},
 {keys: '@ / / / {{...}}', label: 'Live-referenser, kommandon & formler'}
]);

const CANVAS_OBJECT_SHORTCUTS = Object.freeze([
 {keys: 'Dubbelklick på tom yta', label: 'Skapa default-objekt'},
 {keys: 'Dra på tom yta', label: 'Lasso-markering'},
 {keys: 'Shift+Klick', label: 'Fler-markering'},
 {keys: 'Ctrl+D', label: 'Duplicera'},
 {keys: 'Alt+Dra', label: 'Dra ut kopia'},
 {keys: 'Ctrl+C / Ctrl+V', label: 'Kopiera och klistra in hela objekt/entiteter'},
 {keys: 'Piltangenter / Shift+Pil', label: 'Knuffa 1 / 10 px'},
 {keys: 'Alt under drag', label: 'Stäng av Smart Guides tillfälligt'},
 {keys: 'Delete / Backspace', label: 'Ta bort markerade'}
]);

const TOOL_SPECIFIC_SHORTCUTS = Object.freeze({
 deck: Object.freeze([
  {keys: '← / → eller klick utanför slide', label: 'Byt slide'},
  {keys: 'Space (i presentation)', label: 'Nästa steg / avslöja nästa block'},
  {keys: 'F / Presentera', label: 'Starta eller avsluta presentationsläge'},
  {keys: 'Ctrl+Shift+D', label: 'Duplicera aktiv slide'},
  {keys: 'M', label: 'Visa eller dölj talarmanus'}
 ]),
 whiteboard: Object.freeze([
  {keys: 'Space+Dra', label: 'Panorera över tavlan'},
  {keys: 'Scroll', label: 'Zooma in och ut'},
  {keys: '1–3 / prick-röstning', label: 'Rösta och prioritera objekt'},
  {keys: 'N / C', label: 'Skapa ny lapp eller kort'},
  {keys: 'S', label: 'Skapa ny sektion'}
 ]),
 mindmap: Object.freeze([
  {keys: 'Tab', label: 'Skapa undergren (ny barnnod)'},
  {keys: 'Enter', label: 'Skapa syskonnod eller redigera markerad'},
  {keys: 'Space', label: 'Fäll ihop eller veckla ut gren'},
  {keys: '← / ↑ / ↓ / →', label: 'Navigera mellan noder i trädet'}
 ]),
 notes: Object.freeze([
  {keys: '/-block', label: 'Infoga rubrik, checklista, punktlista, tabell, kod eller bild'},
  {keys: 'Ctrl+B / Ctrl+I / Ctrl+U', label: 'Fetstil, kursiv och understruken text'},
  {keys: '+ + Space / [ ] + Space', label: 'Starta checklista (Backspace byter tillbaka)'},
  {keys: '* + Space', label: 'Starta punktlista (Backspace byter tillbaka)'},
  {keys: '# / ## / ###', label: 'Skapa rubrik på nivå 1–3'}
 ]),
 ark: Object.freeze([
  {keys: '= + piltangenter', label: 'Pilval för cellreferenser i formel'},
  {keys: 'F4', label: 'Lås eller växla absolut referens ($A$1)'},
  {keys: 'Ctrl+Space', label: 'Smart fyll (fyll serie eller mönster framåt)'},
  {keys: 'Enter / Tab', label: 'Bekräfta cell och gå nedåt eller åt höger'},
  {keys: 'Ctrl+Alt+V → Shift+Enter', label: 'Klistra in enbart värden utan formler'}
 ]),
 pulse: Object.freeze([
  {keys: 'Space / →', label: 'Nästa fråga eller steg i live-sessionen'},
  {keys: 'L', label: 'Växla visning av live-resultat'},
  {keys: 'Q', label: 'Visa QR-kod för deltagare'},
  {keys: 'R', label: 'Öppna eller nollställ röstning'}
 ]),
 source: Object.freeze([
  {keys: 'J / K eller ↑ / ↓', label: 'Bläddra i källflödet'},
  {keys: 'Enter', label: 'Öppna och förhandsgranska markerad källa'},
  {keys: 'N', label: 'Lägg till ny källa eller regel'},
  {keys: 'F', label: 'Filtrera inkorg, status och etiketter'}
 ]),
 studio: Object.freeze([
  {keys: 'Ctrl+K', label: 'Byt dokument eller öppna verktyg i Space'},
  {keys: 'Ctrl+\\', label: 'Växla split-layout mellan verktyg'}
 ])
});

function registerModalOpen(el, open) {
 if (!el) return;
 if (!globalThis.__conceptOpenSuiteModals) globalThis.__conceptOpenSuiteModals = new Set();
 if (open) globalThis.__conceptOpenSuiteModals.add(el);
 else globalThis.__conceptOpenSuiteModals.delete(el);
}

/**
 * Returnerar strukturerade svenska genvägssektioner anpassade för angivet Concept-verktyg.
 */
export function getShortcutsForTool(tool = 'deck') {
 const norm = normalizeBrandToolKey(tool || 'deck') || 'deck';
 const shortName = toolShortName(norm) || norm;
 const specificItems = TOOL_SPECIFIC_SHORTCUTS[norm] || TOOL_SPECIFIC_SHORTCUTS.deck;

 const sections = [
  {
   id: 'common',
   title: 'Gemensamt i Concept',
   items: COMMON_SHORTCUTS.map(item => ({...item}))
  }
 ];

 if (CANVAS_TOOLS.has(norm)) {
  sections.push({
   id: 'canvas',
   title: 'Objekt & Layout',
   items: CANVAS_OBJECT_SHORTCUTS.map(item => ({...item}))
  });
 }

 sections.push({
  id: 'tool',
  title: `Verktygsspecifikt · ${shortName}`,
  items: specificItems.map(item => ({...item}))
 });

 return sections;
}

const SLASH_GUIDE_COMMANDS = Object.freeze([
 {keys: '/timer', label: 'Starta interaktiv timer-widget (t.ex. /timer 5m)'},
 {keys: '/status', label: 'Statusbricka (Pågår, Blockerad, Klar, Beslutad)'},
 {keys: '/poll', label: 'Snabbomröstning med klickbara alternativ'},
 {keys: '/countdown', label: 'Nedräkning till datum eller klockslag'},
 {keys: '/slumpa', label: 'Slumpa fram en deltagare eller grupp'},
 {keys: '/progress', label: 'Live-progress för checklistor & uppgifter'},
 {keys: '/qr', label: 'Infoga snyggt QR-kort till rummet ([[qr:room|...]])'},
 {keys: '/link', label: 'Länka till annat Concept-rum'},
 {keys: '/data', label: 'Infoga levande värde från Workspace Data (@konst.*)'},
 {keys: '/sum', label: 'Snabbsumma eller formel ({{sum(...)}})'},
 {keys: '/img', label: 'Infoga eller ladda upp bild'},
 {keys: '/hjälp', label: 'Öppna denna sökbara hjälpguide (även ?)'},
 {keys: '/save · /share · /export', label: 'Spara, dela QR/länk och exportera'}
]);

const TOKEN_GUIDE_ITEMS = Object.freeze([
 {keys: '@person', label: 'Nämn kollega från Entra ID (klickbar profil & visningsläge)'},
 {keys: '@hh:mm · @hh:mm:ss', label: 'Live-klocka (Europe/Stockholm, med eller utan sekunder)'},
 {keys: '@datum · @vecka', label: 'Dagens datum & aktuellt veckonummer'},
 {keys: '@timer', label: 'Rummets delade nedräkningstimer'},
 {keys: '@online', label: 'Antal aktiva deltagare i rummet just nu'},
 {keys: '@konst.nyckel', label: 'Globalt konstantvärde eller KPI'},
 {keys: '{{ 10 + 10 }}', label: 'Direkt inline-kalkyl (skriv {{ ... }} utan sum())'},
 {keys: '{{ sum(...) }} · {{ avg(...) }}', label: 'Formler och aggregering mot Ark-celler'}
]);

const HELP_TOOL_ORDER = Object.freeze([
 {id: 'whiteboard', title: 'Concept | Board'},
 {id: 'deck', title: 'Concept | Deck'},
 {id: 'mindmap', title: 'Concept | Mind'},
 {id: 'notes', title: 'Concept | Notes'},
 {id: 'ark', title: 'Concept | Ark'},
 {id: 'pulse', title: 'Concept | Pulse'},
 {id: 'source', title: 'Concept | Source'},
 {id: 'studio', title: 'Concept | Space'}
]);

/**
 * Returnerar komplett, sökbar hjälpkatalog med /-kommandon, @/formel-tokens och genvägar för alla verktyg.
 */
export function getHelpGuideCatalog(activeTool = 'deck') {
 const norm = normalizeBrandToolKey(activeTool || 'deck') || 'deck';
 const activeShortcuts = getShortcutsForTool(norm);
 const sections = [
  ...activeShortcuts.map(sec => ({
   ...sec,
   category: 'shortcuts',
   items: sec.items.map(it => ({...it}))
  })),
  {
   id: 'slash-commands',
   title: '/ Kommandon (skriv / i textfält eller Ctrl+K)',
   category: 'commands',
   items: SLASH_GUIDE_COMMANDS.map(it => ({...it}))
  },
  {
   id: 'live-tokens',
   title: '@ Omnämnanden, live-klocka & {{ formler }}',
   category: 'tokens',
   items: TOKEN_GUIDE_ITEMS.map(it => ({...it}))
  }
 ];

 for (const toolDef of HELP_TOOL_ORDER) {
  if (toolDef.id === norm) continue;
  const spec = TOOL_SPECIFIC_SHORTCUTS[toolDef.id];
  if (!spec?.length) continue;
  sections.push({
   id: `tool-${toolDef.id}`,
   title: `Genvägar · ${toolShortName(toolDef.id) || toolDef.title}`,
   category: 'shortcuts',
   items: spec.map(it => ({...it}))
  });
 }

 return {tool: norm, sections};
}

/**
 * Öppnar den enhetliga, sökbara hjälpguiden för kommandon (`/`), live-tokens (`@`, `{{}}`) och genvägar (`?`).
 */
export function openShortcutsModal(mountEl, {tool = 'deck', initialTab = 'all'} = {}) {
 const root = mountEl || globalThis.document?.body;
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !doc) return null;

 const norm = normalizeBrandToolKey(tool || 'deck') || 'deck';
 const sections = getShortcutsForTool(norm);
 const catalog = getHelpGuideCatalog(norm);
 let activeTab = ['all', 'commands', 'tokens', 'shortcuts'].includes(initialTab) ? initialTab : 'all';
 let searchQuery = '';

 root.querySelectorAll?.('.suite-shortcuts-backdrop')?.forEach?.(el => {
  registerModalOpen(el, false);
  el.remove();
 });

 const backdrop = doc.createElement('div');
 backdrop.className = 'suite-info-backdrop suite-shortcuts-backdrop';
 backdrop.setAttribute('role', 'dialog');
 backdrop.setAttribute('aria-modal', 'true');
 backdrop.setAttribute('aria-label', `Hjälp och kortkommandon i ${toolFullName(norm)}`);

 const dialog = doc.createElement('div');
 dialog.className = 'suite-info-dialog suite-shortcuts-dialog';

 const head = doc.createElement('header');
 head.className = 'suite-info-head';

 const titleWrap = doc.createElement('div');
 const titleEl = doc.createElement('div');
 titleEl.className = 'suite-info-title';
 titleEl.textContent = `⌨️ Hjälp & Kortkommandon · ${toolShortName(norm) || norm}`;
 const subEl = doc.createElement('div');
 subEl.className = 'suite-info-sub';
 subEl.textContent = `Kommandon (/), @-referenser, formler & genvägar för alla verktyg (${toolFullName(norm)})`;
 titleWrap.append(titleEl, subEl);

 const closeBtn = doc.createElement('button');
 closeBtn.type = 'button';
 closeBtn.className = 'suite-mv-btn suite-mv-close';
 closeBtn.setAttribute('aria-label', 'Stäng (Esc)');
 closeBtn.textContent = '×';
 head.append(titleWrap, closeBtn);

 const controls = doc.createElement('div');
 controls.className = 'suite-help-controls';
 const searchInput = doc.createElement('input');
 searchInput.type = 'search';
 searchInput.className = 'suite-help-search';
 searchInput.setAttribute('data-help-search', '1');
 searchInput.setAttribute('placeholder', 'Sök kommando, @token eller genväg…');
 searchInput.setAttribute('aria-label', 'Sök i hjälpguiden');

 const tabsWrap = doc.createElement('div');
 tabsWrap.className = 'suite-help-tabs';
 tabsWrap.setAttribute('role', 'tablist');
 const tabsDef = [
  {id: 'all', label: 'Alla'},
  {id: 'commands', label: '/ Kommandon'},
  {id: 'tokens', label: '@ & {{...}}'},
  {id: 'shortcuts', label: 'Genvägar'}
 ];
 const tabButtons = new Map();
 for (const td of tabsDef) {
  const tb = doc.createElement('button');
  tb.type = 'button';
  tb.className = `suite-help-tab${activeTab === td.id ? ' is-active' : ''}`;
  tb.dataset.helpTab = td.id;
  tb.setAttribute('role', 'tab');
  tb.setAttribute('aria-selected', activeTab === td.id ? 'true' : 'false');
  tb.textContent = td.label;
  tb.addEventListener('click', () => {
   activeTab = td.id;
   for (const [k, btn] of tabButtons) {
    btn.classList.toggle('is-active', k === activeTab);
    btn.setAttribute('aria-selected', k === activeTab ? 'true' : 'false');
   }
   renderSections();
  });
  tabButtons.set(td.id, tb);
  tabsWrap.append(tb);
 }
 controls.append(searchInput, tabsWrap);

 const body = doc.createElement('div');
 body.className = 'suite-info-body';

 const foot = doc.createElement('div');
 foot.className = 'suite-info-foot';
 const footCloseBtn = doc.createElement('button');
 footCloseBtn.type = 'button';
 footCloseBtn.className = 'c-rev-btn';
 footCloseBtn.textContent = 'Stäng (Esc)';
 foot.append(footCloseBtn);

 const renderSections = () => {
  body.textContent = '';
  const q = searchQuery.trim().toLowerCase();
  let visibleCount = 0;

  for (const sec of catalog.sections) {
   if (activeTab !== 'all' && sec.category !== activeTab) continue;
   const secMatch = q && sec.title.toLowerCase().includes(q);
   const filteredItems = !q || secMatch ? sec.items : sec.items.filter(it => `${it.keys} ${it.label}`.toLowerCase().includes(q));
   if (!filteredItems.length) continue;

   visibleCount += 1;
   const secEl = doc.createElement('section');
   secEl.className = 'suite-info-section';
   secEl.dataset.shortcutSection = sec.id;

   const secTitle = doc.createElement('div');
   secTitle.className = 'suite-info-sec-title';
   secTitle.textContent = sec.title;

   const kv = doc.createElement('div');
   kv.className = 'suite-info-kv';

   for (const item of filteredItems) {
    const row = doc.createElement('div');
    row.className = 'suite-info-kv-row';
    const lbl = doc.createElement('span');
    lbl.textContent = item.label;
    const keys = doc.createElement('strong');
    keys.textContent = item.keys;
    row.append(lbl, keys);
    kv.append(row);
   }

   secEl.append(secTitle, kv);
   body.append(secEl);
  }

  if (visibleCount === 0) {
   const emptyEl = doc.createElement('div');
   emptyEl.className = 'suite-help-empty';
   emptyEl.textContent = `Inga träffar för "${searchQuery.trim()}"`;
   body.append(emptyEl);
  }

  body.append(foot);
 };

 searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value || '';
  renderSections();
 });

 renderSections();

 dialog.append(head, controls, body);
 backdrop.append(dialog);

 const close = () => {
  registerModalOpen(backdrop, false);
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
  backdrop.remove();
 };

 const onKeyDown = e => {
  if (!backdrop.isConnected) {
   close();
   return;
  }
  if (e.key === 'Escape') {
   e.preventDefault();
   e.stopPropagation();
   e.stopImmediatePropagation?.();
   close();
  }
 };

 closeBtn.addEventListener('click', () => close());
 footCloseBtn.addEventListener('click', () => close());
 backdrop.addEventListener('click', e => {
  if (e.target === backdrop) close();
 });

 globalThis.addEventListener?.('keydown', onKeyDown, true);
 registerModalOpen(backdrop, true);
 root.append(backdrop);
 globalThis.requestAnimationFrame?.(() => closeBtn.focus?.());

 return {close, backdrop, tool: norm, sections};
}
