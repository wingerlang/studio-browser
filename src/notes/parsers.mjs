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

 for (const raw of lines) {
  const line = raw.trimEnd();
  if (!line.trim()) {
   flushParagraph();
   flushChecklist();
   continue;
  }
  const h1 = line.match(/^#\s+(.+)$/);
  if (h1) {
   flushParagraph();
   flushChecklist();
   blocks.push({id: nextId('blk'), kind: 'heading', level: 1, text: h1[1].trim()});
   continue;
  }
  const h2 = line.match(/^##+\s+(.+)$/);
  if (h2) {
   flushParagraph();
   flushChecklist();
   blocks.push({id: nextId('blk'), kind: 'heading', level: 2, text: h2[1].trim()});
   continue;
  }
  const chk = line.match(/^[-*]\s*\[([ xX])\]\s+(.+)$/);
  if (chk) {
   flushParagraph();
   pendingChecklist.push({id: nextId('chk'), text: chk[2].trim(), done: chk[1].toLowerCase() === 'x', owner: '', deadline: ''});
   continue;
  }
  flushChecklist();
  pendingParagraph.push(line);
 }
 flushParagraph();
 flushChecklist();
 return blocks.length > 0 ? blocks : [{id: nextId('blk'), kind: 'paragraph', text: ''}];
}
