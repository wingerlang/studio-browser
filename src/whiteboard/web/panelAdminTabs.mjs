// Flik-byggare, körschemafaser och röstningsbeskrivningar för facilitatorpanelen i Concept | Board.

import {dom, iconNode} from './panelDom.mjs';

export const DEFAULT_PHASES = [
 {label: 'Tyst skrivande', patch: {allowMemberCreate: true, pickMode: 'off'}},
 {label: 'Avslöja & gruppera', patch: {allowMemberCreate: true}},
 {label: 'Rösta', patch: {pickMode: 'board', allowMemberCreate: false}},
 {label: 'Diskutera topp', patch: {}},
 {label: 'Fördela ansvar', patch: {claimMode: 'multi', spotlight: null}}
];

export function votingDescription(mode, limit, hidden, pointBudget = 100) {
 if (mode === 'off') return 'Röstning är avstängd. Deltagare kan fortfarande reagera på enskilda lappar.';
 if (mode === 'points') {
  const base = `Varje deltagare får ${pointBudget} poäng att fördela fritt över valfria lappar.`;
  return hidden ? `${base} Andras poäng döljs tills du stänger av blinda val.` : base;
 }
 const scope =
  mode === 'board'
   ? `Varje deltagare får lägga upp till ${limit} ${limit === 1 ? 'röst' : 'röster'} fritt över hela boardet.`
   : `Varje deltagare får lägga upp till ${limit} ${limit === 1 ? 'röst' : 'röster'} per sektion (sektioner kan också få ett eget antal i sektionsmenyn).`;
 return hidden ? `${scope} Andras val hålls dolda tills du stänger av blinda val.` : scope;
}

function selectWithOpts(name, current, choices, extra = {}) {
 return dom(
  'select',
  {name, ...extra},
  choices.map(([val, label]) => dom('option', {value: val, selected: String(current) === String(val)}, label))
 );
}

export function refreshVotingUi(drawer, cur) {
 drawer.querySelector('#voting-desc').textContent = votingDescription(cur.pickMode, cur.pickLimit, cur.picksHidden, cur.pointBudget);
 drawer.querySelector('#voting-options').hidden = cur.pickMode === 'off';
 drawer.querySelector('#pick-limit-row').hidden = cur.pickMode === 'points';
 drawer.querySelector('#point-budget-row').hidden = cur.pickMode !== 'points';
 drawer.querySelectorAll('[data-pickmode]').forEach(b => b.classList.toggle('on', b.dataset.pickmode === cur.pickMode));
 drawer.querySelectorAll('[data-pickn]').forEach(b => b.classList.toggle('on', Number(b.dataset.pickn) === cur.pickLimit));
 drawer.querySelectorAll('[data-budgetn]').forEach(b => b.classList.toggle('on', Number(b.dataset.budgetn) === (cur.pointBudget ?? 100)));
}

