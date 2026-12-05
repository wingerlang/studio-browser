// Parsers & 2-vägskonverterare för Studio | Notes:
// CSV / JSON / Markdown-tabell <-> Tabellblock / Checklista / Studio-block

function nextId(prefix) {
 return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function splitCsvLine(line, delimiter = ',') {
 const out = [];
 let cur = '';
 let inQuotes = false;
 for (let i = 0; i < line.length; i++) {
  const ch = line[i];
  if (ch === '"') {
   if (inQuotes && line[i + 1] === '"') {
    cur += '"';
    i++;
   } else {
    inQuotes = !inQuotes;
   }
  } else if (ch === delimiter && !inQuotes) {
   out.push(cur.trim());
   cur = '';
  } else {
   cur += ch;
  }
 }
 out.push(cur.trim());
 return out;
}

export function parseCsvToTable(text) {
 const lines = String(text ?? '')
  .split(/\r?\n/)
  .map(l => l.trim())
  .filter(Boolean);
 if (lines.length === 0) return {headers: ['Kolumn 1'], rows: []};

 const first = lines[0];
 const semiCount = (first.match(/;/g) || []).length;
 const tabCount = (first.match(/\t/g) || []).length;
 const commaCount = (first.match(/,/g) || []).length;
 const delimiter = tabCount >= semiCount && tabCount >= commaCount && tabCount > 0 ? '\t' : semiCount > commaCount ? ';' : ',';

 const parsed = lines.map(l => splitCsvLine(l, delimiter));
 const headers = parsed[0].map((h, i) => h || `Kolumn ${i + 1}`);
 const rows = parsed.slice(1).map(r => headers.map((_, i) => String(r[i] ?? '')));
 return {headers, rows};
}

export function parseJsonToTable(text) {
 const data = typeof text === 'string' ? JSON.parse(text) : text;
 if (!Array.isArray(data) || data.length === 0) {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
   return {
    headers: ['Nyckel', 'Värde'],
    rows: Object.entries(data).map(([k, v]) => [String(k), typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')])
   };
  }
  return {headers: ['Värde'], rows: []};
 }
 if (Array.isArray(data[0])) {
  const headers = data[0].map((h, i) => String(h || `Kolumn ${i + 1}`));
  const rows = data.slice(1).map(r => headers.map((_, i) => String(r[i] ?? '')));
  return {headers, rows};
 }
 if (typeof data[0] === 'object' && data[0] !== null) {
  const keySet = new Set();
  for (const row of data) {
   if (row && typeof row === 'object') Object.keys(row).forEach(k => keySet.add(k));
  }
  const headers = [...keySet];
  const rows = data.map(row =>
   headers.map(h => {
    const v = row?.[h];
    return v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
   })
  );
  return {headers, rows};
 }
 return {headers: ['Värde'], rows: data.map(v => [String(v ?? '')])};
}

export function parseMarkdownTable(text) {
 const lines = String(text ?? '')
  .split(/\r?\n/)
  .map(l => l.trim())
  .filter(l => l.includes('|'));
 if (lines.length === 0) return null;

 const splitMdRow = line =>
  line
   .replace(/^\|/, '')
   .replace(/\|$/, '')
   .split('|')
   .map(c => c.trim());
 const headers = splitMdRow(lines[0]).map((h, i) => h || `Kolumn ${i + 1}`);
 const rows = [];
 for (let i = 1; i < lines.length; i++) {
  if (/^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i])) continue;
  const cells = splitMdRow(lines[i]);
  rows.push(headers.map((_, idx) => String(cells[idx] ?? '')));
 }
 return {headers, rows};
}

export function parseAnyDataToTable(text) {
 const raw = String(text ?? '').trim();
 if (!raw) return {headers: ['Kolumn 1', 'Kolumn 2'], rows: [['', '']]};

 // 1. JSON
 if (raw.startsWith('[') || raw.startsWith('{')) {
  try {
   return parseJsonToTable(raw);
  } catch {
   // fall through
  }
 }

 // 2. Markdown table
 if (raw.includes('|') && raw.split(/\r?\n/).filter(l => l.includes('|')).length >= 2) {
  const md = parseMarkdownTable(raw);
  if (md) return md;
 }

 // 3. Key: Value lines (when no obvious CSV header with >=2 commas/semicolons/tabs)
 const lines = raw
  .split(/\r?\n/)
  .map(l => l.trim())
  .filter(Boolean);
 if (lines.length >= 2 && lines.every(l => /^[^:]{1,40}:\s+.+$/.test(l))) {
  return {
   headers: ['Nyckel', 'Värde'],
   rows: lines.map(l => {
    const idx = l.indexOf(':');
    return [l.slice(0, idx).trim(), l.slice(idx + 1).trim()];
   })
  };
 }

 // 4. CSV / TSV / Semicolon
 return parseCsvToTable(raw);
}

