// Centralt register för Concept Ctrl+K-masterkommandon (`/save`, `/open`, `/qr`, `/live`, `/move`, `/export`, `/share`, m.fl.).
// Ren ESM utan DOM-beroenden; kan användas i alla 8 Concept-verktyg, Concept Shell och värdappar.

import {normalizeBrandToolKey, toolFullName, toolShortName} from './brand.mjs';
import {buildSlashWidgetCatalog} from './liveWidgetRegistry.mjs';
import {openShortcutsModal} from './shortcutsModal.mjs';
import {listStudioThemes, normalizeStudioThemeId} from './themes.mjs';

export const COMMAND_COLLECT_EVENT = 'concept-command-collect';

const ALL_TOOL_IDS = Object.freeze(['notes', 'whiteboard', 'deck', 'ark', 'mindmap', 'pulse', 'source', 'messages', 'studio']);

const EXTRA_TOOL_ALIASES = Object.freeze({
 anteckningar: 'notes',
 anteckning: 'notes',
 note: 'notes',
 tavla: 'whiteboard',
 rityta: 'whiteboard',
 wb: 'whiteboard',
 kalkyl: 'ark',
 kalkylblad: 'ark',
 sheet: 'ark',
 excel: 'ark',
 presentation: 'deck',
 slides: 'deck',
 slide: 'deck',
 tankekarta: 'mindmap',
 mind: 'mindmap',
 puls: 'pulse',
 omrostning: 'pulse',
 ordmoln: 'pulse',
 kalla: 'source',
 kallor: 'source',
 kallflode: 'source',
 meddelanden: 'messages',
 mejl: 'messages',
 inkorg: 'messages',
 arbetsyta: 'studio',
 space: 'studio'
});

const globalCommandRegistry = new Map();