export function buildAdminFlowTab(board, s, isHidden) {
 const curPhase = s.phase;
 const ghostControls = s.ghost
  ? [dom('button', {type: 'button', className: 'btn primary', 'data-a': 'reveal'}, iconNode('eye', 15), ' Avslöja nu')]
  : [
     selectWithOpts('ghostSeconds', 180, [[0, 'Ingen tidsgräns'], ...[60, 120, 180, 300, 600].map(v => [v, `${v / 60} min`])], {
      'aria-label': 'Längd på tyst runda'
     }),
     dom('button', {type: 'button', className: 'btn primary', 'data-a': 'ghost'}, iconNode('eyeOff', 15), ' Starta tyst runda')
    ];

 return dom(
  'div',
  {'data-dpanel': 'flow', hidden: isHidden},
  dom(
   'section',
   null,
   dom('h3', 'Körschema'),
   dom(
    'div',
    {className: 'phase-track'},
    DEFAULT_PHASES.map((p, idx) =>
     dom(
      'button',
      {type: 'button', className: `phase-step${curPhase?.index === idx ? ' on' : ''}`, 'data-phase': idx},
      dom('b', `${idx + 1}.`),
      dom('span', p.label)
     )
    )
   ),
   dom(
    'div',
    {className: 'row wrap'},
    dom(
     'button',
     {type: 'button', className: 'btn primary sm', 'data-a': 'phase-next'},
     iconNode('arrowRight', 14),
     ` ${curPhase ? 'Nästa fas' : 'Starta körschema'}`
    ),
    curPhase ? dom('button', {type: 'button', className: 'btn ghost sm', 'data-a': 'phase-clear'}, 'Avsluta') : null
   )
  ),
  dom(
   'section',
   null,
   dom('h3', 'Rundor & samling'),
   dom('div', {className: 'row wrap'}, ghostControls),
   dom('p', {className: 'muted small'}, 'I en tyst runda ser deltagare bara suddiga kort från andra tills du avslöjar dem.'),
   dom(
    'div',
    {className: 'row wrap'},
    dom('button', {type: 'button', className: 'btn', 'data-a': 'magnet'}, iconNode('magnet', 15), ' Gruppera efter tema (Magneter)'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'unmagnet'}, 'Rensa gruppramar')
   ),
   dom(
    'div',
    {className: 'row wrap'},
    dom(
     'button',
     {type: 'button', className: 'btn', 'data-a': 'spotlight'},
     iconNode('target', 15),
     ` ${s.spotlight ? 'Avsluta Spotlight' : 'Spotlight på toppval'}`
    ),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'summon'}, iconNode('crosshair', 15), ' Samla alla hit'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'celebrate'}, iconNode('party', 15), ' Konfetti'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'fit'}, iconNode('maximize', 15), ' Visa allt')
   )
  ),
  dom(
   'section',
   null,
   dom('h3', 'Check-in, tidskapsel & tidsresa'),
   dom(
    'div',
    {className: 'row wrap'},
    dom('button', {type: 'button', className: 'btn', 'data-a': 'checkin-scale'}, iconNode('activity', 15), ' Check-in skala'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'checkin-matrix'}, iconNode('compass', 15), ' Check-in 2×2'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'capsule-create'}, iconNode('archive', 15), ' Skapa tidskapsel'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'replay'}, iconNode('history', 15), ' Spela upp 15s')
   ),
   dom(
    'p',
    {className: 'muted small'},
    dom('strong', 'Check-in:'),
    ' låter alla placera sin markör direkt på ytan.',
    dom('br'),
    dom('strong', 'Tidskapsel:'),
    ' förseglar era 5 högst röstade kort/åtaganden som ett låst paket att öppna vid nästa möte för att stämma av vad som blev gjort.'
   ),
   board.doc?.capsule
    ? dom(
       'div',
       {className: 'info-note', style: 'margin-top:6px'},
       'Aktiv tidskapsel: ',
       dom('strong', board.doc.capsule.sourceTitle || 'Förseglad'),
       ` (${board.doc.capsule.items?.length ?? 0} punkter)`
      )
    : null
  ),
  dom(
   'section',
   null,
   dom('h3', 'Dela upp i lag & grupper'),
   dom(
    'div',
    {className: 'row wrap', style: 'align-items:center'},
    dom(
     'label',
     {style: 'display:inline-flex;align-items:center;gap:6px;font-size:12px'},
     'Antal lag ',
     selectWithOpts(
      'teamCount',
      2,
      [2, 3, 4, 5, 6].map(n => [n, `${n} lag`]),
      {style: 'padding:4px 8px;border-radius:6px'}
     )
    ),
    dom('button', {type: 'button', className: 'btn sm', 'data-a': 'teams-shuffle'}, 'Slumpa lag')
   ),
   dom(
    'label',
    {className: 'check', style: 'margin-top:6px'},
    dom('input', {type: 'checkbox', name: 'teamsHidden', checked: true}),
    ' Dölj lagflikar för övriga (endast egna laget + facilitator ser)'
   ),
   dom('div', {id: 'teams-preview', className: 'muted small', style: 'margin:6px 0'}),
   dom(
    'div',
    {className: 'row wrap'},
    dom('button', {type: 'button', className: 'btn sm primary', 'data-a': 'teams-tabs'}, 'Skapa flikar för lagen'),
    dom('button', {type: 'button', className: 'btn sm', 'data-a': 'teams-sections'}, 'Skapa sektioner för lagen'),
    (board.doc?.settings?.tabs?.length ?? 1) > 1
     ? dom('button', {type: 'button', className: 'btn sm', 'data-a': 'teams-merge'}, 'Merga tillbaka till Huvudvy')
     : null
   )
  )
 );
}

