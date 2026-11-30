// Magnetsortering: grupperar lappar efter innehåll utan AI-tjänst.
// TF-IDF på enkla svenska/engelska stammar + agglomerativ klustring med medellänkning.
// Deterministiskt: samma lappar ger alltid samma grupper och etiketter.

const STOP = new Set(
 `och att det som en på är av för med till den har de inte om ett han men var jag sig från vi så kan man när år säger hon under också efter eller nu sin där vid mot ska skulle kommer ut får finns vara bara sedan
 hade alla andra mycket än detta in dem hur många även vad över två här ju utan ha vill blir dag mellan sina kunna både någon något några allt mer mest mig dig oss er hans hennes deras vår våra din dina min mina
 the a an and or of to in on for with is are be was were it this that as at by from not we you they i our your their have has do does can should would will more less very just so if then than also about`
  .split(/\s+/)
  .filter(Boolean)
);

const SUFFIXES = [
 'arnas',
 'ernas',
 'ornas',
 'arna',
 'erna',
 'orna',
 'ande',
 'ende',
 'ning',
 'heten',
 'het',
 'are',
 'ast',
 'ing',
 'ers',
 'ar',
 'er',
 'or',
 'en',
 'et',
 'na',
 'es',
 's',
 'a',
 'e'
];

export function stem(word) {
 let w = word;
 for (const suf of SUFFIXES) {
  if (w.length - suf.length >= 4 && w.endsWith(suf)) {
   w = w.slice(0, -suf.length);
   break;
  }
 }
 return w.slice(0, 5);
}

export function tokenize(text) {
 return String(text)
  .toLowerCase()
  .normalize('NFC')
  .split(/[^\p{L}\p{N}]+/u)
  .filter(w => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
}

/**
 * @param {{id: string, text: string}[]} notes
 * @param {{threshold?: number}} [options]
 * @returns {{label: string, keywords: string[], noteIds: string[]}[]}
 */
export function clusterNotes(notes, {threshold = 0.1} = {}) {
 const docs = notes
  .map(n => {
   const words = tokenize(n.text);
   const tf = new Map();
   const surface = new Map();
   for (const w of words) {
    const s = stem(w);
    tf.set(s, (tf.get(s) ?? 0) + 1);
    if (!surface.has(s) || w.length < surface.get(s).length) surface.set(s, w);
   }
   return {id: n.id, tf, surface};
  })
  .sort((a, b) => (a.id < b.id ? -1 : 1));
 const df = new Map();
 for (const d of docs) for (const s of d.tf.keys()) df.set(s, (df.get(s) ?? 0) + 1);
 const N = Math.max(docs.length, 1);
 const vectors = docs.map(d => {
  const v = new Map();
  let norm = 0;
  for (const [s, c] of d.tf) {
   const w = (1 + Math.log(c)) * Math.log(1 + N / df.get(s));
   v.set(s, w);
   norm += w * w;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [s, w] of v) v.set(s, w / norm);
  return v;
 });
 const cos = (a, b) => {
  let sum = 0;
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const [s, w] of small) {
   const o = big.get(s);
   if (o) sum += w * o;
  }
  return sum;
 };
 const sim = docs.map((_, i) => docs.map((__, j) => (i === j ? 1 : cos(vectors[i], vectors[j]))));
 /** @type {number[][]} */
 let groups = docs.map((_, i) => [i]);
 // Medellänkning: slå ihop det mest lika paret tills ingen likhet når tröskeln.
 for (;;) {
  let best = -1;
  let bi = -1;
  let bj = -1;
  for (let i = 0; i < groups.length; i++) {
   for (let j = i + 1; j < groups.length; j++) {
    let total = 0;
    for (const a of groups[i]) for (const b of groups[j]) total += sim[a][b];
    const avg = total / (groups[i].length * groups[j].length);
    if (avg > best) {
     best = avg;
     bi = i;
     bj = j;
    }
   }
  }
  if (best < threshold || bi < 0) break;
  groups[bi] = [...groups[bi], ...groups[bj]];
  groups = groups.filter((_, k) => k !== bj);
 }
 const singles = groups.filter(g => g.length === 1).flat();
 const clusters = groups
  .filter(g => g.length > 1)
  .map(g => {
   const weight = new Map();
   const surface = new Map();
   for (const i of g) {
    for (const [s, w] of vectors[i]) weight.set(s, (weight.get(s) ?? 0) + w);
    for (const [s, word] of docs[i].surface) if (!surface.has(s)) surface.set(s, word);
   }
   // Ord som flera lappar delar beskriver gruppen bäst; övriga ord fyller bara på.
   const shared = s => g.filter(i => docs[i].tf.has(s)).length;
   const keywords = [...weight.entries()]
    .sort((a, b) => shared(b[0]) - shared(a[0]) || b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .filter(([s], i) => shared(s) > 1 || i < 2)
    .slice(0, 4)
    .map(([s]) => surface.get(s));
   const labelWords = keywords.filter((_, i) => i === 0 || shared(stem(keywords[i])) > 1);
   const label = labelWords.length ? labelWords.slice(0, 2).map(capitalize).join(' & ') : 'Grupp';
   return {label, keywords, noteIds: g.map(i => docs[i].id)};
  })
  .sort((a, b) => b.noteIds.length - a.noteIds.length || (a.label < b.label ? -1 : 1));
 if (singles.length) clusters.push({label: 'Övrigt', keywords: [], noteIds: singles.map(i => docs[i].id)});
 return clusters;
}

function capitalize(word) {
 return word ? word[0].toUpperCase() + word.slice(1) : word;
}

/**
 * Räkna fram positioner för grupperna: varje grupp blir ett kompakt rutnät, grupperna
 * läggs ut i rader inom en bredd. Returnerar flyttar och klusterrubriker.
 * @param {{id: string, w: number, h: number}[]} notes
 * @param {{label: string, keywords: string[], noteIds: string[]}[]} clusters
 * @param {{x: number, y: number, width: number}} area
 */
export function layoutClusters(notes, clusters, area) {
 const byId = new Map(notes.map(n => [n.id, n]));
 const gap = 24;
 const headerH = 56;
 const moves = [];
 const placed = [];
 let cx = area.x;
 let cy = area.y;
 let rowH = 0;
 clusters.forEach((c, index) => {
  const items = c.noteIds.map(id => byId.get(id)).filter(Boolean);
  if (!items.length) return;
  const cellW = Math.max(...items.map(n => n.w)) + 16;
  const cellH = Math.max(...items.map(n => n.h)) + 16;
  const cols = Math.max(1, Math.min(items.length, Math.ceil(Math.sqrt(items.length)), Math.floor(area.width / cellW) || 1));
  const rows = Math.ceil(items.length / cols);
  const w = cols * cellW;
  const h = headerH + rows * cellH;
  if (cx > area.x && cx + w > area.x + area.width) {
   cx = area.x;
   cy += rowH + gap * 2;
   rowH = 0;
  }
  const id = `c${index + 1}`;
  items.forEach((n, i) => {
   moves.push({id: n.id, x: cx + (i % cols) * cellW, y: cy + headerH + Math.floor(i / cols) * cellH, cluster: id});
  });
  placed.push({id, label: c.label, keywords: c.keywords, x: cx, y: cy, w, h, noteIds: items.map(n => n.id)});
  cx += w + gap * 2;
  rowH = Math.max(rowH, h);
 });
 return {moves, clusters: placed, height: cy + rowH - area.y};
}
