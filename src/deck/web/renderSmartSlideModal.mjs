// Modern, tema-anpassad Smart Slide-väljare med förhandsvisningsminiatyrer och kategorifilter (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {suiteName} from '../../suite/tokens.mjs';

const esc = escHtml;

export const SMART_SLIDE_CATEGORIES = Object.freeze([
 {id: 'all', label: 'Alla'},
 {id: 'magic', label: 'Magi & Grafer'},
 {id: 'live', label: 'Levande data'},
 {id: 'audience', label: 'Publik & Event'},
 {id: 'classic', label: 'Klassiska'}
]);

function previewSvg(kind) {
 switch (kind) {
  case 'chart-bar':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <line x1="12" y1="56" x2="108" y2="56" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.5"/>
    <rect x="18" y="34" width="14" height="22" rx="2" fill="var(--stage-accent)" opacity="0.72"/>
    <rect x="38" y="22" width="14" height="34" rx="2" fill="var(--stage-accent)" opacity="0.9"/>
    <rect x="58" y="14" width="14" height="42" rx="2" fill="var(--stage-accent-2, var(--stage-accent))"/>
    <rect x="78" y="26" width="14" height="30" rx="2" fill="var(--stage-accent)" opacity="0.82"/>
    <rect x="98" y="18" width="10" height="38" rx="2" fill="var(--stage-accent-2, var(--stage-accent))" opacity="0.85"/>
   </svg>`;
  case 'chart-line':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <path d="M12 52 L34 38 L56 42 L78 22 L106 14 L106 58 L12 58 Z" fill="var(--stage-accent)" opacity="0.18"/>
    <path d="M12 52 L34 38 L56 42 L78 22 L106 14" fill="none" stroke="var(--stage-accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="34" cy="38" r="3" fill="var(--stage-accent)"/>
    <circle cx="78" cy="22" r="3" fill="var(--stage-accent)"/>
    <circle cx="106" cy="14" r="3.5" fill="var(--stage-accent-2, var(--stage-accent))"/>
   </svg>`;
  case 'chart-donut':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <circle cx="42" cy="34" r="20" fill="none" stroke="currentColor" stroke-opacity="0.14" stroke-width="9"/>
    <circle cx="42" cy="34" r="20" fill="none" stroke="var(--stage-accent)" stroke-width="9" stroke-dasharray="68 126" transform="rotate(-90 42 34)"/>
    <circle cx="42" cy="34" r="20" fill="none" stroke="var(--stage-accent-2, var(--stage-accent))" stroke-width="9" stroke-dasharray="38 126" stroke-dashoffset="-70" transform="rotate(-90 42 34)"/>
    <rect x="74" y="20" width="32" height="5" rx="2" fill="currentColor" opacity="0.5"/>
    <rect x="74" y="31" width="26" height="5" rx="2" fill="currentColor" opacity="0.35"/>
    <rect x="74" y="42" width="30" height="5" rx="2" fill="currentColor" opacity="0.25"/>
   </svg>`;
  case 'chart-radial':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <circle cx="30" cy="34" r="15" fill="none" stroke="currentColor" stroke-opacity="0.15" stroke-width="5"/>
    <circle cx="30" cy="34" r="15" fill="none" stroke="var(--stage-accent)" stroke-width="5" stroke-dasharray="76 95" stroke-linecap="round" transform="rotate(-90 30 34)"/>
    <circle cx="64" cy="34" r="15" fill="none" stroke="currentColor" stroke-opacity="0.15" stroke-width="5"/>
    <circle cx="64" cy="34" r="15" fill="none" stroke="var(--stage-accent-2, var(--stage-accent))" stroke-width="5" stroke-dasharray="62 95" stroke-linecap="round" transform="rotate(-90 64 34)"/>
    <circle cx="98" cy="34" r="15" fill="none" stroke="currentColor" stroke-opacity="0.15" stroke-width="5"/>
    <circle cx="98" cy="34" r="15" fill="none" stroke="var(--stage-accent)" stroke-width="5" stroke-dasharray="84 95" stroke-linecap="round" transform="rotate(-90 98 34)"/>
   </svg>`;
  case 'kpi-digest':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="10" y="14" width="30" height="36" rx="4" fill="currentColor" fill-opacity="0.08" stroke="var(--stage-accent)" stroke-width="1.2"/>
    <rect x="45" y="14" width="30" height="36" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-opacity="0.22"/>
    <rect x="80" y="14" width="30" height="36" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-opacity="0.22"/>
    <rect x="15" y="22" width="18" height="7" rx="2" fill="var(--stage-accent)"/>
    <rect x="50" y="22" width="18" height="7" rx="2" fill="currentColor" opacity="0.65"/>
    <rect x="85" y="22" width="18" height="7" rx="2" fill="currentColor" opacity="0.65"/>
   </svg>`;
  case 'upcoming':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="12" y="12" width="96" height="12" rx="3" fill="currentColor" fill-opacity="0.1"/>
    <rect x="12" y="12" width="4" height="12" rx="1" fill="var(--stage-accent)"/>
    <rect x="12" y="29" width="96" height="12" rx="3" fill="currentColor" fill-opacity="0.1"/>
    <rect x="12" y="29" width="4" height="12" rx="1" fill="var(--stage-accent-2, var(--stage-accent))"/>
    <rect x="12" y="46" width="96" height="12" rx="3" fill="currentColor" fill-opacity="0.1"/>
    <rect x="12" y="46" width="4" height="12" rx="1" fill="var(--stage-accent)"/>
   </svg>`;
  case 'toc':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <circle cx="20" cy="18" r="5" fill="var(--stage-accent)" opacity="0.85"/>
    <rect x="30" y="15" width="70" height="6" rx="2" fill="currentColor" opacity="0.55"/>
    <circle cx="20" cy="34" r="5" fill="var(--stage-accent)" opacity="0.5"/>
    <rect x="30" y="31" width="60" height="6" rx="2" fill="currentColor" opacity="0.4"/>
    <circle cx="20" cy="50" r="5" fill="var(--stage-accent)" opacity="0.35"/>
    <rect x="30" y="47" width="66" height="6" rx="2" fill="currentColor" opacity="0.3"/>
   </svg>`;
  case 'source-view':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="12" y="12" width="44" height="20" rx="4" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-opacity="0.22"/>
    <rect x="64" y="12" width="44" height="20" rx="4" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-opacity="0.22"/>
    <rect x="12" y="38" width="44" height="20" rx="4" fill="currentColor" fill-opacity="0.1" stroke="var(--stage-accent)" stroke-opacity="0.55"/>
    <rect x="64" y="38" width="44" height="20" rx="4" fill="currentColor" fill-opacity="0.1" stroke="currentColor" stroke-opacity="0.22"/>
   </svg>`;
  case 'embed':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="12" y="12" width="96" height="44" rx="6" fill="currentColor" fill-opacity="0.06" stroke="var(--stage-accent)" stroke-dasharray="4 3"/>
    <circle cx="60" cy="34" r="10" fill="var(--stage-accent)" opacity="0.25"/>
    <circle cx="60" cy="34" r="4" fill="var(--stage-accent)"/>
   </svg>`;
  case 'qa-live':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="12" y="14" width="32" height="32" rx="4" fill="currentColor" fill-opacity="0.14" stroke="var(--stage-accent)"/>
    <rect x="18" y="20" width="8" height="8" fill="currentColor" opacity="0.7"/>
    <rect x="30" y="20" width="8" height="8" fill="currentColor" opacity="0.7"/>
    <rect x="18" y="32" width="8" height="8" fill="currentColor" opacity="0.7"/>
    <rect x="52" y="16" width="56" height="12" rx="3" fill="currentColor" fill-opacity="0.1"/>
    <rect x="52" y="33" width="56" height="12" rx="3" fill="currentColor" fill-opacity="0.1"/>
   </svg>`;
  case 'spotlight':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="12" y="12" width="38" height="10" rx="5" fill="var(--stage-accent)" opacity="0.45"/>
    <rect x="12" y="28" width="44" height="26" rx="4" fill="currentColor" fill-opacity="0.1"/>
    <rect x="62" y="28" width="46" height="26" rx="4" fill="currentColor" fill-opacity="0.1" stroke="var(--stage-accent)" stroke-opacity="0.45"/>
   </svg>`;
  case 'split':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="12" y="12" width="45" height="44" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-opacity="0.22"/>
    <rect x="63" y="12" width="45" height="44" rx="4" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-opacity="0.22"/>
    <rect x="18" y="19" width="24" height="5" rx="2" fill="var(--stage-accent)"/>
    <rect x="69" y="19" width="24" height="5" rx="2" fill="var(--stage-accent-2, var(--stage-accent))"/>
   </svg>`;
  case 'quote':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="16" y="16" width="4" height="36" rx="2" fill="var(--stage-accent)"/>
    <rect x="28" y="22" width="74" height="7" rx="2" fill="currentColor" opacity="0.62"/>
    <rect x="28" y="34" width="56" height="7" rx="2" fill="currentColor" opacity="0.42"/>
    <rect x="28" y="47" width="28" height="4" rx="2" fill="var(--stage-accent)" opacity="0.7"/>
   </svg>`;
  case 'title':
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="26" y="22" width="68" height="9" rx="3" fill="currentColor" opacity="0.7"/>
    <rect x="38" y="37" width="44" height="5" rx="2" fill="var(--stage-accent)" opacity="0.8"/>
   </svg>`;
  default:
   return `<svg viewBox="0 0 120 68" aria-hidden="true">
    <rect x="14" y="14" width="58" height="7" rx="2" fill="currentColor" opacity="0.72"/>
    <circle cx="18" cy="31" r="2.5" fill="var(--stage-accent)"/>
    <rect x="26" y="28.5" width="72" height="5" rx="2" fill="currentColor" opacity="0.42"/>
    <circle cx="18" cy="43" r="2.5" fill="var(--stage-accent)"/>
    <rect x="26" y="40.5" width="60" height="5" rx="2" fill="currentColor" opacity="0.35"/>
    <circle cx="18" cy="55" r="2.5" fill="var(--stage-accent)"/>
    <rect x="26" y="52.5" width="66" height="5" rx="2" fill="currentColor" opacity="0.28"/>
   </svg>`;
 }
}

