// Kontexmenyer för kolumnrubriker, radrubriker och bladflikar i Concept | Ark.

import {openContextMenu} from '../../suite/contextMenu.mjs';
import {colIndexToLabel} from '../formula.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function openColHeaderContextMenu(host, sheet, c, e) {
 e.preventDefault();
 const lbl = colIndexToLabel(c);
 const curColTitle = safeStr(sheet.columns?.[String(c)]?.title).trim();
 const hasCustomName = Boolean(curColTitle && curColTitle !== lbl);
 const frozenColsCount = Math.max(0, Number(sheet.frozenCols) || 0);
 const targetCols = Math.max(1, Math.min(5, c + 1));

 openContextMenu(host.root, {
  x: e.clientX,
  y: e.clientY,
  title: hasCustomName ? `Kolumn ${lbl} · ${curColTitle}` : `Kolumn ${lbl}`,
  items: [
   {
    label: `Döp om kolumn ${lbl}…`,
    onSelect: () => host.startColumnRename(c)
   },
   ...(hasCustomName
    ? [
       {
        label: `Återställ kolumnnamn (${lbl})`,
        onSelect: () =>
         host.sendOp({
          type: 'col:update',
          sheetId: sheet.id,
          col: c,
          patch: {title: lbl}
         })
       }
      ]
    : []),
   {divider: true},
   {
    label: `↑ Sortera rader efter ${lbl} (A–Ö)`,
    onSelect: () =>
     host.sendOp({
      type: 'sheet:sort',
      sheetId: sheet.id,
      axis: 'rows',
      scope: 'rows',
      col: c,
      dir: 'asc'
     })
   },
   {
    label: `↓ Sortera rader efter ${lbl} (Ö–A)`,
    onSelect: () =>
     host.sendOp({
      type: 'sheet:sort',
      sheetId: sheet.id,
      axis: 'rows',
      scope: 'rows',
      col: c,
      dir: 'desc'
     })
   },
   {
    label: 'Sorteringsval (rader/kolumner)…',
    onSelect: () => {
     host.setSelection(c, 0, false);
     host.sortDraft = {...host.sortDraft, axis: 'rows', scope: 'rows'};
     host.closeAllPopovers();
     host.sortPopOpen = true;
     host.render();
    }
   },
   ...(sheet.sortState
    ? [
       {
        label: '↺ Återgå till normal ordning',
        onSelect: () =>
         host.sendOp({
          type: 'sheet:sort',
          sheetId: sheet.id,
          dir: 'none'
         })
       }
      ]
    : []),
   {divider: true},
   ...(c < 5
    ? [
       {
        label: `Frys t.o.m. kolumn ${lbl}`,
        onSelect: () => {
         host.sendOp({
          type: 'sheet:setFrozen',
          sheetId: sheet.id,
          frozenCols: targetCols
         });
         host.showToast(`Fryst ${targetCols} ${targetCols === 1 ? 'kolumn' : 'kolumner'} till vänster`);
        }
       }
      ]
    : []),
   ...(frozenColsCount > 0
    ? [
       {
        label: `Lås upp frysta kolumner (${frozenColsCount} st)`,
        onSelect: () => {
         host.sendOp({
          type: 'sheet:setFrozen',
          sheetId: sheet.id,
          frozenCols: 0
         });
         host.showToast('Frysta kolumner upplåsta');
        }
       }
      ]
    : []),
   {divider: true},
   {
    label: '↔ Autoanpassa till kortast möjliga',
    onSelect: () => host.autoFitColumnWidth(c)
   },
   ...((sheet.columns?.[String(c)]?.width || 130) !== 130
    ? [
       {
        label: 'Återställ kolumnbredd (130 px)',
        onSelect: () =>
         host.sendOp({
          type: 'col:update',
          sheetId: sheet.id,
          col: c,
          patch: {width: 130}
         })
       }
      ]
    : []),
   {divider: true},
   {
    label: 'Behörighetslager: Öppet (Standard)',
    onSelect: () => {
     host.sendOp({type: 'col:setSecurity', sheetId: sheet.id, col: c, depthTier: 'standard'});
     host.showToast(`Kolumn ${lbl}: öppet standardlager`);
    }
   },
   {
    label: 'Behörighetslager: Chef (Manager)',
    onSelect: () => {
     host.sendOp({type: 'col:setSecurity', sheetId: sheet.id, col: c, depthTier: 'elevated:manager', denyMode: 'invisible'});
     host.showToast(`Kolumn ${lbl} skyddad i chefslager (kollapsas för obehöriga)`);
    }
   },
   {
    label: 'Behörighetslager: HR',
    onSelect: () => {
     host.sendOp({type: 'col:setSecurity', sheetId: sheet.id, col: c, depthTier: 'elevated:hr', denyMode: 'invisible'});
     host.showToast(`Kolumn ${lbl} skyddad i HR-lager (kollapsas för obehöriga)`);
    }
   },
   {
    label: 'Behörighetslager: AMO / Skyddsombud',
    onSelect: () => {
     host.sendOp({type: 'col:setSecurity', sheetId: sheet.id, col: c, depthTier: 'elevated:amo', denyMode: 'invisible'});
     host.showToast(`Kolumn ${lbl} skyddad i AMO-lager (kollapsas för obehöriga)`);
    }
   },
   {divider: true},
   {
    label: 'Infoga kolumn till vänster',
    onSelect: () =>
     host.sendOp({
      type: 'col:insert',
      sheetId: sheet.id,
      atCol: c,
      count: 1
     })
   },
   {
    label: 'Infoga kolumn till höger',
    onSelect: () =>
     host.sendOp({
      type: 'col:insert',
      sheetId: sheet.id,
      atCol: c + 1,
      count: 1
     })
   },
   {
    label: 'Ta bort kolumn',
    danger: true,
    onSelect: () =>
     host.sendOp({
      type: 'col:delete',
      sheetId: sheet.id,
      atCol: c,
      count: 1
     })
   }
  ]
 });
}

