// Självgenererad guidekatalog och live-exempelmotor (100 % synkad mot kodregistren).
// Ren ESM utan DOM eller .innerHTML (< 450 rader).

import {listDemoBundles} from '../ark/demoGallery.mjs';
import {ARK_FUNCTION_CATALOG} from '../ark/formulaCatalog.mjs';
import {previewFormulaResult} from '../ark/formulaEval.mjs';
import {createArkState} from '../ark/modelState.mjs';
import {ARK_SLASH_COMMANDS} from '../ark/slashCommandCatalog.mjs';
import {DSL_SYNTAX_TABLES} from '../core/dslGrammar.mjs';
import {PLAIN_SWEDISH_EXAMPLES, PLAIN_SWEDISH_RULES, translatePlainSwedishQuery} from '../core/plainSwedishQuery.mjs';
import {executeQueryDsl} from '../core/queryDsl.mjs';
import {LIVE_WIDGET_CATALOG, parseLiveWidgetToken, scanConceptTokens} from './liveWidgetRegistry.mjs';
import {getShortcutsForTool} from './shortcutsModal.mjs';

export const GUIDE_DEFAULT_NOW = '2026-12-10T10:00:00Z';

export const LIVE_GUIDE_CSS = `.sg-wrap{display:flex;flex-direction:column;gap:12px;color:var(--c-ink,#f3f5f8);font:400 13px/1.45 system-ui,-apple-system,sans-serif}.sg-wrap.is-light,:host([data-theme-mode="light"]) .sg-wrap,[data-theme-mode="light"] .sg-wrap{--c-bg:#f8f9fb;--c-surface:#ffffff;--c-surface-2:#f1f4f8;--c-ink:#0f172a;--c-muted:#475569;--c-line:rgba(15,23,42,.14);--c-accent:#0369a1;color:#0f172a}.sg-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}.sg-title{margin:0;font-size:16px;font-weight:700;letter-spacing:-.015em}.sg-sub{margin:2px 0 0;font-size:12px;color:var(--c-muted,#96a2b5)}.sg-badge-row,.sg-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.sg-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:600;border:1px solid var(--c-line,rgba(226,232,240,.14));background:var(--c-surface-2,rgba(22,28,42,.86));color:var(--c-ink,#f3f5f8)}.sg-pill.is-accent{border-color:color-mix(in srgb,var(--c-accent,#7ab8ff) 55%,transparent);background:color-mix(in srgb,var(--c-accent,#7ab8ff) 14%,transparent);color:var(--c-accent,#7ab8ff)}.sg-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--c-line,rgba(226,232,240,.12));padding-bottom:8px}.sg-tab,.sg-btn,.sg-chip{cursor:pointer;border:1px solid var(--c-line,rgba(226,232,240,.14));background:var(--c-surface-2,rgba(22,28,42,.82));color:var(--c-ink,#f3f5f8);border-radius:4px;padding:5px 10px;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;transition:border-color 150ms ease-out,background-color 150ms ease-out}.sg-tab:hover,.sg-btn:hover,.sg-chip:hover{border-color:var(--c-accent,#7ab8ff)}.sg-tab.is-active,.sg-chip.is-active,.sg-btn.is-primary{border-color:var(--c-accent,#7ab8ff);background:color-mix(in srgb,var(--c-accent,#7ab8ff) 18%,transparent)}.sg-card{border:1px solid var(--c-line,rgba(226,232,240,.13));background:var(--c-surface,rgba(16,20,31,.90));border-radius:6px;padding:12px;display:flex;flex-direction:column;gap:8px;transition:border-color 160ms ease-out}.sg-card:hover{border-color:var(--c-accent,#7ab8ff)}.sg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}.sg-input{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:4px;border:1px solid var(--c-line,rgba(226,232,240,.18));background:var(--c-bg,rgba(7,9,15,.84));color:var(--c-ink,#f3f5f8);font:inherit}.sg-code{font-family:ui-monospace,Consolas,monospace;font-size:11.5px;padding:3px 6px;border-radius:4px;background:var(--c-bg,rgba(7,9,15,.86));border:1px solid var(--c-line,rgba(226,232,240,.14))}.sg-hits{display:flex;flex-direction:column;gap:6px;max-height:190px;overflow:auto}.sg-hit{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;border:1px solid var(--c-line,rgba(226,232,240,.11));background:var(--c-surface-2,rgba(22,28,42,.72))}`;