export function getSmartSlideCards() {
 return [
  {
   id: 'chart-bar',
   cat: 'magic',
   badge: 'Animerad',
   title: 'Animerat stapeldiagram',
   hint: 'Staplar som växer fram med stilrena siffror',
   keywords: 'graf diagram stapel bar statistik magi'
  },
  {
   id: 'chart-line',
   cat: 'magic',
   badge: 'Animerad',
   title: 'Animerad trendkurva',
   hint: 'Ritande linjegraf med mjuk yta och datapunkter',
   keywords: 'graf linje trend kurva utveckling'
  },
  {
   id: 'chart-donut',
   cat: 'magic',
   badge: 'Animerad',
   title: 'Animerat ringdiagram',
   hint: 'Fördelning i procent med animerade segment',
   keywords: 'cirkel donut fördelning procent'
  },
  {
   id: 'chart-radial',
   cat: 'magic',
   badge: 'Animerad',
   title: 'Animerade målringar',
   hint: 'Cirkulära mätare för måluppfyllnad och tempo',
   keywords: 'mål radial progress mätare ringar'
  },
  {
   id: 'kpi-digest',
   cat: 'magic',
   badge: 'Live',
   title: 'Nyckeltal & KPI-kort',
   hint: 'Stora siffror med trend och live-källor',
   keywords: 'kpi siffror nyckeltal fredagsmejlet'
  },
  {
   id: 'upcoming',
   cat: 'live',
   badge: 'Auto',
   title: 'Kommande aktiviteter',
   hint: 'Synkad eventlista från C3 och Outlook',
   keywords: 'kommande kalender event c3 outlook'
  },
  {
   id: 'toc',
   cat: 'live',
   badge: 'Auto',
   title: 'Automatisk agenda',
   hint: 'Håller ordning på punkter och tidsåtgång',
   keywords: 'agenda toc innehåll'
  },
  {
   id: 'source-view',
   cat: 'live',
   badge: 'Live',
   title: 'Live Source-galleri',
   hint: 'Dynamiskt flöde eller kort från Source',
   keywords: 'source galleri bilder flöde'
  },
  {
   id: 'embed',
   cat: 'live',
   badge: 'Live',
   title: `Inbäddat ${suiteName()}-rum`,
   hint: 'Live Pulse, Board, Mindmap eller Ark-reglage',
   keywords: 'embed pulse board mindmap ark'
  },
  {
   id: 'qa-live',
   cat: 'audience',
   badge: 'QR',
   title: 'Live Q&A med QR',
   hint: 'Publik QR-kod och inkommande frågor i realtid',
   keywords: 'qa frågor publik qr'
  },
  {
   id: 'spotlight',
   cat: 'audience',
   badge: 'QR',
   title: 'Event-spotlight',
   hint: 'Datumbadge, faktarutor och anmälnings-QR',
   keywords: 'spotlight event fakta qr'
  },
  {
   id: 'title',
   cat: 'classic',
   badge: '',
   title: 'Titelsida',
   hint: 'Fokuserad rubrik och underrubrik',
   keywords: 'titel omslag start'
  },
  {
   id: 'bullets',
   cat: 'classic',
   badge: '',
   title: 'Punktlista',
   hint: 'Klassisk innehållsslide med snabb inmatning',
   keywords: 'punkter text lista'
  },
  {
   id: 'split',
   cat: 'classic',
   badge: '',
   title: 'Två kolumner',
   hint: 'Jämför två spår eller alternativ sida vid sida',
   keywords: 'split kolumner jämför'
  },
  {
   id: 'quote',
   cat: 'classic',
   badge: '',
   title: 'Citat & höjdpunkt',
   hint: 'Framhäv ett citat eller en huvudfråga',
   keywords: 'citat quote highlight'
  }
 ];
}