export function openRowHeaderContextMenu(host, sheet, r, e) {
 e.preventDefault();
 const frozenCount = Math.max(0, Number(sheet.frozenRows) || 0);
 const targetFrozen = Math.max(1, Math.min(10, r + 1));
 const curRowH = sheet.rowHeights?.[String(r)] || 29;
 openContextMenu(host.root, {
  x: e.clientX,
  y: e.clientY,
  title: `Rad ${r + 1}`,
  items: [
   {
    label: `←→ Sortera kolumner efter rad ${r + 1} (A–Ö)`,
    onSelect: () =>
     host.sendOp({
      type: 'sheet:sort',
      sheetId: sheet.id,
      axis: 'cols',
      scope: 'cols',
      row: r,
      dir: 'asc'
     })
   },
   {
    label: `←→ Sortera kolumner efter rad ${r + 1} (Ö–A)`,
    onSelect: () =>
     host.sendOp({
      type: 'sheet:sort',
      sheetId: sheet.id,
      axis: 'cols',
      scope: 'cols',
      row: r,
      dir: 'desc'
     })
   },
   {
    label: `Sorteringsval för rad ${r + 1}…`,
    onSelect: () => {
     host.setSelection(0, r, false);
     host.sortDraft = {...host.sortDraft, axis: 'cols', scope: 'cols'};
     host.closeAllPopovers();
     host.sortPopOpen = true;
     host.render();
    }
   },
   ...(sheet.sortState
    ? [
       {
        label: '↺ Återgå till normal ordning',
        onSelect: () =>
         host.sendOp({
          type: 'sheet:sort',
          sheetId: sheet.id,
          dir: 'none'
         })
       }
      ]
    : []),
   {divider: true},
   {
    label: '↕ Autoanpassa radhöjd',
    onSelect: () => host.autoFitRowHeight(r)
   },
   ...(curRowH !== 29
    ? [
       {
        label: 'Återställ radhöjd (29 px)',
        onSelect: () =>
         host.sendOp({
          type: 'row:update',
          sheetId: sheet.id,
          row: r,
          patch: {height: null}
         })
       }
      ]
    : []),
   {divider: true},
   {
    label: `Frys t.o.m. rad ${targetFrozen}`,
    onSelect: () => {
     host.sendOp({
      type: 'sheet:setFrozen',
      sheetId: sheet.id,
      frozenRows: targetFrozen
     });
     host.showToast(`Fryst ${targetFrozen} ${targetFrozen === 1 ? 'rad' : 'rader'} överst`);
    }
   },
   ...(frozenCount > 0
    ? [
       {
        label: `Lås upp frysta rader (${frozenCount} st)`,
        onSelect: () => {
         host.sendOp({
          type: 'sheet:setFrozen',
          sheetId: sheet.id,
          frozenRows: 0
         });
         host.showToast('Frysta rader upplåsta');
        }
       }
      ]
    : []),
   {divider: true},
   {
    label: 'Infoga rad ovanför',
    onSelect: () =>
     host.sendOp({
      type: 'row:insert',
      sheetId: sheet.id,
      atRow: r,
      count: 1
     })
   },
   {
    label: 'Infoga rad nedanför',
    onSelect: () =>
     host.sendOp({
      type: 'row:insert',
      sheetId: sheet.id,
      atRow: r + 1,
      count: 1
     })
   },
   {
    label: 'Ta bort rad',
    danger: true,
    onSelect: () =>
     host.sendOp({
      type: 'row:delete',
      sheetId: sheet.id,
      atRow: r,
      count: 1
     })
   }
  ]
 });
}

export function openSheetTabContextMenu(host, sid, e) {
 e.preventDefault();
 const curSheet = host.doc?.sheets?.[sid];
 if (!curSheet) return;
 openContextMenu(host.root, {
  x: e.clientX,
  y: e.clientY,
  title: `Blad · ${curSheet.name}`,
  items: [
   {
    label: 'Döp om blad…',
    onSelect: () => host.startSheetTabRename(sid)
   },
   {
    label: '+ Nytt blad',
    onSelect: () => host.sendOp({type: 'sheet:add'}, {recordUndo: false})
   },
   ...((host.doc?.sheetOrder?.length || 0) > 1
    ? [
       {divider: true},
       {
        label: 'Ta bort blad',
        danger: true,
        onSelect: () => host.sendOp({type: 'sheet:delete', sheetId: sid}, {recordUndo: false})
       }
      ]
    : [])
  ]
 });
}