const DSL_TIME_CAT = [
 ['idag', 'Idag'],
 ['vecka', 'Denna vecka'],
 ['månad', 'Denna månad'],
 ['kvartal', 'Detta kvartal'],
 ['i-år', 'I år'],
 ['Q1', 'Kvartal Q1–Q4'],
 ['senaste-30d', 'Senaste N dagar'],
 ['2026-01..2026-06', 'Datumintervall']
];
const DSL_PIPE_CAT = [
 ['räkna', 'Räkna matchade poster', 'typ:händelse #aw | räkna'],
 ['summa(<fält>)', 'Summera, snitt, p50, min/max', 'typ:beslut | summa(budget)'],
 ['per <fält>', 'Dela upp i spann', '#friskvård | per månad'],
 ['gruppera <fält>', 'Gruppera resultatlistan', 'typ:beslut | gruppera koncept'],
 ['sortera <fält>', 'Sortera datum/deadline', 'typ:krav | sortera deadline stigande'],
 ['begränsa <N>', 'Begränsa antal träffar', 'status:öppen | begränsa 5'],
 ['mål <N> [enhet]', 'Mät måluppfyllelse', '#friskvård i-år | mål 10 aktiviteter'],
 ['visa <vy>', 'Välj visningsläge', 'typ:händelse | visa tidslinje']
];

export function getDslSyntaxCatalog() {
 const uniq = m => [...new Set(Object.values(m))];
 return {
  layers: [
   {id: 'filter', label: 'Lager 1 · Filter & korthand', desc: 'Kombinera taggar, personer, typer, status och tidsfönster.'},
   {id: 'pipe', label: 'Lager 2 · Pipes (|)', desc: 'Räkna, gruppera, sortera, sätt mål eller välj visningsform.'},
   {id: 'rule', label: 'Lager 3 · Regler (när … → …)', desc: 'Automatiska förslag och triggers baserat på villkor.'}
  ],
  scopes: uniq(DSL_SYNTAX_TABLES.SCOPE_ALIASES).map(v => ({token: DSL_SYNTAX_TABLES.SCOPE_LABELS[v] || `omfång:${v}`, key: v})),
  types: uniq(DSL_SYNTAX_TABLES.TYPE_ALIASES).map(t => ({token: `typ:${t}`, value: t})),
  sources: uniq(DSL_SYNTAX_TABLES.SOURCE_ALIASES).map(s => ({token: `källa:${s}`, value: s})),
  statuses: uniq(DSL_SYNTAX_TABLES.STATUS_ALIASES).map(s => ({token: `status:${s}`, value: s})),
  boolFlags: ['löst:ja', 'återkommande:ja', 'oläst:ja', 'bilaga:ja'],
  timeTokens: DSL_TIME_CAT.map(([token, label]) => ({token, label})),
  aggregates: uniq(DSL_SYNTAX_TABLES.AGG_ALIASES),
  sortFields: uniq(DSL_SYNTAX_TABLES.SORT_FIELD_ALIASES),
  views: uniq(DSL_SYNTAX_TABLES.VIEW_ALIASES),
  pipes: DSL_PIPE_CAT.map(([syntax, desc, example]) => ({syntax, desc, example})),
  rulesExample: 'när källa:mejl "padel" → föreslå #Friskvård'
 };
}