/** Normaliserar svensk/engelsk text för diakritik-tolerant sökning och aliasmatchning. */
export function foldSv(value) {
 return String(value ?? '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Tolkar en rå söksträng i Ctrl+K-paletten och avgör om den är ett `/`-kommando,
 * vilket kommando som avses och eventuella inline-argument.
 */
export function parsePaletteInput(rawQuery = '') {
 const raw = String(rawQuery ?? '');
 const trimmedStart = raw.trimStart();
 const isSlash = trimmedStart.startsWith('/');
 if (!isSlash) {
  return {
   raw,
   isSlash: false,
   commandToken: '',
   rawToken: '',
   args: '',
   argParts: [],
   hasSpaceAfterToken: false
  };
 }

 const body = trimmedStart.slice(1);
 const match = body.match(/^([^\s]*)(\s+([\s\S]*))?$/);
 const rawToken = match?.[1] || '';
 const commandToken = foldSv(rawToken);
 const hasSpaceAfterToken = Boolean(match?.[2]);
 const args = (match?.[3] || '').trim();
 const argParts = args ? args.split(/\s+/).filter(Boolean) : [];

 return {
  raw,
  isSlash: true,
  commandToken,
  rawToken,
  args,
  argParts,
  hasSpaceAfterToken
 };
}

function normalizeTrigger(rawTrigger, fallbackId) {
 const base = String(rawTrigger || fallbackId || '')
  .trim()
  .replace(/^\/+/, '');
 return `/${base}`;
}

function normalizeCommandDef(def) {
 if (!def || typeof def.id !== 'string' || !def.id.trim() || typeof def.label !== 'string' || !def.label.trim()) {
  throw new Error('Ett Concept-kommando kräver giltigt id och label.');
 }
 const id = def.id.trim();
 const trigger = normalizeTrigger(def.trigger, id);
 return {
  ...def,
  id,
  trigger,
  icon: def.icon || '⌘',
  category: def.category || 'Kommandon',
  desc: def.desc || '',
  syntax: def.syntax || trigger,
  pinned: Boolean(def.pinned),
  aliases: Array.isArray(def.aliases) ? def.aliases.map(String) : []
 };
}

/**
 * Registrerar ett globalt `/`-masterkommando i hela Concept-sviten.
 * Returnerar en funktion för att avregistrera kommandot igen.
 */
export function registerGlobalCommand(def) {
 const normalized = normalizeCommandDef(def);
 globalCommandRegistry.set(normalized.id, normalized);
 return () => {
  if (globalCommandRegistry.get(normalized.id) === normalized) {
   globalCommandRegistry.delete(normalized.id);
  }
 };
}

export function unregisterGlobalCommand(id) {
 return globalCommandRegistry.delete(String(id || '').trim());
}

export function listGlobalCommands() {
 return [...globalCommandRegistry.values()];
}

export function clearCustomGlobalCommands() {
 globalCommandRegistry.clear();
}

function resolveToolToken(rawToken) {
 const folded = foldSv(rawToken);
 if (!folded) return null;
 const direct = EXTRA_TOOL_ALIASES[folded] || normalizeBrandToolKey(folded);
 return ALL_TOOL_IDS.includes(direct) ? direct : null;
}

function normalizeDocEntry(entry, fallbackTool = 'whiteboard') {
 if (!entry || typeof entry !== 'object') return null;
 const roomId = String(entry.roomId || entry.id || entry.uuid || '').trim();
 if (!roomId) return null;
 const tool = normalizeBrandToolKey(entry.tool || fallbackTool || 'whiteboard');
 const title = String(entry.title || roomId).trim();
 return {
  ...entry,
  id: roomId,
  roomId,
  tool,
  title
 };
}

function buildOpenSubItems(ctx, query = '') {
 const currentRoomId = String(ctx.roomId || '').trim();
 const merged = [];
 const seen = new Set();

 if (typeof ctx.openDocumentPicker === 'function' && !String(query || '').trim()) {
  merged.push({
   id: 'open:catalog-dialog',
   title: 'Öppna tidigare / Sök i hela katalogen…',
   subtitle: 'Filter per verktyg, Senast öppnade & Alla appar (Ctrl+O)',
   icon: '🗂',
   badge: 'Ctrl+O',
   priority: -1,
   aliases: ['oppna', 'open', 'katalog', 'alla', 'senaste'],
   run: () => ctx.openDocumentPicker()
  });
 }

 const pushEntries = (entries, sourceBadge, priority) => {
  for (const raw of Array.isArray(entries) ? entries : []) {
   const norm = normalizeDocEntry(raw, ctx.tool);
   if (!norm || seen.has(norm.roomId)) continue;
   seen.add(norm.roomId);
   const isCurrent = Boolean(currentRoomId && norm.roomId === currentRoomId);
   const toolLabel = toolShortName(norm.tool) || norm.tool;
   const badge = isCurrent ? 'Aktiv' : norm.badge || sourceBadge;
   merged.push({
    id: `open:${norm.roomId}`,
    title: norm.title,
    subtitle: `${toolLabel}${badge ? ` · ${badge}` : ''}`,
    icon: isCurrent ? '●' : '📂',
    badge,
    active: isCurrent,
    priority: isCurrent ? 99 : priority,
    aliases: [norm.tool, toolLabel, norm.roomId],
    run: () => ctx.openDoc?.(norm)
   });
  }
 };

 pushEntries(ctx.getOpenTabs?.(), 'Öppen flik', 0);
 pushEntries(ctx.getHostDocs?.(), 'Senaste', 1);

 return Promise.resolve(ctx.listDocs?.() || [])
  .then(remoteDocs => {
   pushEntries(remoteDocs, 'Dokument', 2);
   merged.sort((a, b) => a.priority - b.priority);
   return filterSubItems(merged, query);
  })
  .catch(() => {
   merged.sort((a, b) => a.priority - b.priority);
   return filterSubItems(merged, query);
  });
}

function buildLiveSubItems(ctx, query = '') {
 const items = [];
 const access = ctx.getAccess?.();
 const isPublic = access?.mode === 'public';
 if (typeof ctx.setAccess === 'function' && ctx.isAdmin?.()) {
  items.push({
   id: isPublic ? 'live-off' : 'live-on',
   title: isPublic ? 'Stäng publikt Live-läge' : 'Slå på publikt Live-läge',
   subtitle: isPublic ? 'Återgå till inbjudna (dokumentet sparas)' : 'Gör dokumentet öppet med QR-kod & live-länk',
   icon: isPublic ? '⏹' : '🟢',
   badge: isPublic ? 'PÅ' : 'AV',
   active: isPublic,
   aliases: ['publik', 'public', isPublic ? 'off' : 'on', isPublic ? 'stang' : 'start'],
   run: () => ctx.setAccess({mode: isPublic ? 'invite' : 'public'})
  });
 }

 for (const act of Array.isArray(ctx.getLiveActions?.()) ? ctx.getLiveActions() : []) {
  if (!act || typeof act.run !== 'function') continue;
  items.push({
   id: act.id || `live:${act.title}`,
   title: act.title,
   subtitle: act.subtitle || 'Live-åtgärd i aktiv vy',
   icon: act.icon || '⚡',
   badge: act.badge || (act.active ? 'Aktiv' : ''),
   active: Boolean(act.active),
   aliases: Array.isArray(act.aliases) ? act.aliases : [],
   run: () => act.run()
  });
 }

 if (typeof ctx.openQr === 'function') {
  items.push({
   id: 'qr',
   title: 'Visa QR-kod för deltagare',
   subtitle: 'Öppna QR-modal och kopiera deltagarlänk',
   icon: '📱',
   aliases: ['qr', 'kod', 'skanna', 'mobil'],
   run: () => ctx.openQr()
  });
 }

 return filterSubItems(items, query);
}

function buildMoveSubItems(ctx, query = '') {
 const items = [];
 const seen = new Set();
 const addItem = item => {
  if (!item || typeof item.run !== 'function') return;
  const id = String(item.id || item.title);
  if (seen.has(id)) return;
  seen.add(id);
  items.push({
   id,
   icon: item.icon || '↗',
   aliases: Array.isArray(item.aliases) ? item.aliases : [],
   ...item
  });
 };

 for (const act of Array.isArray(ctx.getMoveActions?.()) ? ctx.getMoveActions() : []) {
  addItem(act);
 }

 if (typeof ctx.sendToTool === 'function') {
  const currentTool = normalizeBrandToolKey(ctx.tool);
  const targets = [
   {tool: 'whiteboard', label: 'Skicka till Board', aliases: ['board', 'whiteboard', 'tavla']},
   {tool: 'deck', label: 'Skicka till Deck', aliases: ['deck', 'slides', 'presentation']},
   {tool: 'notes', label: 'Skicka till Notes', aliases: ['notes', 'anteckningar']},
   {tool: 'ark', label: 'Skicka till Ark', aliases: ['ark', 'kalkyl', 'sheet']},
   {tool: 'mindmap', label: 'Skicka till Mind', aliases: ['mind', 'mindmap', 'tankekarta']},
   {tool: 'pulse', label: 'Skicka till Pulse', aliases: ['pulse', 'puls', 'ordmoln']}
  ];
  for (const t of targets) {
   if (t.tool === currentTool) continue;
   addItem({
    id: `send:${t.tool}`,
    title: t.label,
    subtitle: `Överför till ${toolFullName(t.tool)}`,
    icon: '↗',
    aliases: [t.tool, ...t.aliases],
    run: () => ctx.sendToTool(t.tool)
   });
  }
 }

 return filterSubItems(items, query);
}

function buildExportSubItems(ctx, query = '') {
 const items = [];
 if (typeof ctx.openExport === 'function') {
  items.push({
   id: 'export-view',
   title: 'Öppna export- & rapportvy',
   subtitle: 'Förhandsgranska, skriv ut eller ladda ner',
   icon: '📄',
   aliases: ['rapport', 'report', 'preview', 'view'],
   run: () => ctx.openExport()
  });
 }
 if (typeof ctx.exportFormat === 'function') {
  const formats = [
   {fmt: 'html', title: 'Exportera HTML / Skriv ut PDF', subtitle: 'Ladda ner fristående HTML-rapport', aliases: ['html', 'pdf']},
   {fmt: 'md', title: 'Exportera Markdown (.md)', subtitle: 'Ladda ner ren Markdown-text', aliases: ['md', 'markdown']},
   {fmt: 'csv', title: 'Exportera CSV', subtitle: 'Tabellformat för Excel & kalkyl', aliases: ['csv', 'excel']},
   {fmt: 'json', title: 'Exportera JSON', subtitle: 'Rådata och full struktur', aliases: ['json', 'data']}
  ];
  for (const f of formats) {
   items.push({
    id: `export:${f.fmt}`,
    title: f.title,
    subtitle: f.subtitle,
    icon: '⬇',
    aliases: f.aliases,
    run: () => ctx.exportFormat(f.fmt)
   });
  }
 }
 return filterSubItems(items, query);
}

function buildShareSubItems(ctx, query = '') {
 const items = [];
 if (typeof ctx.copyShareUrl === 'function') {
  items.push({
   id: 'share-copy',
   title: 'Kopiera delningslänk',
   subtitle: ctx.getShareUrl?.() || 'Kopierar direktlänk till urklipp',
   icon: '🔗',
   aliases: ['copy', 'kopiera', 'link', 'lank'],
   run: () => ctx.copyShareUrl()
  });
 }
 if (typeof ctx.openShareModal === 'function') {
  items.push({
   id: 'share-modal',
   title: 'Öppna delningsinställningar',
   subtitle: 'Hantera behörighet, grupper och länkar',
   icon: '👥',
   aliases: ['settings', 'installningar', 'modal', 'behorighet'],
   run: () => ctx.openShareModal()
  });
 }
 if (typeof ctx.openQr === 'function') {
  items.push({
   id: 'share-qr',
   title: 'Visa QR-kod',
   subtitle: 'Dela snabbt via mobilkamera',
   icon: '📱',
   aliases: ['qr', 'kod'],
   run: () => ctx.openQr()
  });
 }
 if (typeof ctx.setAccess === 'function' && ctx.isAdmin?.()) {
  const mode = ctx.getAccess?.()?.mode || 'public';
  const modes = [
   {id: 'private', icon: '🔒', title: 'Gör Privat', subtitle: 'Endast du ser detta dokument', aliases: ['privat', 'private', 'lock']},
   {id: 'invite', icon: '👥', title: 'Gör Inbjudna', subtitle: 'Dela med utvalda kollegor eller grupper', aliases: ['inbjudna', 'invite']},
   {id: 'public', icon: '🟢', title: 'Gör Publik · LIVE', subtitle: 'Alla med länk eller QR-kod kan gå med', aliases: ['publik', 'public', 'live']}
  ];
  for (const m of modes) {
   items.push({
    id: `access:${m.id}`,
    title: m.title,
    subtitle: m.subtitle,
    icon: m.icon,
    badge: mode === m.id ? 'Aktiv' : '',
    active: mode === m.id,
    aliases: m.aliases,
    run: () => ctx.setAccess({mode: m.id})
   });
  }
 }
 return filterSubItems(items, query);
}

function findMatchingSubItem(items, arg) {
 const q = foldSv(arg);
 if (!q || !Array.isArray(items) || !items.length) return null;
 const exact = items.find(it => {
  const id = foldSv(it.id);
  const title = foldSv(it.title);
  const aliases = (it.aliases || []).map(foldSv);
  return id === q || title === q || aliases.includes(q);
 });
 if (exact) return exact;
 const partial = filterSubItems(items, arg);
 return partial.length === 1 ? partial[0] : null;
}

export const BUILTIN_MASTER_COMMANDS = Object.freeze([
 normalizeCommandDef({
  id: 'save',
  trigger: '/save',
  icon: '💾',
  label: 'Spara nu',
  category: 'Dokument',
  desc: 'Spara och synka alla ändringar direkt till servern',
  aliases: ['spara', 'flush', 'synka'],
  syntax: '/save',
  pinned: true,
  isAvailable: ctx => typeof ctx.save === 'function',
  run: async ctx => {
   const res = await ctx.save();
   if (res !== false) ctx.toast?.('Sparat ✓');
  }
 }),
 normalizeCommandDef({
  id: 'open',
  trigger: '/open',
  icon: '📂',
  label: 'Öppna / Byt dokument',
  category: 'Dokument',
  desc: 'Öppna ett annat dokument, en flik eller ett rum',
  aliases: ['oppna', 'öppna', 'byt', 'switch', 'doc', 'dokument', 'tab', 'flik'],
  syntax: '/open [sök]',
  pinned: true,
  isAvailable: ctx => typeof ctx.openDoc === 'function' || typeof ctx.openDocumentPicker === 'function',
  getSubItems: (ctx, args) => buildOpenSubItems(ctx, args),
  run: async (ctx, args) => {
   if (!args && typeof ctx.openDocumentPicker === 'function') {
    ctx.openDocumentPicker();
    return {openedModal: true};
   }
   if (!args) return {openSubView: true};
   const items = await buildOpenSubItems(ctx, args);
   const exact = items.find(it => foldSv(it.title) === foldSv(args) || foldSv(it.id) === foldSv(`open:${args}`));
   if (exact) return exact.run();
   if (items.length === 1) return items[0].run();
   return {openSubView: true};
  }
 }),
 normalizeCommandDef({
  id: 'qr',
  trigger: '/qr',
  icon: '📱',
  label: 'Visa QR-kod',
  category: 'Dela & Live',
  desc: 'Visa QR-kod, kortkod och direktlänk för deltagare',
  aliases: ['kod', 'skanna', 'join', 'bjudin'],
  syntax: '/qr',
  pinned: true,
  isAvailable: ctx => typeof ctx.openQr === 'function',
  run: ctx => ctx.openQr()
 }),
 normalizeCommandDef({
  id: 'live',
  trigger: '/live',
  icon: '⚡',
  label: 'Live & Presentation',
  category: 'Dela & Live',
  desc: 'Publikt live-läge, presentation, laserpekare, Live Stage eller QR',
  aliases: ['present', 'presentera', 'stage', 'publik', 'laser', 'rum'],
  syntax: '/live [on|off|present|laser|stage]',
  pinned: true,
  isAvailable: ctx =>
   (typeof ctx.setAccess === 'function' && Boolean(ctx.isAdmin?.())) ||
   (Array.isArray(ctx.getLiveActions?.()) && ctx.getLiveActions().length > 0) ||
   typeof ctx.openQr === 'function',
  getSubItems: (ctx, args) => buildLiveSubItems(ctx, args),
  run: async (ctx, args) => {
   const arg = foldSv(args);
   if (['on', 'publik', 'public', 'start'].includes(arg) && typeof ctx.setAccess === 'function' && ctx.isAdmin?.()) {
    await ctx.setAccess({mode: 'public'});
    return;
   }
   if (['off', 'stang', 'close', 'stop'].includes(arg) && typeof ctx.setAccess === 'function' && ctx.isAdmin?.()) {
    await ctx.setAccess({mode: 'invite'});
    return;
   }
   if (arg) {
    const items = buildLiveSubItems(ctx, '');
    const match = findMatchingSubItem(items, args);
    if (match) return match.run();
   }
   return {openSubView: true};
  }
 }),
 normalizeCommandDef({
  id: 'move',
  trigger: '/move',
  icon: '↗',
  label: 'Flytta / Skicka till…',
  category: 'Flytta & Export',
  desc: 'Skicka till annat Concept-verktyg, byt split-layout eller pop-out',
  aliases: ['flytta', 'skicka', 'send', 'transfer', 'split', 'panel', 'popout'],
  syntax: '/move [deck|board|notes|ark|popout]',
  pinned: true,
  isAvailable: ctx => (Array.isArray(ctx.getMoveActions?.()) && ctx.getMoveActions().length > 0) || typeof ctx.sendToTool === 'function',
  getSubItems: (ctx, args) => buildMoveSubItems(ctx, args),
  run: async (ctx, args) => {
   const items = buildMoveSubItems(ctx, '');
   if (args) {
    const match = findMatchingSubItem(items, args);
    if (match) return match.run();
   }
   return {openSubView: true};
  }
 }),
 normalizeCommandDef({
  id: 'export',
  trigger: '/export',
  icon: '📤',
  label: 'Exportera / Rapport',
  category: 'Flytta & Export',
  desc: 'Öppna rapportvy eller ladda ner som HTML/PDF, Markdown, CSV eller JSON',
  aliases: ['exportera', 'rapport', 'report', 'ladda', 'download', 'pdf', 'html', 'md', 'csv', 'json'],
  syntax: '/export [html|md|csv|json]',
  pinned: true,
  isAvailable: ctx => typeof ctx.openExport === 'function' || typeof ctx.exportFormat === 'function',
  getSubItems: (ctx, args) => buildExportSubItems(ctx, args),
  run: async (ctx, args) => {
   const rawArg = foldSv(args);
   const fmt = rawArg === 'markdown' ? 'md' : rawArg === 'pdf' ? 'html' : rawArg;
   if (['html', 'md', 'csv', 'json'].includes(fmt) && typeof ctx.exportFormat === 'function') {
    return ctx.exportFormat(fmt);
   }
   const items = buildExportSubItems(ctx, args);
   if (items.length === 1 && typeof ctx.openExport === 'function') {
    return ctx.openExport();
   }
   return {openSubView: true};
  }
 }),
 normalizeCommandDef({
  id: 'share',
  trigger: '/share',
  icon: '👥',
  label: 'Dela & Åtkomst',
  category: 'Dela & Live',
  desc: 'Kopiera länk, bjud in kollega eller ändra Privat/Inbjudna/Publik',
  aliases: ['dela', 'delning', 'access', 'atkomst', 'åtkomst', 'lank', 'länk', 'bjud', 'invite', 'privat', 'publik'],
  syntax: '/share [copy|private|invite|public|epost]',
  pinned: true,
  isAvailable: ctx =>
   typeof ctx.copyShareUrl === 'function' || typeof ctx.openShareModal === 'function' || (typeof ctx.setAccess === 'function' && Boolean(ctx.isAdmin?.())),
  getSubItems: (ctx, args) => buildShareSubItems(ctx, args),
  run: async (ctx, args) => {
   const arg = foldSv(args);
   if (['copy', 'kopiera', 'lank', 'link'].includes(arg) && typeof ctx.copyShareUrl === 'function') {
    return ctx.copyShareUrl();
   }
   if (args && args.includes('@') && typeof ctx.inviteEmail === 'function') {
    return ctx.inviteEmail(args.trim());
   }
   if (['private', 'privat', 'lock'].includes(arg) && typeof ctx.setAccess === 'function' && ctx.isAdmin?.()) {
    return ctx.setAccess({mode: 'private'});
   }
   if (['invite', 'inbjudna'].includes(arg) && typeof ctx.setAccess === 'function' && ctx.isAdmin?.()) {
    return ctx.setAccess({mode: 'invite'});
   }
   if (['public', 'publik', 'live'].includes(arg) && typeof ctx.setAccess === 'function' && ctx.isAdmin?.()) {
    return ctx.setAccess({mode: 'public'});
   }
   if (['modal', 'settings', 'installningar'].includes(arg) && typeof ctx.openShareModal === 'function') {
    return ctx.openShareModal();
   }
   return {openSubView: true};
  }
 }),
 normalizeCommandDef({
  id: 'new',
  trigger: '/new',
  icon: '✦',
  label: 'Nytt dokument',
  category: 'Skapa & Vy',
  desc: 'Skapa ett nytt dokument i valfritt Concept-verktyg',
  aliases: ['ny', 'nytt', 'skapa', 'create'],
  syntax: '/new [verktyg] [titel]',
  isAvailable: ctx => typeof ctx.newDoc === 'function',
  getSubItems: (ctx, args) => {
   const parts = String(args || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
   const firstTool = resolveToolToken(parts[0] || '');
   const customTitle = firstTool ? parts.slice(1).join(' ') : '';
   const items = ALL_TOOL_IDS.map(tool => ({
    id: `new:${tool}`,
    title: `Nytt ${toolFullName(tool)}`,
    subtitle: customTitle ? `Titel: ”${customTitle}”` : `Skapa nytt ${toolShortName(tool)}-dokument`,
    icon: '✦',
    aliases: [tool, toolShortName(tool)],
    run: () => ctx.newDoc({tool, title: customTitle})
   }));
   return firstTool ? items.filter(it => it.id === `new:${firstTool}`) : filterSubItems(items, args);
  },
  run: async (ctx, args) => {
   const parts = String(args || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
   if (parts.length) {
    const tool = resolveToolToken(parts[0]);
    if (tool) {
     return ctx.newDoc({tool, title: parts.slice(1).join(' ')});
    }
   }
   return {openSubView: true};
  }
 }),
 normalizeCommandDef({
  id: 'duplicate',
  trigger: '/duplicate',
  icon: '⧉',
  label: 'Duplicera som privat',
  category: 'Dokument',
  desc: 'Skapa en egen privat kopia av det aktuella dokumentet',
  aliases: ['dup', 'duplicera', 'kopiera', 'clone'],
  syntax: '/duplicate',
  isAvailable: ctx => typeof ctx.duplicateDoc === 'function',
  run: ctx => ctx.duplicateDoc()
 }),
 normalizeCommandDef({
  id: 'rename',
  trigger: '/rename',
  icon: '✎',
  label: 'Byt namn på dokument',
  category: 'Dokument',
  desc: 'Sätt ny titel direkt: /rename Ny titel',
  aliases: ['byt-namn', 'bytnamn', 'titel', 'title'],
  syntax: '/rename <ny titel>',
  isAvailable: ctx => typeof ctx.renameDoc === 'function' && Boolean(ctx.isAdmin?.()),
  run: (ctx, args) => {
   const nextTitle = String(args || '').trim();
   if (nextTitle) return ctx.renameDoc(nextTitle);
   return {nextQuery: '/rename '};
  }
 }),
 normalizeCommandDef({
  id: 'theme',
  trigger: '/theme',
  icon: '🎨',
  label: 'Byt tema',
  category: 'Skapa & Vy',
  desc: 'Växla färgtema direkt i hela arbetsytan',
  aliases: ['tema', 'utseende', 'farg', 'färg', 'dark', 'light'],
  syntax: '/theme [namn]',
  isAvailable: ctx => typeof ctx.setTheme === 'function',
  getSubItems: (ctx, args) => {
   const active = normalizeStudioThemeId(ctx.getTheme?.() || 'space');
   const items = listStudioThemes().map(t => ({
    id: `theme:${t.id}`,
    title: t.label,
    subtitle: t.description || t.id,
    icon: t.mode === 'light' ? '☀' : '🌌',
    badge: t.id === active ? 'Aktiv' : '',
    active: t.id === active,
    aliases: [t.id, t.shortLabel, t.mode],
    run: () => ctx.setTheme(t.id)
   }));
   return filterSubItems(items, args);
  },
  run: (ctx, args) => {
   if (args) {
    const q = foldSv(args);
    const match = listStudioThemes().find(t => foldSv(t.id) === q || foldSv(t.label) === q || foldSv(t.shortLabel) === q);
    if (match) return ctx.setTheme(match.id);
    const normalized = normalizeStudioThemeId(q);
    if (
     listStudioThemes().some(t => t.id === normalized) &&
     ['space', 'ocean', 'consid', 'christmas', 'simple', 'dark', 'light', 'water', 'aurora', 'sky'].includes(q)
    ) {
     return ctx.setTheme(normalized);
    }
   }
   return {openSubView: true};
  }
 }),
 normalizeCommandDef({
  id: 'find',
  trigger: '/find',
  icon: '🔍',
  label: 'Sök & filtrera i dokumentet',
  category: 'Skapa & Vy',
  desc: 'Öppna dokumentets lokala sök- och filterrad (Ctrl+F)',
  aliases: ['sok', 'sök', 'filter', 'filtrera'],
  syntax: '/find',
  isAvailable: ctx => typeof ctx.openSearch === 'function',
  run: ctx => ctx.openSearch()
 }),
 normalizeCommandDef({
  id: 'ai',
  trigger: '/ai',
  icon: '✦',
  label: 'Concept AI',
  category: 'Skapa & Vy',
  desc: 'Öppna AI-kommandoraden för planerade ändringar (Ctrl+J)',
  aliases: ['assistant', 'prompt', 'generera'],
  syntax: '/ai',
  isAvailable: ctx => typeof ctx.openAi === 'function',
  run: ctx => ctx.openAi()
 }),
 normalizeCommandDef({
  id: 'mitt',
  trigger: '/mitt',
  icon: '📥',
  label: 'Mitt · Inkorg & uppgifter',
  category: 'Skapa & Vy',
  desc: 'Visa dina taggningar, uppgifter och olästa notiser',
  aliases: ['inbox', 'inkorg', 'uppgifter', 'todos', 'mentions'],
  syntax: '/mitt',
  isAvailable: ctx => typeof ctx.openInbox === 'function',
  run: ctx => ctx.openInbox()
 }),
 normalizeCommandDef({
  id: 'undo',
  trigger: '/undo',
  icon: '↶',
  label: 'Ångra',
  category: 'Redigera',
  desc: 'Ångra senaste ändringen (Ctrl+Z)',
  aliases: ['angra', 'ångra'],
  syntax: '/undo',
  isAvailable: ctx => typeof ctx.undo === 'function',
  run: ctx => ctx.undo()
 }),
 normalizeCommandDef({
  id: 'redo',
  trigger: '/redo',
  icon: '↷',
  label: 'Gör om',
  category: 'Redigera',
  desc: 'Gör om senast ångrade ändring (Ctrl+Y)',
  aliases: ['gor-om', 'gör-om'],
  syntax: '/redo',
  isAvailable: ctx => typeof ctx.redo === 'function',
  run: ctx => ctx.redo()
 }),
 normalizeCommandDef({
  id: 'history',
  trigger: '/history',
  icon: '🕘',
  label: 'Versionshistorik',
  category: 'Dokument',
  desc: 'Visa sparade versioner och tidslinje',
  aliases: ['historik', 'versioner', 'versions'],
  syntax: '/history',
  isAvailable: ctx => typeof ctx.openHistory === 'function',
  run: ctx => ctx.openHistory()
 }),
 normalizeCommandDef({
  id: 'about',
  trigger: '/about',
  icon: 'ℹ',
  label: 'Om nuvarande dokument',
  category: 'Dokument',
  desc: 'Visa statistik, ordantal, sparningstid och metadata för aktuellt dokument',
  aliases: ['om', 'info', 'detaljer', 'statistik', 'stats', 'ord', 'words', 'metadata'],
  syntax: '/about',
  isAvailable: ctx => typeof ctx.openAbout === 'function',
  run: ctx => ctx.openAbout()
 }),
 normalizeCommandDef({
  id: 'revisions',
  trigger: '/revisions',
  icon: '🕒',
  label: 'Revisioner & historik',
  category: 'Dokument',
  desc: 'Visa alla sparade revisioner, ögonblicksbilder och ändringshistorik',
  aliases: ['revision', 'historik', 'history', 'versioner', 'versions', 'snapshots', 'tidslinje'],
  syntax: '/revisions',
  isAvailable: ctx => typeof ctx.openRevisions === 'function',
  run: ctx => ctx.openRevisions()
 }),
 normalizeCommandDef({
  id: 'clipboard',
  trigger: '/clipboard',
  icon: '📋',
  label: 'Urklippshistorik',
  category: 'Redigera',
  desc: 'Visa och klistra in från Concept-urklippshistoriken (Ctrl+Alt+V)',
  aliases: ['urklipp', 'clip', 'cliphistory', 'kopierat', 'paste', 'klistra'],
  syntax: '/clipboard',
  isAvailable: ctx => typeof ctx.openClipboard === 'function' || Boolean(globalThis.document),
  run: ctx => ctx.openClipboard?.()
 }),
 normalizeCommandDef({
  id: 'shortcuts',
  trigger: '/hjälp',
  icon: '⌨',
  label: 'Hjälp, kommandon & kortkommandon (?)',
  category: 'Skapa & Vy',
  desc: 'Sökbar hjälpguide med /-kommandon, @-referenser, formler och kortkommandon',
  aliases: ['?', 'hjälp', 'hjalp', 'help', 'genvägar', 'genvagar', 'kortkommandon', 'shortcuts'],
  syntax: '/hjälp',
  action: 'open-shortcuts',
  run: ctx => {
   if (typeof ctx.openShortcuts === 'function') return ctx.openShortcuts();
   if (typeof ctx.hostEl?.openShortcutsModal === 'function') return ctx.hostEl.openShortcutsModal();
   if (typeof ctx.hostEl?.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    const ev = new CustomEvent('concept-command-action', {
     bubbles: true,
     composed: true,
     cancelable: true,
     detail: {action: 'open-shortcuts', commandId: 'shortcuts'}
    });
    if (!ctx.hostEl.dispatchEvent(ev)) return;
   }
   const mountEl = ctx.hostEl?.modalHostEl || ctx.hostEl?.shell || ctx.hostEl?.root || globalThis.document?.body || null;
   if (mountEl) return openShortcutsModal(mountEl, {tool: ctx.tool || 'deck'});
  }
 }),
 normalizeCommandDef({
  id: 'insert',
  trigger: '/insert',
  icon: '＋',
  label: 'Infoga innehåll (Magic Finder)',
  category: 'Redigera',
  desc: 'Växla till Magic Finder för att infoga sidor, filer, bilder och datakällor',
  aliases: ['infoga', 'finder', 'magic'],
  syntax: '/insert',
  isAvailable: ctx => Boolean(ctx.hasFinder),
  run: () => ({switchMode: 'insert', nextQuery: ''})
 }),
 normalizeCommandDef({
  id: 'widgets',
  trigger: '/widgets',
  icon: '⚡',
  label: 'Infoga Live-Widget (katalog)',
  category: 'Skapa & Vy',
  desc: 'Sökbar svensk katalog med 22 interaktiva arbetsflödes-widgets',
  aliases: ['widget', 'live-widget', 'infoga-widget'],
  syntax: '/widgets [namn]',
  getSubItems: (ctx, args) =>
   filterSubItems(
    buildSlashWidgetCatalog().map(w => ({
     id: `widget:${w.trigger.slice(1)}`,
     title: w.label,
     subtitle: w.detail,
     icon: w.icon,
     badge: w.category,
     aliases: w.aliases,
     run: () => {
      const tok = w.createInsertText();
      if (typeof ctx.insertWidget === 'function') return ctx.insertWidget(tok, w);
      if (typeof ctx.hostEl?.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
       ctx.hostEl.dispatchEvent(new CustomEvent('concept-widget-insert', {bubbles: true, composed: true, detail: {token: tok, widget: w}}));
      }
      return {inserted: tok};
     }
    })),
    args
   ),
  run: () => ({openSubView: true})
 })
]);

/** Slår ihop inbyggda, globala och kontext-specifika kommandon och filtrerar på tillgänglighet. */
export function resolveAvailableCommands(ctx = {}) {
 const merged = new Map();
 for (const cmd of BUILTIN_MASTER_COMMANDS) {
  merged.set(cmd.id, cmd);
 }
 for (const cmd of globalCommandRegistry.values()) {
  merged.set(cmd.id, cmd);
 }
 for (const raw of Array.isArray(ctx.extraCommands) ? ctx.extraCommands : []) {
  try {
   const norm = normalizeCommandDef(raw);
   merged.set(norm.id, norm);
  } catch {
   // Ignorera ogiltiga tilläggskommandon från externa värdar
  }
 }
 const out = [];
 for (const cmd of merged.values()) {
  if (typeof cmd.isAvailable === 'function') {
   try {
    if (!cmd.isAvailable(ctx)) continue;
   } catch {
    continue;
   }
  }
  out.push(cmd);
 }
 return out;
}

function scoreCommand(cmd, q, isSlash) {
 const triggerBody = foldSv(cmd.trigger.replace(/^\/+/, ''));
 const idFold = foldSv(cmd.id);
 const labelFold = foldSv(cmd.label);
 const descFold = foldSv(cmd.desc);
 const catFold = foldSv(cmd.category);
 const aliases = (cmd.aliases || []).map(foldSv).filter(Boolean);

 if (!q) {
  return cmd.pinned ? 1000 : 100;
 }

 if (triggerBody === q || idFold === q) return 1000;
 if (aliases.includes(q)) return 920;
 if (triggerBody.startsWith(q) || idFold.startsWith(q)) return 820;
 if (aliases.some(a => a.startsWith(q))) return 740;
 if (labelFold.startsWith(q)) return 660;
 if (triggerBody.includes(q) || idFold.includes(q)) return 580;
 if (aliases.some(a => a.includes(q))) return 520;
 if (labelFold.includes(q)) return 460;
 if (isSlash && (descFold.includes(q) || catFold.includes(q))) return 320;
 return 0;
}

/** Matchar och rangordnar masterkommandon mot rå query (stöder både `/...` och vanlig hybridsök). */
export function matchMasterCommands(commands, query = '', {slashOnly = false, limit = 50} = {}) {
 const parsed = parsePaletteInput(query);
 if (slashOnly && !parsed.isSlash) return [];
 const q = parsed.isSlash ? parsed.commandToken : foldSv(query);
 if (!parsed.isSlash && !q) return [];

 const scored = [];
 for (let idx = 0; idx < commands.length; idx++) {
  const cmd = commands[idx];
  const score = scoreCommand(cmd, q, parsed.isSlash);
  if (score > 0) {
   scored.push({cmd, score, idx});
  }
 }
 scored.sort((a, b) => b.score - a.score || (b.cmd.pinned ? 1 : 0) - (a.cmd.pinned ? 1 : 0) || a.idx - b.idx);
 return scored.slice(0, limit).map(s => s.cmd);
}

/** Filtrerar undermenyns objekt med svensk/engelsk diakritik-tolerant sökning. */
export function filterSubItems(items, query = '') {
 const list = Array.isArray(items) ? items : [];
 const q = foldSv(query);
 if (!q) return list;
 return list.filter(it => {
  const hay = foldSv([it.title, it.subtitle, it.badge, ...(Array.isArray(it.aliases) ? it.aliases : [])].filter(Boolean).join(' '));
  return hay.includes(q);
 });
}