export function tableToChecklistItems(headers = [], rows = []) {
 return (rows || [])
  .filter(r => r.some(c => String(c ?? '').trim() !== ''))
  .map(r => {
   const primary = String(r[0] ?? '').trim();
   const secondary = r
    .slice(1)
    .map(c => String(c ?? '').trim())
    .filter(Boolean)
    .join(' · ');
   return {
    id: nextId('chk'),
    text: secondary ? `${primary} (${secondary})` : primary,
    done: false,
    owner: headers.length >= 2 && /ägare|owner|ansvarig/i.test(headers[1]) ? String(r[1] ?? '').trim() : '',
    deadline: ''
   };
  });
}

export function parseChecklistText(raw) {
 const lines = String(raw ?? '')
  .split(/\r?\n/)
  .map(l => l.trim())
  .filter(Boolean);
 const out = [];
 for (const line of lines) {
  const md = line.match(/^[-*+]\s*\[([ xX])\]\s+(.+)$/);
  if (md) {
   out.push({id: nextId('chk'), text: md[2].trim(), done: md[1].toLowerCase() === 'x', owner: '', deadline: ''});
   continue;
  }
  const bullet = line.match(/^(?:[-*+•]|☑|☐|✓|✔|\d+[.)])\s+(.+)$/);
  if (bullet) {
   const done = /^(?:☑|✓|✔)\s+/.test(line);
   out.push({id: nextId('chk'), text: bullet[1].trim(), done, owner: '', deadline: ''});
   continue;
  }
  out.push({id: nextId('chk'), text: line, done: false, owner: '', deadline: ''});
 }
 return out;
}

export function looksLikeChecklist(raw) {
 const lines = String(raw ?? '')
  .split(/\r?\n/)
  .map(l => l.trim())
  .filter(Boolean);
 if (lines.length === 0) return false;
 const hits = lines.filter(l => /^(?:[-*+]\s*\[[ xX]\]|[-*+•☑☐✓✔]\s+)/.test(l)).length;
 return hits >= 1 && hits / lines.length >= 0.5;
}

export function checklistToTable(items = []) {
 return {
  headers: ['Uppgift', 'Status', 'Ägare'],
  rows: (items || []).map(it => [String(it.text ?? ''), it.done ? 'Klar' : 'Att göra', String(it.owner ?? '')])
 };
}