export function buildAdminRulesTab(s, isHidden) {
 const pickModes = [
  ['off', 'Avstängd'],
  ['board', 'Hela boardet'],
  ['section', 'Per sektion'],
  ['points', '100 poäng']
 ];
 return dom(
  'div',
  {'data-dpanel': 'rules', hidden: isHidden},
  dom(
   'section',
   null,
   dom('h3', 'Röstning'),
   dom(
    'div',
    {className: 'seg', role: 'radiogroup', 'aria-label': 'Röstningsläge'},
    pickModes.map(([mode, lbl]) => dom('button', {type: 'button', 'data-pickmode': mode, className: s.pickMode === mode ? 'on' : ''}, lbl))
   ),
   dom('p', {className: 'muted small', id: 'voting-desc'}, votingDescription(s.pickMode, s.pickLimit, s.picksHidden, s.pointBudget)),
   dom(
    'div',
    {id: 'voting-options', hidden: s.pickMode === 'off'},
    dom(
     'div',
     {className: 'field', id: 'pick-limit-row', hidden: s.pickMode === 'points'},
     dom('span', 'Röster per deltagare'),
     dom(
      'div',
      {className: 'quick-nums'},
      [1, 2, 3, 5].map(n => dom('button', {type: 'button', 'data-pickn': n, className: s.pickLimit === n ? 'on' : ''}, String(n))),
      dom('input', {name: 'pickLimit', type: 'number', min: 0, max: 99, value: s.pickLimit, 'aria-label': 'Antal röster per deltagare'})
     )
    ),
    dom(
     'div',
     {className: 'field', id: 'point-budget-row', hidden: s.pickMode !== 'points'},
     dom('span', 'Poängbudget per deltagare'),
     dom(
      'div',
      {className: 'quick-nums'},
      [50, 100, 200].map(n => dom('button', {type: 'button', 'data-budgetn': n, className: (s.pointBudget ?? 100) === n ? 'on' : ''}, `${n}p`)),
      dom('input', {name: 'pointBudget', type: 'number', min: 10, max: 1000, value: s.pointBudget ?? 100, 'aria-label': 'Poängbudget per deltagare'})
     )
    ),
    dom(
     'label',
     {className: 'check', style: 'margin-top:8px'},
     dom('input', {type: 'checkbox', name: 'picksHidden', checked: Boolean(s.picksHidden)}),
     ' Dölj andras röster tills vi är klara (blinda val)'
    )
   )
  ),
  dom(
   'section',
   null,
   dom('h3', 'Regler'),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Ansvarsläge (ta ägarskap / lås lapp)'),
    selectWithOpts('claimMode', s.claimMode, [
     ['multi', 'Flera per person'],
     ['single', 'En i taget'],
     ['off', 'Av']
    ])
   ),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Max ansvar per person (0 = obegränsat)'),
    dom('input', {name: 'claimLimit', type: 'number', min: 0, max: 99, value: s.claimLimit})
   ),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Färger'),
    selectWithOpts('colorMode', s.colorMode, [
     ['free', 'Fritt val per lapp'],
     ['assigned', 'Tilldelad färg per person']
    ])
   ),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Typsnitt (standard)'),
    selectWithOpts('font', s.font ?? 'consid', [
     ['consid', 'Consid Sans'],
     ['sans', 'Modern Sans'],
     ['serif', 'Klassisk Serif'],
     ['mono', 'Monospace'],
     ['hand', 'Handskriven']
    ])
   ),
   dom(
    'label',
    {className: 'check'},
    dom('input', {type: 'checkbox', name: 'anonymous', checked: Boolean(s.anonymous)}),
    ' Anonymt rum för alla (döljer namn, pekare, avatarer & rapport)'
   ),
   dom(
    'label',
    {className: 'check'},
    dom('input', {type: 'checkbox', name: 'blurOthers', checked: Boolean(s.blurOthers)}),
    ' Blurra andras lappar för alla deltagare'
   ),
   dom(
    'label',
    {className: 'check'},
    dom('input', {type: 'checkbox', name: 'allowMemberCreate', checked: Boolean(s.allowMemberCreate)}),
    ' Deltagare får skapa lappar'
   ),
   dom(
    'label',
    {className: 'check'},
    dom('input', {type: 'checkbox', name: 'allowMemberDelete', checked: Boolean(s.allowMemberDelete)}),
    ' Deltagare får ta bort andras lappar'
   ),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Max lappar per person (0 = obegränsat)'),
    dom('input', {name: 'maxNotesPerUser', type: 'number', min: 0, max: 999, value: s.maxNotesPerUser})
   ),
   dom(
    'label',
    {className: 'check'},
    dom('input', {type: 'checkbox', name: 'frozen', checked: Boolean(s.frozen)}),
    ' ',
    iconNode('snowflake', 15),
    ' Frys boardet (bara facilitatorer kan ändra)'
   )
  )
 );
}

