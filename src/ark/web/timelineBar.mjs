// Skrivskyddad redigeringstidslinje ("Tidsresa") i botten av Concept | Ark.
// Byggd enbart med rena DOM-API:er (inga HTML-strängar) och persistent utanför .ark så att drag i slidern aldrig tappar fokus.

const SVG_NS = 'http://www.w3.org/2000/svg';

function createLockSvg() {
 const svg = document.createElementNS(SVG_NS, 'svg');
 svg.setAttribute('viewBox', '0 0 16 16');
 svg.setAttribute('width', '13');
 svg.setAttribute('height', '13');
 svg.setAttribute('fill', 'none');
 svg.setAttribute('stroke', 'currentColor');
 svg.setAttribute('stroke-width', '1.6');
 svg.setAttribute('stroke-linecap', 'round');
 svg.setAttribute('stroke-linejoin', 'round');
 svg.setAttribute('aria-hidden', 'true');
 const rect = document.createElementNS(SVG_NS, 'rect');
 rect.setAttribute('x', '3');
 rect.setAttribute('y', '7');
 rect.setAttribute('width', '10');
 rect.setAttribute('height', '7');
 rect.setAttribute('rx', '1');
 const path = document.createElementNS(SVG_NS, 'path');
 path.setAttribute('d', 'M5 7V5a3 3 0 0 1 6 0v2');
 svg.append(rect, path);
 return svg;
}

function makeBtn(label, title, dataAttr) {
 const btn = document.createElement('button');
 btn.type = 'button';
 btn.className = 'a-tl-btn';
 btn.textContent = label;
 btn.title = title;
 btn.setAttribute(dataAttr, '');
 return btn;
}