export function textToBlocks(text) {
 const lines = String(text ?? '').split(/\r?\n/);
 const blocks = [];
 let pendingChecklist = [];
 let pendingBullets = [];
 let pendingParagraph = [];

 const flushParagraph = () => {
  if (pendingParagraph.length > 0) {
   blocks.push({id: nextId('blk'), kind: 'paragraph', text: pendingParagraph.join('\n')});
   pendingParagraph = [];
  }
 };
 const flushChecklist = () => {
  if (pendingChecklist.length > 0) {
   blocks.push({id: nextId('blk'), kind: 'checklist', items: pendingChecklist});
   pendingChecklist = [];
  }
 };
 const flushBullets = () => {
  if (pendingBullets.length > 0) {
   blocks.push({id: nextId('blk'), kind: 'bullets', items: pendingBullets});
   pendingBullets = [];
  }
 };

 for (const raw of lines) {
  const line = raw.trimEnd();
  if (!line.trim()) {
   flushParagraph();
   flushChecklist();
   flushBullets();
   continue;
  }
  const imgTok = line.match(/^\[\[img:([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
  if (imgTok) {
   flushParagraph();
   flushChecklist();
   flushBullets();
   blocks.push({id: nextId('blk'), kind: 'image', imageUrl: imgTok[1].trim(), text: String(imgTok[2] || '').trim()});
   continue;
  }
  const mdImg = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
  if (mdImg) {
   flushParagraph();
   flushChecklist();
   flushBullets();
   blocks.push({id: nextId('blk'), kind: 'image', imageUrl: mdImg[2].trim(), text: String(mdImg[1] || '').trim()});
   continue;
  }
  const h1 = line.match(/^#\s+(.+)$/);
  if (h1) {
   flushParagraph();
   flushChecklist();
   flushBullets();
   blocks.push({id: nextId('blk'), kind: 'heading', level: 1, text: h1[1].trim()});
   continue;
  }
  const h2 = line.match(/^##+\s+(.+)$/);
  if (h2) {
   flushParagraph();
   flushChecklist();
   flushBullets();
   blocks.push({id: nextId('blk'), kind: 'heading', level: 2, text: h2[1].trim()});
   continue;
  }
  const chk = line.match(/^(?:[-*+]\s*)?\[([ xX]?)\]\s+(.+)$/);
  if (chk) {
   flushParagraph();
   flushBullets();
   pendingChecklist.push({id: nextId('chk'), text: chk[2].trim(), done: chk[1].toLowerCase() === 'x', owner: '', deadline: ''});
   continue;
  }
  const plusChk = line.match(/^\+\s+(.+)$/);
  if (plusChk) {
   flushParagraph();
   flushBullets();
   pendingChecklist.push({id: nextId('chk'), text: plusChk[1].trim(), done: false, owner: '', deadline: ''});
   continue;
  }
  const starBullet = line.match(/^\*\s+(.+)$/);
  if (starBullet) {
   flushParagraph();
   flushChecklist();
   pendingBullets.push({id: nextId('bul'), text: starBullet[1].trim()});
   continue;
  }
  flushChecklist();
  flushBullets();
  pendingParagraph.push(line);
 }
 flushParagraph();
 flushChecklist();
 flushBullets();
 return blocks.length > 0 ? blocks : [{id: nextId('blk'), kind: 'paragraph', text: ''}];
}

/**
 * Matchar + (checklista), * (punktlista) eller [ ]/[x] i början av ett textblock.
 * Matchar aldrig *kursiv* eller **fetstil** eftersom mellanslag krävs efter *.
 */
export function matchParagraphListShortcut(text, {suppressedTriggers = null, allowBareTrigger = false} = {}) {
 const raw = String(text ?? '');
 const isSuppressed = trigger => Boolean(suppressedTriggers && typeof suppressedTriggers.has === 'function' && suppressedTriggers.has(trigger));

 const plusMatch = raw.match(/^\+(?:\s+|\u00a0)(.*)$/);
 if (plusMatch) {
  if (isSuppressed('+')) return null;
  return {kind: 'checklist', text: plusMatch[1].trimStart(), done: false, trigger: '+'};
 }

 const starMatch = raw.match(/^\*(?:\s+|\u00a0)(.*)$/);
 if (starMatch) {
  if (isSuppressed('*')) return null;
  return {kind: 'bullets', text: starMatch[1].trimStart(), done: false, trigger: '*'};
 }

 const boxMatch = raw.match(/^((?:[-*+]\s*)?\[([ xX]?)\])(?:\s+|\u00a0)(.*)$/);
 if (boxMatch) {
  const trigger = boxMatch[1];
  if (isSuppressed(trigger)) return null;
  return {kind: 'checklist', text: boxMatch[3].trimStart(), done: boxMatch[2].toLowerCase() === 'x', trigger};
 }

 if (allowBareTrigger) {
  const trimmed = raw.trim();
  if (trimmed === '+' && !isSuppressed('+')) {
   return {kind: 'checklist', text: '', done: false, trigger: '+'};
  }
  if (trimmed === '*' && !isSuppressed('*')) {
   return {kind: 'bullets', text: '', done: false, trigger: '*'};
  }
 }

 return null;
}

/**
 * Avgör vad Backspace i en checklista eller punktlista ska göra:
 * - På den enda raden (tom eller vid markörposition 0): växla tillbaka till vanligt textblock
 *   (behåller '+' eller '*' om blocket precis auto-konverterades och fältet är tomt).
 * - På tom rad bland flera rader: ta bort raden och flytta fokus till föregående rad.
 * @param {{
 *  items?: Array<{ id?: string }>,
 *  itemId?: string | null,
 *  value?: string,
 *  selectionStart?: number,
 *  selectionEnd?: number,
 *  lastAutoConverted?: { pageId?: string, blockId?: string, itemId?: string, trigger?: string } | null,
 *  pageId?: string,
 *  blockId?: string
 * }} [opts]
 */
export function resolveListBackspaceAction({
 items = [],
 itemId,
 value = '',
 selectionStart = 0,
 selectionEnd = 0,
 lastAutoConverted = null,
 pageId = '',
 blockId = ''
} = {}) {
 const list = Array.isArray(items) ? items : [];
 const atStart = selectionStart === 0 && selectionEnd === 0;

 if (list.length <= 1 && (value === '' || atStart)) {
  const wasJustAutoConverted = Boolean(
   lastAutoConverted && lastAutoConverted.pageId === pageId && lastAutoConverted.blockId === blockId && lastAutoConverted.itemId === itemId
  );
  const trigger = wasJustAutoConverted ? String(lastAutoConverted.trigger || '') : '';
  const restoreTrigger = Boolean(wasJustAutoConverted && value === '' && trigger);
  return {
   action: 'revert-to-paragraph',
   text: restoreTrigger ? trigger : String(value ?? ''),
   suppressTrigger: restoreTrigger ? trigger : '',
   caretAtEnd: restoreTrigger
  };
 }

 if (list.length > 1 && value === '') {
  const idx = list.findIndex(it => it.id === itemId);
  const focusItemId = list[Math.max(0, idx - 1)]?.id || null;
  return {
   action: 'delete-item',
   focusItemId
  };
 }

 return {action: 'none'};
}
