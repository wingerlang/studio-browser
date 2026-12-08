// Rapportgenerator för Live-puls (ordmoln, staplar och skalsnitt).

import {escHtml} from '../core/sanitize.mjs';
import {computeChoiceStats, computePulseCheckinSummary, computeScaleStats, computeWordFrequencies} from './model.mjs';

const esc = escHtml;

export function buildPulseReport(state) {
 const blocks = [];
 let totalResponses = 0;
 for (const q of Object.values(state.questions ?? {})) {
  const qResps = (state.responses ?? []).filter(r => r.questionId === q.id);
  totalResponses += qResps.length;
  if (q.kind === 'wordcloud') {
   const top = computeWordFrequencies(state.responses, q.id).slice(0, 12);
   blocks.push(`**${q.prompt}**\n` + (top.length ? top.map(w => `- ${w.word} (${w.count})`).join('\n') : '_Inga svar ännu_'));
  } else if (q.kind === 'choice') {
   const stats = computeChoiceStats(q, state.responses);
   blocks.push(`**${q.prompt}**\n` + stats.map(c => `- ${c.label}: ${c.count} (${c.pct}%)`).join('\n'));
  } else if (q.kind === 'checkin') {
   const sum = computePulseCheckinSummary(state);
   blocks.push(`**${q.prompt}**\n- Incheckade: ${sum.checkinCount} st\n- Betyg: ${sum.averageRating} / ${sum.max} (${sum.ratingCount} st)`);
  } else {
   const st = computeScaleStats(state.responses, q.id, q.min, q.max);
   blocks.push(`**${q.prompt}**\n- Snitt: ${st.avg} / ${q.max} (${st.count} svar)`);
  }
 }
 const ci = computePulseCheckinSummary(state);
 if (ci.enabled && !Object.values(state.questions ?? {}).some(q => q.kind === 'checkin')) {
  blocks.push(`**Incheckning & betyg**\n- Incheckade: ${ci.checkinCount} st\n- Betyg: ${ci.averageRating} / ${ci.max} (${ci.ratingCount} st)`);
 }
 return {
  kind: 'pulse',
  id: state.id,
  title: state.title || 'Live-puls',
  itemCount: totalResponses,
  summary: `${Object.keys(state.questions ?? {}).length} frågor · ${totalResponses} svar`,
  markdown: blocks.join('\n\n')
 };
}

export function pulseToMarkdown(report) {
 return `# ${report.title}\n\n${report.summary}\n\n${report.markdown}`;
}

export function pulseToHtml(report) {
 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${esc(report.title)}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 16px;color:#18181b}pre{background:#f4f4f5;padding:16px;border-radius:8px;white-space:pre-wrap}</style></head><body><h1>${esc(report.title)}</h1><p>${esc(report.summary)}</p><pre>${esc(report.markdown)}</pre></body></html>`;
}