/** Realistisk svensk exempelarbetsyta med både kontorsposter och privata poster för Zero-Leak-testning. */
export const GUIDE_SAMPLE_WORKSPACE = Object.freeze([
 {
  id: 'ex_1',
  itemType: 'beslut',
  title: 'Budgetram Friskvård 2026 godkänd',
  summary: 'Fastställt friskvårdsbidrag och gemensam kväll varje månad',
  tags: ['friskvård', 'ekonomi'],
  status: 'öppen',
  visibilityPartition: 'office',
  ownerPrincipalId: 'u:jag',
  participants: ['jag', 'anna', 'andre'],
  occurredAt: '2026-11-18T10:00:00Z'
 },
 {
  id: 'ex_2',
  itemType: 'beslut',
  title: 'Friskvård: Padelturnering Q4',
  summary: 'Öppet beslut om bokning av 4 banor för teamet',
  tags: ['friskvård', 'padel'],
  status: 'öppen',
  visibilityPartition: 'office',
  ownerPrincipalId: 'u:jag',
  participants: ['jag', 'andre'],
  occurredAt: '2026-12-08T14:00:00Z'
 },
 {
  id: 'ex_3',
  itemType: 'händelse',
  title: 'Veckoavstämning Teamet',
  summary: 'Genomgång av veckans sprint och leveranser',
  tags: ['möte', 'team'],
  status: 'gällande',
  visibilityPartition: 'office',
  ownerPrincipalId: 'u:anna',
  participants: ['jag', 'anna', 'bo'],
  occurredAt: '2026-12-10T09:00:00Z'
 },
 {
  id: 'ex_4',
  itemType: 'händelse',
  title: 'Fredagsfika & Planering',
  summary: 'Kort kontorsmöte denna vecka',
  tags: ['fika'],
  status: 'gällande',
  visibilityPartition: 'office',
  ownerPrincipalId: 'u:jag',
  participants: ['jag', 'anna', 'bo', 'clara'],
  occurredAt: '2026-12-11T14:00:00Z'
 },
 {
  id: 'ex_5',
  itemType: 'händelse',
  title: 'November AW på kontoret',
  summary: 'AW med quiz och spel förra månaden',
  tags: ['aw', 'event'],
  status: 'gällande',
  visibilityPartition: 'office',
  ownerPrincipalId: 'u:jag',
  participants: ['jag', 'anna', 'bo', 'andre', 'eva'],
  occurredAt: '2026-11-20T17:00:00Z'
 },
 {
  id: 'ex_6',
  itemType: 'krav',
  title: 'Boka julbordslokal åt @andre',
  summary: 'Öppen uppgift inför decemberavslutning',
  tags: ['aw', 'planering'],
  status: 'öppen',
  visibilityPartition: 'office',
  ownerPrincipalId: 'u:andre',
  participants: ['andre'],
  dueAt: '2026-12-15',
  occurredAt: '2026-12-07T08:30:00Z'
 },
 {
  id: 'ex_7',
  itemType: 'mejl',
  title: 'Privat kvitto för tandläkare',
  summary: 'Privat mejl i din personliga inkorg',
  tags: ['privat'],
  status: 'öppen',
  source: 'mejl',
  visibilityPartition: 'private',
  ownerPrincipalId: 'u:jag',
  participants: ['jag'],
  occurredAt: '2026-12-09T08:00:00Z'
 },
 {
  id: 'ex_8',
  itemType: 'notes',
  title: 'Lös idélapp om vårkonferens',
  summary: 'Utkast som ännu inte fästs på ett Koncept',
  tags: ['idé'],
  status: 'utkast',
  unbound: true,
  visibilityPartition: 'office',
  ownerPrincipalId: 'u:jag',
  participants: ['jag'],
  occurredAt: '2026-12-09T16:00:00Z'
 }
]);

const WIDGET_EXAMPLES = Object.freeze([
 {token: '@andre', title: 'Nämn eller referera till kollega', note: 'Lättare att skriva @namn än långa ID:n.'},
 {token: '{{beslut:Vi kör alternativ B}}', title: 'Fånga beslut mitt i texten', note: 'Klickbar beslutsbricka (Föreslaget → Beslutat).'},
 {token: '{{todo:Skicka inbjudan !@andre}}', title: 'Skapa uppgift till person', note: 'Kopplas direkt till mottagarens lista.'},
 {token: '{{mål:#Friskvård 2026 | mål 10}}', title: 'Levande målbricka', note: 'Räknar automatiskt upp framsteg mot målet.'},
 {token: '{{vy:öppna beslut i år | visa kort}}', title: 'Inbäddad live-vy', note: 'Visar uppdaterade träffar rakt i anteckningen.'},
 {token: '{{2d6}}', title: 'Snabbt tärningskast', note: 'Interaktiv slump i workshops och spel.'}
]);

const FORMULA_EXAMPLES = Object.freeze([
 {formula: '=SUMMA(A1:A3)', title: 'Summera celler', note: 'Vanlig summering på svenska (eller =SUM).'},
 {formula: '=MEDEL(A1:A3)', title: 'Beräkna medelvärde', note: 'Ger genomsnittet av A1..A3.'},
 {formula: '=OM(A1>100; "Över mål"; "Låg")', title: 'Villkor / Beslutsregel', note: 'Bygger enkel affärslogik i kalkylen.'},
 {formula: '=NORMAL(120; 15)', title: 'Osäkerhet & fördelning', note: 'Kör normalfördelning direkt i Ark 2.0.'},
 {formula: '=CHANS(60%; 50000; 0)', title: 'Sannolikt utfall', note: '60 % chans att få 50 000, annars 0.'},
 {formula: '=TAL(B1)', title: 'Tolkning av scenario/belopp', note: 'Extraherar aktuellt siffervärde.'}
]);

