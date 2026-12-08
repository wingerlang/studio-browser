// Kontexmeny för enskilda celler och markerade områden i Concept | Ark.

import {convertBracketTokensToReadable} from '../../suite/conceptChips.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {colIndexToLabel} from '../formula.mjs';
import {analyzeMergeSelection} from '../mergeStrategies.mjs';
import {parseMultiverseSpec} from '../multiverse.mjs';
import {findTableAtCell, parseTableBounds} from '../tables.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function openCellContextMenu(host, sheet, evalCells, col, row, key, e) {
 e.preventDefault();
 if (!host.selectedKeys().includes(key)) host.setSelection(col, row, false);
 const bounds = host.selectionBounds();
 const isMultiCell = bounds.c1 !== bounds.c2 || bounds.r1 !== bounds.r2;
 const activeTbl = sheet ? findTableAtCell(sheet, col, row) : null;
 const rangeRef = host.selectionRangeRef();
 const pasteMenuItems = host.internalClipboard
  ? [
     {
      label: host.internalClipboard.hasFormula ? 'Klistra in med formler (=)' : 'Klistra in',
      hint: 'Ctrl+V',
      onSelect: () => host.pasteInternal({valuesOnly: false})
     },
     ...(host.internalClipboard.hasFormula
      ? [
         {
          label: 'Klistra in bara värden (t.ex. 20)',
          hint: 'Ctrl+Shift+V',
          onSelect: () => host.pasteInternal({valuesOnly: true})
         }
        ]
      : [])
    ]
  : [];
 const evalRec = evalCells[key];
 const isFormula = Boolean(sheet?.cells?.[key]?.raw?.startsWith('='));
 const canSim = !isFormula && typeof evalRec?.numeric === 'number';
 const mvSpec = !isMultiCell && !isFormula ? parseMultiverseSpec(sheet?.cells?.[key]?.raw) : null;
 const selHasMerge = host.selectionHasMerge(sheet);
 const cellHistCount = Array.isArray(sheet?.cellHistory?.[key]) ? sheet.cellHistory[key].length : 0;

 openContextMenu(host.root, {
  x: e.clientX,
  y: e.clientY,
  title: `${sheet?.name || 'Blad'} · ${rangeRef}`,
  items: [
   ...(!isMultiCell
    ? [
       {
        label: 'Redigera cell',
        hint: 'F2',
        onSelect: () => host.startInlineEdit(key)
       }
      ]
    : []),
   ...(!isMultiCell && cellHistCount > 0
    ? [
       {
        label: `Cellhistorik (${cellHistCount})…`,
        onSelect: () => host.openCellHistoryModal(key)
       }
      ]
    : []),
   ...(isMultiCell
    ? [
       {
        label: 'Strukturera markering',
        hint: '/strukturera',
        onSelect: () => host.runSemanticOrganize()
       }
      ]
    : []),
   ...(isMultiCell
    ? [
       {
        label: analyzeMergeSelection(sheet, host.selectionBounds()).hasChoice ? '⊟ Slå ihop markerade celler…' : '⊟ Slå ihop markerade celler',
        onSelect: () => host.mergeSelectedCells({anchor: 'cell'})
       }
      ]
    : []),
   ...(selHasMerge
    ? [
       {
        label: '⊟ Dela upp sammanslagna celler',
        onSelect: () => host.unmergeSelectedCells()
       }
      ]
    : []),
   ...(activeTbl
    ? [
       {
        label: `⊞ + Rad i ${activeTbl.name}`,
        onSelect: () => {
         const tb = parseTableBounds(activeTbl, sheet?.name);
         if (!tb || !sheet) return;
         const insertAt = activeTbl.showTotalsRow && tb.r2 > tb.r1 ? tb.r2 : tb.r2 + 1;
         host.sendOp({
          type: 'row:insert',
          sheetId: sheet.id,
          atRow: insertAt,
          count: 1
         });
         if (!activeTbl.showTotalsRow || tb.r2 <= tb.r1) {
          const nextRange = `${colIndexToLabel(tb.c1)}${tb.r1 + 1}:${colIndexToLabel(tb.c2)}${tb.r2 + 2}`;
          host.sendOp({
           type: 'table:update',
           sheetId: sheet.id,
           tableId: activeTbl.id,
           patch: {range: nextRange}
          });
         }
        }
       },
       {
        label: activeTbl.showTotalsRow ? `Σ Dölj totalrad (${activeTbl.name})` : `Σ Visa totalrad (${activeTbl.name})`,
        onSelect: () =>
         sheet &&
         host.sendOp({
          type: 'table:update',
          sheetId: sheet.id,
          tableId: activeTbl.id,
          patch: {showTotalsRow: !activeTbl.showTotalsRow}
         })
       },
       {
        label: `Ta bort tabellram (${activeTbl.name})`,
        onSelect: () => {
         host.activeTableFilterPop = null;
         if (sheet)
          host.sendOp({
           type: 'table:delete',
           sheetId: sheet.id,
           tableId: activeTbl.id
          });
        }
       }
      ]
    : [
       {
        label: '⊞ Skapa sök- och sorteringsbar tabell',
        onSelect: () => host.createTableFromSelection()
       }
      ]),
   {
    label: 'Skapa diagram av urval',
    onSelect: () => host.createChartFromSelection()
   },
   ...(host.selectedKeys().some(k => String(sheet?.cells?.[k]?.raw || '').startsWith('='))
    ? [
       {
        label: 'Frys till värden (ta bort =formler)',
        onSelect: () => host.freezeSelectionToValues()
       }
      ]
    : []),
   ...(isMultiCell
    ? [
       {
        label: 'Rensa markerade celler',
        hint: 'Del',
        onSelect: () => host.clearSelectedCells()
       }
      ]
    : []),
   {
    label: 'Σ Snabbräkna & placera (Summa/Medel…)',
    onSelect: () => host.openQuickCalc('SUMMA')
   },
   ...(!isMultiCell && isFormula
    ? [
       {
        label: sheet?.lockedTargets?.[key] ? 'Hantera låst mål…' : 'Lås svaret & böj verkligheten…',
        hint: 'Alt+L',
        onSelect: () => host.openCellLockPopover?.(key)
       },
       {
        label: 'Målsök… (räkna baklänges)',
        onSelect: () => host.startGoalSeek(key)
       }
      ]
    : []),
   ...(!isMultiCell && canSim
    ? [
       {
        label: 'Vad händer om… (Live-reglage)',
        onSelect: () => host.startWhatIfSlider(key)
       }
      ]
    : []),
   ...(!isMultiCell && !isFormula
    ? [
       {
        label: 'Gruppgissning… (Monte Carlo)',
        onSelect: () => host.openGroupEstimatePopover(key)
       }
      ]
    : []),
   ...(mvSpec
    ? [
       {
        label: `Välj Värld A (${mvSpec.a.raw})`,
        onSelect: () => host.collapseMultiverseCell(key, 'a')
       },
       {
        label: `Välj Värld B (${mvSpec.b.raw})`,
        onSelect: () => host.collapseMultiverseCell(key, 'b')
       }
      ]
    : []),
   {
    label: sheet?.cells?.[key]?.kpi ? 'Ta bort KPI-markering' : 'Markera som KPI',
    onSelect: () => host.toggleKpiActiveCell()
   },
   {
    label: 'Namnge område för Magic Finder…',
    onSelect: () => {
     host._pendingNamedRange = rangeRef;
     host.modalKind = 'named-range';
     host.render();
    }
   },
   {divider: true},
   {
    label: 'Infoga rad ovanför',
    onSelect: () =>
     sheet &&
     host.sendOp({
      type: 'row:insert',
      sheetId: sheet.id,
      atRow: row,
      count: 1
     })
   },
   {
    label: 'Infoga kolumn till vänster',
    onSelect: () =>
     sheet &&
     host.sendOp({
      type: 'col:insert',
      sheetId: sheet.id,
      atCol: col,
      count: 1
     })
   },
   {
    label: 'Ta bort rad',
    danger: true,
    onSelect: () =>
     sheet &&
     host.sendOp({
      type: 'row:delete',
      sheetId: sheet.id,
      atRow: row,
      count: 1
     })
   },
   {
    label: 'Ta bort kolumn',
    danger: true,
    onSelect: () =>
     sheet &&
     host.sendOp({
      type: 'col:delete',
      sheetId: sheet.id,
      atCol: col,
      count: 1
     })
   },
   {divider: true},
   {
    label: 'Länka markering till Notes (live)',
    hint: 'live',
    onSelect: () => host.sendSelectionTo('notes', 'live')
   },
   {
    label: 'Skicka till… (Deck, Board, Notes)',
    onSelect: () => {
     host.modalKind = 'send-target';
     host.render();
    }
   },
   {divider: true},
   ...(sheet?.cells?.[key]?.liveRef
    ? [
       {
        label: 'Öppna live-källa',
        onSelect: () => host.openLiveSourceForCell(key)
       },
       {
        label: 'Koppla loss live-länk (gör statisk)',
        onSelect: () => host.unlinkLiveCell(key)
       },
       {divider: true}
      ]
    : []),
   {
    label: 'Kopiera urval (TSV)',
    hint: 'Ctrl+C',
    onSelect: () => host.handleCopyEvent(null)
   },
   {
    label: 'Kopiera samma värde',
    hint: 'Ctrl+Shift+C',
    onSelect: () => host.copySelectionValuesOnly()
   },
   ...pasteMenuItems,
   {
    label: 'Urklippshistorik…',
    hint: 'Ctrl+Alt+V',
    onSelect: () => host.openClipboardHistory()
   },
   ...(sheet?.cells?.[key]?.raw && /\[\[(?:ref|link|img):|\[@/i.test(sheet.cells[key].raw)
    ? [
       {
        label: 'Konvertera [[…]] till vanlig text',
        onSelect: () => {
         const curRaw = safeStr(sheet.cells[key]?.raw);
         const plainOut = convertBracketTokensToReadable(curRaw, {
          catalog: host._graphCatalog
         });
         if (plainOut !== curRaw) {
          host.sendOp({
           type: 'cell:set',
           sheetId: sheet.id,
           key,
           raw: plainOut
          });
          host.showToast(`Konverterade till text: ${plainOut}`);
         }
        }
       }
      ]
    : [])
  ]
 });
}