function formatTimeHms(ts) {
 const num = Number(ts);
 if (!Number.isFinite(num) || num <= 0) return '';
 const d = new Date(num);
 return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

/**
 * Skapar och styr den persistenta bottenslidern för stegvis tidsresa genom Ark-redigeringar.
 * @param {{
 *  mountEl: HTMLElement | null,
 *  onScrub?: (stepIndex: number) => void,
 *  onStep?: (delta: number) => void,
 *  onTogglePlay?: () => void,
 *  onCycleSpeed?: () => void,
 *  onJumpStart?: () => void,
 *  onJumpEnd?: () => void,
 *  onExit?: () => void
 * }} opts
 */
export function createTimelineBarController({mountEl, onScrub, onStep, onTogglePlay, onCycleSpeed, onJumpStart, onJumpEnd, onExit} = {}) {
 if (!mountEl || typeof document === 'undefined') {
  return {sync: () => {}, destroy: () => {}};
 }

 const bar = document.createElement('div');
 bar.className = 'a-timeline-bar';
 bar.dataset.mode = 'live';
 bar.setAttribute('role', 'region');
 bar.setAttribute('aria-label', 'Redigeringstidslinje');

 const leftGrp = document.createElement('div');
 leftGrp.className = 'a-tl-group';

 const titleEl = document.createElement('span');
 titleEl.className = 'a-tl-label';
 titleEl.textContent = 'Tidslinje';

 const badgeEl = document.createElement('span');
 badgeEl.className = 'a-tl-readonly-badge';
 badgeEl.hidden = true;
 const badgeTxt = document.createElement('span');
 badgeTxt.textContent = 'Skrivskyddat · Tidsresa';
 badgeEl.append(createLockSvg(), badgeTxt);

 const startBtn = makeBtn('⏮', 'Hoppa till början (steg 0)', 'data-tl-start');
 const prevBtn = makeBtn('◀', 'Föregående redigering', 'data-tl-prev');
 const playBtn = makeBtn('▶', 'Spela upp redigeringar steg för steg', 'data-tl-play');
 const nextBtn = makeBtn('▶', 'Nästa redigering', 'data-tl-next');
 nextBtn.classList.add('is-step-next');
 nextBtn.textContent = '▸';
 const endBtn = makeBtn('⏭', 'Hoppa till sista steget', 'data-tl-end');

 startBtn.hidden = true;
 nextBtn.hidden = true;
 endBtn.hidden = true;

 leftGrp.append(titleEl, badgeEl, startBtn, prevBtn, playBtn, nextBtn, endBtn);

 const range = document.createElement('input');
 range.type = 'range';
 range.className = 'a-tl-range';
 range.setAttribute('data-timeline-range', '');
 range.setAttribute('aria-label', 'Tidslinje över redigeringar');
 range.min = '0';
 range.max = '0';
 range.step = '1';
 range.value = '0';

 const rightGrp = document.createElement('div');
 rightGrp.className = 'a-tl-group a-tl-right';

 const stepEl = document.createElement('span');
 stepEl.className = 'a-tl-step';
 stepEl.setAttribute('data-tl-step', '');

 const metaEl = document.createElement('span');
 metaEl.className = 'a-tl-meta';
 metaEl.setAttribute('data-tl-meta', '');
 metaEl.hidden = true;

 const speedBtn = makeBtn('1×', 'Ändra uppspelningshastighet', 'data-tl-speed');
 speedBtn.hidden = true;

 const exitBtn = document.createElement('button');
 exitBtn.type = 'button';
 exitBtn.className = 'a-tl-exit';
 exitBtn.setAttribute('data-tl-exit', '');
 exitBtn.textContent = 'Återgå till nuet';
 exitBtn.title = 'Avsluta skrivskyddat läge och återgå till redigering (Esc)';
 exitBtn.hidden = true;

 rightGrp.append(stepEl, metaEl, speedBtn, exitBtn);
 bar.append(leftGrp, range, rightGrp);
 mountEl.replaceChildren(bar);

 startBtn.addEventListener('click', () => onJumpStart?.());
 prevBtn.addEventListener('click', () => onStep?.(-1));
 playBtn.addEventListener('click', () => onTogglePlay?.());
 nextBtn.addEventListener('click', () => onStep?.(1));
 endBtn.addEventListener('click', () => onJumpEnd?.());
 speedBtn.addEventListener('click', () => onCycleSpeed?.());
 exitBtn.addEventListener('click', () => onExit?.());

 range.addEventListener('input', () => {
  onScrub?.(Number(range.value));
 });
 range.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
   e.preventDefault();
   onExit?.();
  }
 });

 return {
  /**
   * @param {{
   *  visible?: boolean,
   *  totalSteps?: number,
   *  stepIndex?: number,
   *  isReplay?: boolean,
   *  isPlaying?: boolean,
   *  speed?: number,
   *  entry?: { by?: string, summary?: string, at?: number } | null
   * }} state
   */
  sync(state = {}) {
   const visible = state.visible !== false;
   mountEl.hidden = !visible;
   if (!visible) return;

   const total = Math.max(0, Math.trunc(Number(state.totalSteps) || 0));
   const idx = Math.max(0, Math.min(total, Math.trunc(Number(state.stepIndex ?? total) || 0)));
   const isReplay = Boolean(state.isReplay && total > 0);
   const isPlaying = Boolean(state.isPlaying);
   const speed = Number(state.speed) || 1;

   bar.dataset.mode = isReplay ? 'replay' : 'live';
   titleEl.hidden = isReplay;
   badgeEl.hidden = !isReplay;
   startBtn.hidden = !isReplay;
   nextBtn.hidden = !isReplay;
   endBtn.hidden = !isReplay;
   metaEl.hidden = !isReplay;
   speedBtn.hidden = !isReplay;
   exitBtn.hidden = !isReplay;

   range.min = '0';
   range.max = String(total);
   range.value = String(idx);
   range.disabled = total === 0;

   const noSteps = total === 0;
   startBtn.disabled = noSteps || idx <= 0;
   prevBtn.disabled = noSteps || idx <= 0;
   playBtn.disabled = noSteps;
   playBtn.textContent = isPlaying ? '⏸' : '▶';
   playBtn.title = isPlaying ? 'Pausa uppspelning' : 'Spela upp redigeringar steg för steg';
   nextBtn.disabled = noSteps || idx >= total;
   endBtn.disabled = noSteps || idx >= total;

   if (isReplay) {
    stepEl.textContent = `Steg ${idx} / ${total}`;
    speedBtn.textContent = `${speed}×`;
    if (idx === 0) {
     metaEl.textContent = 'Utgångsläge före första registrerade redigeringen';
    } else if (state.entry) {
     const timeStr = formatTimeHms(state.entry.at);
     const parts = [state.entry.by || 'Deltagare', state.entry.summary || 'Redigering', timeStr].filter(Boolean);
     metaEl.textContent = parts.join(' · ');
    } else {
     metaEl.textContent = '';
    }
    metaEl.title = metaEl.textContent;
   } else {
    stepEl.textContent = total === 0 ? 'Inga redigeringar ännu' : `${total} ${total === 1 ? 'redigering' : 'redigeringar'}`;
    metaEl.textContent = '';
   }
  },
  destroy() {
   bar.remove();
  }
 };
}