/** Kör ett live-sökexempel mot exempelarbetsytan med Klartext-svenska + Zero-Leak. */
export function evaluateGuideSearchExample(query = '', {now = GUIDE_DEFAULT_NOW, audienceView = false} = {}) {
 const translated = translatePlainSwedishQuery(query, {now});
 const res = executeQueryDsl([...GUIDE_SAMPLE_WORKSPACE], query, {
  viewerPrincipalId: 'u:jag',
  audienceView,
  now
 });
 return {
  query: String(query ?? ''),
  translated,
  items: res.items,
  totalCount: res.totalCount,
  count: res.count,
  groups: res.groups || res.buckets || null,
  goal: res.goal,
  view: res.view,
  elapsedMs: res.elapsedMs
 };
}

/** Parsar valfri live-widget / @namn live mot den riktiga tokenskannern. */
export function evaluateGuideWidgetExample(tokenText = '') {
 const text = String(tokenText ?? '').trim();
 const spans = scanConceptTokens(text);
 const parsedTokens = spans.map(s => {
  const widget = parseLiveWidgetToken(s.raw, {scopeId: 'guide'});
  if (widget) {
   const wObj = /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (widget));
   return {raw: s.raw, kind: widget.kind, summary: String(wObj.title || wObj.label || widget.kind), parsed: widget};
  }
  if (s.raw.startsWith('@')) return {raw: s.raw, kind: 'mention', summary: `Person / Referens (${s.raw})`, parsed: {handle: s.raw.slice(1)}};
  return {raw: s.raw, kind: 'token', summary: s.raw, parsed: null};
 });
 return {
  input: text,
  tokens: parsedTokens,
  matched: parsedTokens.length > 0
 };
}

/** Skapar exempel-Ark-bok och räknar ut valfri formel live med riktiga Ark-motorn. */
export function evaluateGuideFormulaExample(formulaText = '=SUMMA(A1:A3)') {
 const raw = String(formulaText ?? '').trim();
 const doc = createArkState({title: 'Guide Exempel', template: 'blank'});
 const sid = doc.sheetOrder[0];
 const sheet = doc.sheets[sid];
 sheet.cells = {
  A1: {raw: '120'},
  A2: {raw: '180'},
  A3: {raw: '150'},
  B1: {raw: '100k | 160k'}
 };
 const res = raw.startsWith('=') ? previewFormulaResult(doc, sid, 'D1', raw, {docId: 'guide_preview'}) : null;
 return {
  formula: raw,
  inputs: {A1: '120', A2: '180', A3: '150', B1: '100k | 160k'},
  ok: Boolean(res && !res.error),
  display: res ? res.display || String(res.value ?? '') : 'Skriv = före formeln',
  value: res?.value ?? null,
  error: res?.error ?? null
 };
}

function buildGroupedFormulas() {
 /** @type {Map<string, Array<string>>} */
 const aliasesByTarget = new Map();
 const primary = [];
 for (const entry of ARK_FUNCTION_CATALOG) {
  if (entry.aliasOf) {
   const arr = aliasesByTarget.get(entry.aliasOf) || [];
   arr.push(entry.name);
   aliasesByTarget.set(entry.aliasOf, arr);
  } else {
   primary.push(entry);
  }
 }
 return primary.map(entry => ({
  ...entry,
  aliases: aliasesByTarget.get(entry.name) || []
 }));
}

