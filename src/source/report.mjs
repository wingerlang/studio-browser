// Export och läs-vyer för Concept | Source (Markdown, HTML och CSV).

const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

const csvCell = s => {
 const txt = String(s ?? '').replace(/\r?\n/g, ' ');
 return /[",;\n]/.test(txt) ? `"${txt.replace(/"/g, '""')}"` : txt;
};

function objectFieldsSummary(o) {
 const f = o?.fields || {};
 if (o?.kind === 'kpi') {
  return [f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '', f.target ? `Mål: ${f.target}` : '', f.trend, f.period]
   .filter(Boolean)
   .join(' · ');
 }
 if (o?.kind === 'event') {
  return [f.date && `Datum: ${f.date}`, f.location && `Plats: ${f.location}`, f.owner].filter(Boolean).join(' · ');
 }
 if (o?.kind === 'person') {
  return [f.role, f.office, f.email].filter(Boolean).join(' · ');
 }
 return '';
}

export function sourceToMarkdown(state) {
 const objects = Object.values(state?.objects || {});
 const lines = [`# ${state?.title || 'Concept | Source'}`, '', `Totalt ${objects.length} objekt.`];
 for (const o of objects) {
  const meta = [o.kind, o.category, o.status, o.visibility].filter(Boolean).join(' · ');
  const fSum = objectFieldsSummary(o);
  lines.push(`\n## ${o.title}`);
  if (meta) lines.push(`_${meta}_`);
  if (fSum) lines.push(`**${fSum}**`);
  if (o.summary) lines.push(`\n${o.summary}`);
  if (o.body) lines.push(`\n${o.body}`);
  if (o.media?.length) {
   lines.push('');
   for (const m of o.media) lines.push(`- Fil: ${m.filename || m.blobId || m.url} (${m.url})`);
  }
 }
 return lines.join('\n');
}

export function sourceToCsv(state) {
 const header = ['id', 'kind', 'title', 'details', 'category', 'status', 'visibility', 'tags', 'summary', 'updatedAt'].join(',');
 const rows = Object.values(state?.objects || {}).map(o =>
  [
   csvCell(o.id),
   csvCell(o.kind),
   csvCell(o.title),
   csvCell(objectFieldsSummary(o)),
   csvCell(o.category),
   csvCell(o.status),
   csvCell(o.visibility),
   csvCell((o.tags || []).join(';')),
   csvCell(o.summary),
   csvCell(o.updatedAt ? new Date(o.updatedAt).toISOString() : '')
  ].join(',')
 );
 return [header, ...rows].join('\n');
}

export function sourceToHtml(state) {
 const objects = Object.values(state?.objects || {});
 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${escHtml(state?.title || 'Concept | Source')}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:960px;margin:40px auto;padding:0 20px;color:#0f172a;background:#f8fafc}
h1{font-size:28px;margin-bottom:6px}.meta{color:#475569;margin-bottom:24px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px;box-shadow:0 2px 8px rgba(15,23,42,.04)}
.card img{width:100%;height:160px;object-fit:cover;border-radius:8px;margin-bottom:10px}.badge{display:inline-block;font-size:11px;padding:2px 8px;border-radius:999px;background:#e2e8f0;margin-right:4px}.fields{font-weight:700;font-size:13px;color:#0284c7;margin:6px 0}</style></head>
<body><h1>${escHtml(state?.title || 'Concept | Source')}</h1><p class="meta">${objects.length} källobjekt</p>
<div class="grid">${objects
  .map(o => {
   const fSum = objectFieldsSummary(o);
   return `<article class="card">${o.media?.[0]?.url ? `<img src="${escHtml(o.media[0].url)}" alt="${escHtml(o.title)}">` : ''}
<h3>${escHtml(o.title)}</h3>
<div><span class="badge">${escHtml(o.kind)}</span>${o.category ? `<span class="badge">${escHtml(o.category)}</span>` : ''}<span class="badge">${escHtml(o.status)}</span></div>
${fSum ? `<div class="fields">${escHtml(fSum)}</div>` : ''}
${o.summary || o.body ? `<p>${escHtml(o.summary || o.body)}</p>` : ''}</article>`;
  })
  .join('')}</div></body></html>`;
}