export function renderSmartSlideGridHtml(query = '', category = 'all') {
 const q = String(query || '')
  .trim()
  .toLowerCase();
 const cat = String(category || 'all');
 const cards = getSmartSlideCards().filter(c => {
  if (cat !== 'all' && c.cat !== cat) return false;
  if (!q) return true;
  return c.title.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q) || c.id.toLowerCase().includes(q) || c.keywords.toLowerCase().includes(q);
 });
 if (!cards.length) {
  return `<div class="deck-smart-empty">Inga slide-mallar matchade ”${esc(query)}”. Prova ett annat sökord eller byt kategori.</div>`;
 }
 return cards
  .map(
   c => `<button type="button" class="deck-smart-card" data-slash-add="${esc(c.id)}">
    <div class="deck-smart-preview">${previewSvg(c.id)}</div>
    <div class="deck-smart-card-body">
     <div class="deck-smart-card-head">
      <strong>${esc(c.title)}</strong>
      ${c.badge ? `<span class="deck-smart-badge">${esc(c.badge)}</span>` : ''}
     </div>
     <span>${esc(c.hint)}</span>
    </div>
   </button>`
  )
  .join('');
}

export function renderSmartSlideModalHtml(el) {
 const cat = el.slashCategory || 'all';
 return `<div class="deck-modal-bg"><div class="deck-modal deck-smart-modal" role="dialog" aria-label="Ny smart slide">
   <div class="deck-modal-head">
    <div class="deck-smart-modal-title">
     <strong>✨ Ny smart slide</strong>
     <span>Välj en färdig mall — allt anpassas automatiskt till presentationens tema</span>
    </div>
    <button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button>
   </div>
   <div class="deck-smart-toolbar">
    <input type="search" class="deck-smart-search" data-slash-search value="${esc(el.slashQuery)}" placeholder="Sök mall (t.ex. graf, agenda, frågor, kpi, citat)…">
    <div class="deck-smart-cats" role="tablist" aria-label="Kategorier">
     ${SMART_SLIDE_CATEGORIES.map(c => `<button type="button" role="tab" aria-selected="${cat === c.id ? 'true' : 'false'}" class="deck-btn sm ${cat === c.id ? 'primary' : ''}" data-smart-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('')}
    </div>
   </div>
   <div class="deck-smart-grid" data-smart-grid>${renderSmartSlideGridHtml(el.slashQuery, cat)}</div>
  </div></div>`;
}