/** Bygger komplett kodgenererad guide-data ur alla levande register i `@emergens/tools`. */
export function buildLiveGuideData({now = GUIDE_DEFAULT_NOW, tool = 'studio'} = {}) {
 const dslSyntax = getDslSyntaxCatalog();
 const formulas = buildGroupedFormulas();
 const widgets = LIVE_WIDGET_CATALOG.map(w => ({
  kind: w.kind,
  crdtClass: w.crdtClass,
  category: w.category,
  icon: w.icon,
  trigger: w.trigger,
  label: w.label,
  detail: w.detail,
  aliases: [...w.aliases],
  example: w.createDefaultToken('')
 }));
 const slashCommands = ARK_SLASH_COMMANDS.map(c => ({
  id: c.id,
  trigger: c.trigger,
  icon: c.icon,
  label: c.label,
  category: c.category,
  desc: c.desc,
  syntax: c.syntax
 }));
 const shortcuts = getShortcutsForTool(tool);
 const demos = listDemoBundles();

 const workflows = [
  {
   step: '1',
   title: 'Skriv på vanlig svenska i Sök & Hub',
   desc: 'Skriv vad du letar efter precis som du tänker, t.ex. "mina öppna beslut i år". Du ser direkt brickor för hur appen tolkade dig.'
  },
  {
   step: '2',
   title: 'Fånga viktiga saker mitt i anteckningen',
   desc: 'Skriv @namn för att nämna en kollega eller infoga {{beslut:...}}, {{todo:...}} och {{mål:...}} direkt i brödtexten.'
  },
  {
   step: '3',
   title: 'Räkna, simulera och presentera tryggt',
   desc: 'Kör samma formler och vyer i Ark, byt till ⚡ Kretskort och aktivera alltid 🛡 Dela skärm tryggt när du visar för andra.'
  }
 ];

 return {
  generatedFromCode: true,
  now,
  tool,
  stats: {
   plainRules: PLAIN_SWEDISH_RULES.length,
   widgets: widgets.length,
   formulas: ARK_FUNCTION_CATALOG.length,
   primaryFormulas: formulas.length,
   slashCommands: slashCommands.length,
   demos: demos.length
  },
  workflows,
  searchExamples: PLAIN_SWEDISH_EXAMPLES,
  widgetExamples: WIDGET_EXAMPLES,
  formulaExamples: FORMULA_EXAMPLES,
  reference: {
   plainSwedish: PLAIN_SWEDISH_RULES,
   dslSyntax,
   widgets,
   formulas,
   slashCommands,
   shortcuts,
   demos
  }
 };
}

/**
 * Verifierar att guiden täcker 100 % av alla registrerade formler, widgets, kommandon, demos & DSL-tabeller
 * samt att vartenda live-exempel exekverar utan fel.
 */
export function auditGuideCompleteness({now = GUIDE_DEFAULT_NOW} = {}) {
 const data = buildLiveGuideData({now});
 const docFormulaNames = new Set();
 for (const f of data.reference.formulas) {
  docFormulaNames.add(f.name);
  for (const a of f.aliases) docFormulaNames.add(a);
 }
 const missingFormulas = ARK_FUNCTION_CATALOG.filter(f => !docFormulaNames.has(f.name)).map(f => f.name);

 const docWidgetKinds = new Set(data.reference.widgets.map(w => w.kind));
 const missingWidgets = LIVE_WIDGET_CATALOG.filter(w => !docWidgetKinds.has(w.kind)).map(w => w.kind);

 const docSlashIds = new Set(data.reference.slashCommands.map(c => c.id));
 const missingSlashCommands = ARK_SLASH_COMMANDS.filter(c => !docSlashIds.has(c.id)).map(c => c.id);

 const docDemoIds = new Set(data.reference.demos.map(d => d.id));
 const missingDemos = listDemoBundles()
  .filter(d => !docDemoIds.has(d.id))
  .map(d => d.id);

 const dslCat = data.reference.dslSyntax;
 const missingDslSections = [];
 if (!dslCat.types.length) missingDslSections.push('types');
 if (!dslCat.statuses.length) missingDslSections.push('statuses');
 if (!dslCat.scopes.length) missingDslSections.push('scopes');
 if (!dslCat.pipes.length) missingDslSections.push('pipes');

 const failedExamples = [];
 for (const ex of data.searchExamples) {
  const res = evaluateGuideSearchExample(ex.query, {now});
  if (!res.translated.usedPlainSwedish) failedExamples.push(`search-plain:${ex.query}`);
  if (res.count === 0 && res.items.length === 0) failedExamples.push(`search-empty:${ex.query}`);
 }
 for (const wEx of data.widgetExamples) {
  const res = evaluateGuideWidgetExample(wEx.token);
  if (!res.matched) failedExamples.push(`widget:${wEx.token}`);
 }
 for (const fEx of data.formulaExamples) {
  const res = evaluateGuideFormulaExample(fEx.formula);
  if (!res.ok) failedExamples.push(`formula:${fEx.formula}:${res.error}`);
 }

 return {
  ok:
   missingFormulas.length === 0 &&
   missingWidgets.length === 0 &&
   missingSlashCommands.length === 0 &&
   missingDemos.length === 0 &&
   missingDslSections.length === 0 &&
   failedExamples.length === 0,
  missingFormulas,
  missingWidgets,
  missingSlashCommands,
  missingDemos,
  missingDslSections,
  failedExamples
 };
}