export function buildAdminSurfaceTab(board, wm, templates, isHidden) {
 return dom(
  'div',
  {'data-dpanel': 'surface', hidden: isHidden},
  dom(
   'section',
   null,
   dom('h3', 'Struktur och mallar'),
   dom(
    'div',
    {className: 'row wrap'},
    dom('button', {type: 'button', className: 'btn', 'data-a': 'section'}, iconNode('layoutSection', 15), ' Ny sektion'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'pinned'}, iconNode('pin', 15), ' Instruktionslapp')
   ),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Ladda mall'),
    dom(
     'select',
     {name: 'template'},
     templates.map(t => dom('option', {value: t.id}, `${t.emoji ?? ''} ${t.name}`))
    )
   ),
   dom(
    'div',
    {className: 'row wrap'},
    dom('button', {type: 'button', className: 'btn', 'data-a': 'tpl-add'}, 'Lägg till bredvid'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'tpl-replace'}, 'Ersätt allt'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'tpl-save'}, iconNode('save', 15), ' Spara som mall')
   ),
   dom(
    'form',
    {className: 'inline-save', id: 'tpl-save-form', hidden: true},
    dom('label', {className: 'field'}, dom('span', 'Namn på mallen'), dom('input', {name: 'tplName', maxlength: 60, value: board.doc.title, required: true})),
    dom(
     'div',
     {className: 'row end'},
     dom('button', {className: 'btn sm', type: 'button', 'data-a': 'tpl-save-cancel'}, 'Avbryt'),
     dom('button', {className: 'btn sm primary', type: 'submit'}, 'Spara mall')
    )
   )
  ),
  dom(
   'section',
   null,
   dom('h3', 'Vattenmärke i bakgrunden'),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Typ'),
    selectWithOpts('wmPreset', wm.preset ?? 'none', [
     ['none', 'Egen text'],
     ['consid', 'Consid-logotyp'],
     ['image', 'Egen bild-URL']
    ])
   ),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Text (valfri vid logotyp/bild)'),
    dom('input', {name: 'wmText', maxlength: 80, placeholder: 'T.ex. Konfidentiellt · Sprint 42', value: wm.text ?? ''})
   ),
   dom(
    'label',
    {className: 'field'},
    dom('span', 'Bild-URL (om bild valts)'),
    dom('input', {name: 'wmImageUrl', maxlength: 500, placeholder: 'https://…/logo.png', value: wm.imageUrl ?? ''})
   ),
   dom(
    'div',
    {className: 'row wrap'},
    dom(
     'label',
     {className: 'field', style: 'flex:1'},
     dom('span', 'Placering'),
     selectWithOpts('wmStyle', wm.style ?? 'center', [
      ['center', 'Centrerad'],
      ['diagonal', 'Diagonal'],
      ['corner', 'Nedre hörnet']
     ])
    ),
    dom(
     'label',
     {className: 'field', style: 'flex:1'},
     dom('span', 'Styrka'),
     selectWithOpts('wmOpacity', wm.opacity ?? 0.08, [
      [0.04, 'Diskret'],
      [0.08, 'Normal'],
      [0.15, 'Tydlig']
     ])
    )
   ),
   dom(
    'div',
    {className: 'row wrap'},
    dom('button', {type: 'button', className: 'btn primary sm', 'data-a': 'wm-apply'}, iconNode('stamp', 14), ' Uppdatera vattenmärke'),
    dom('button', {type: 'button', className: 'btn ghost sm', 'data-a': 'wm-clear'}, 'Ta bort')
   )
  )
 );
}

export function buildAdminReportTab(board, isHidden) {
 return dom(
  'div',
  {'data-dpanel': 'report', hidden: isHidden},
  dom(
   'section',
   null,
   dom('h3', 'Rapport & avslut'),
   dom(
    'div',
    {className: 'row wrap'},
    dom('button', {type: 'button', className: 'btn primary', 'data-a': 'export'}, iconNode('download', 15), ' Förhandsgranska & exportera'),
    dom('button', {type: 'button', className: 'btn', 'data-a': 'replay'}, iconNode('history', 15), ' Mötestidslinje (15s)'),
    board.doc.closedAt
     ? dom('button', {type: 'button', className: 'btn', 'data-a': 'reopen'}, 'Öppna igen')
     : dom('button', {type: 'button', className: 'btn danger', 'data-a': 'close'}, iconNode('flag', 15), ' Avsluta sessionen')
   ),
   dom('p', {className: 'muted small'}, 'När sessionen avslutas låses boardet och automatisk export körs.')
  )
 );
}
