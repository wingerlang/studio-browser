// Lapp-operationer för live-whiteboarden (CRUD, claim, röster, poäng, merge, reaktioner, kommentarer och metadata).

import {ITEM_META_OP_TYPES, applyMetaOpToEntity, mergeItemMetaList, pruneItemMeta} from '../core/itemMeta.mjs';
import {noteFromInput, sanitizeBoardChecklist, sanitizeBoardTable, sanitizeScreenPin} from './modelBuilders.mjs';
import {arrangeSection, pushDownUnderOverlay} from './modelLayout.mjs';
import {
 BOARD_FONTS,
 CARD_STYLES,
 LIMITS,
 NOTE_KINDS,
 NOTE_SHAPES,
 REACTIONS,
 canEdit,
 claimsOf,
 clampText,
 fail,
 isColor,
 isId,
 newId,
 num,
 picksLeft,
 pointsLeft,
 safeStr,
 sectionAt,
 withNote
} from './modelState.mjs';

function handleBoardNoteMetaOp(state, op, actor, at) {
 const noteId = op.noteId || op.id || op.targetId;
 const note = state.notes?.[noteId];
 if (!note) return fail('Lappen finns inte.');
 if (state.closedAt && actor?.role !== 'admin') return fail('Boardet är stängt.');
 if (actor?.role === 'viewer') return fail('Läsbehörighet kan inte ändra metadata.');
 if (note.hidden && note.authorId !== actor?.id) return fail('Vänta tills lappen är avslöjad.');
 if (op.type === 'meta:setIcon') {
  const allowed = canEdit(state, note, actor);
  if (!allowed.ok) return allowed;
 }
 const res = applyMetaOpToEntity(note, op, actor, at);
 if (!res.changed) return {ok: true, state, touched: {}};
 return {ok: true, state: withNote(state, res.entity), touched: {notes: [note.id]}};
}

export const NOTE_OPS = {
 'note.create'(state, op, actor, at) {
  if (!isId(op.id)) return fail('Ogiltigt id.');
  if (state.notes[op.id]) return fail('Lappen finns redan.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (actor.role !== 'admin') {
   if (state.settings.frozen) return fail('Facilitatorn har frusit boardet.');
   if (!state.settings.allowMemberCreate) return fail('Bara facilitatorn kan skapa lappar just nu.');
   const max = state.settings.maxNotesPerUser;
   if (max > 0 && Object.values(state.notes).filter(n => n.authorId === actor.id).length >= max) return fail(`Max ${max} lappar per person.`);
  }
  if (Object.keys(state.notes).length >= LIMITS.notes) return fail('Boardet är fullt.');
  const note = noteFromInput(state, op, actor, at);
  const section = note.sectionId ? state.sections[note.sectionId] : null;
  if (section?.locked && actor.role !== 'admin') return fail(`Sektionen ”${section.title}” är låst.`);
  let next = withNote(state, note);
  let pushedNotes = [];
  let pushedSecChanged = false;
  if (note.pinned || (note.kind === 'heading' && op.pushDown !== false)) {
   const pushed = pushDownUnderOverlay(next, note);
   next = pushed.state;
   pushedNotes = pushed.touchedNotes;
   pushedSecChanged = pushed.sectionChanged;
  }
  const arranged = arrangeSection(next, note.sectionId);
  next = arranged.state;
  return {
   ok: true,
   state: next,
   touched: {
    notes: [...new Set([note.id, ...pushedNotes, ...arranged.touchedNotes])],
    ...((arranged.sectionChanged || pushedSecChanged) && note.sectionId ? {sections: [note.sectionId]} : {})
   }
  };
 },

 'note.update'(state, op, actor, at) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const allowed = canEdit(state, note, actor);
  if (!allowed.ok) return allowed;
  const p = op.patch ?? {};
  const next = {...note, updatedAt: at};
  if (p.title !== undefined) next.title = clampText(safeStr(p.title), 120);
  if (p.text !== undefined) next.text = clampText(safeStr(p.text), LIMITS.text);
  if (p.kind !== undefined && NOTE_KINDS.has(p.kind)) next.kind = p.kind;
  if (p.qrUrl !== undefined) {
   const cleanQr = clampText(safeStr(p.qrUrl).trim(), 512);
   if (cleanQr) next.qrUrl = cleanQr;
   else delete next.qrUrl;
  }
  if (p.qrCode !== undefined) {
   const cleanCode = clampText(safeStr(p.qrCode).trim(), 64);
   if (cleanCode) next.qrCode = cleanCode;
   else delete next.qrCode;
  }
  if (p.headers !== undefined || p.rows !== undefined || next.kind === 'table') {
   if (p.headers !== undefined || p.rows !== undefined || !Array.isArray(next.headers)) {
    const tbl = sanitizeBoardTable(p.headers ?? next.headers, p.rows ?? next.rows);
    next.headers = tbl.headers;
    next.rows = tbl.rows;
    if (p.text === undefined) {
     next.text = clampText(
      tbl.rows
       .map(r => r.filter(Boolean).join(' · '))
       .filter(Boolean)
       .slice(0, 4)
       .join('\n'),
      LIMITS.text
     );
    }
   }
  }
  if (p.items !== undefined || p.checklist !== undefined || (next.kind === 'checklist' && !Array.isArray(next.items))) {
   const items = sanitizeBoardChecklist(p.items ?? p.checklist ?? next.items);
   next.items = items;
   if (p.text === undefined) {
    next.text = clampText(
     items
      .map(it => `${it.done ? '✅ ' : '☐ '}${it.text}`)
      .filter(Boolean)
      .slice(0, 5)
      .join('\n'),
     LIMITS.text
    );
   }
  }
  if (p.color !== undefined && isColor(p.color) && (state.settings.colorMode === 'free' || actor.role === 'admin')) next.color = p.color.toLowerCase();
  if (p.x !== undefined) next.x = num(p.x, note.x);
  if (p.y !== undefined) next.y = num(p.y, note.y);
  if (p.w !== undefined) next.w = num(p.w, note.w, 80, LIMITS.size);
  if (p.h !== undefined) next.h = num(p.h, note.h, 44, LIMITS.size);
  if (p.tags !== undefined && Array.isArray(p.tags)) next.tags = p.tags.slice(0, LIMITS.tags).map(t => clampText(t, 40));
  if (p.font !== undefined) next.font = BOARD_FONTS.has(p.font) ? p.font : null;
  if (p.cardStyle !== undefined && CARD_STYLES.has(p.cardStyle)) next.cardStyle = p.cardStyle;
  if (p.shape !== undefined && NOTE_SHAPES.has(p.shape)) next.shape = p.shape;
  if (p.collapsed !== undefined) next.collapsed = Boolean(p.collapsed);
  if (p.anonymous !== undefined) next.anonymous = Boolean(p.anonymous);
  if (p.pinned !== undefined && actor.role === 'admin') next.pinned = Boolean(p.pinned);
  if ('screenPin' in p) next.screenPin = sanitizeScreenPin(p.screenPin);
  if ('budget' in p) {
   if (p.budget === null || p.budget === '') delete next.budget;
   else if (Number.isFinite(Number(p.budget))) next.budget = Number(p.budget);
  }
  if ('effort' in p) {
   if (p.effort === null || p.effort === '') delete next.effort;
   else if (Number.isFinite(Number(p.effort))) next.effort = Number(p.effort);
  }
  if ('claimedBy' in p) {
   next.claimedBy =
    p.claimedBy && typeof p.claimedBy === 'object' && safeStr(p.claimedBy.name).trim()
     ? {
        id: clampText(safeStr(p.claimedBy.id || p.claimedBy.name), 80),
        name: clampText(safeStr(p.claimedBy.name).trim(), 60),
        at: Number(p.claimedBy.at) || at
       }
     : null;
  }
  if ('overLimit' in p) {
   if (p.overLimit) {
    next.overLimit = true;
    next.limitBadge = clampText(safeStr(p.limitBadge || 'Över gräns'), 48);
   } else {
    delete next.overLimit;
    delete next.limitBadge;
   }
  }
  if ('meta' in p) {
   const pm = pruneItemMeta(p.meta);
   if (pm) next.meta = pm;
   else delete next.meta;
  }
  const contentTouched =
   p.title !== undefined ||
   p.text !== undefined ||
   p.items !== undefined ||
   p.checklist !== undefined ||
   p.headers !== undefined ||
   p.rows !== undefined ||
   p.kind !== undefined ||
   p.qrUrl !== undefined ||
   p.qrCode !== undefined ||
   p.tags !== undefined;
  if (contentTouched && actor?.id) {
   next.contributorIds = [...new Set([...(Array.isArray(note.contributorIds) ? note.contributorIds : [note.authorId].filter(Boolean)), actor.id])];
   if (actor.name && actor.name !== next.authorName) {
    next.coAuthors = [...new Set([...(Array.isArray(note.coAuthors) ? note.coAuthors : []), actor.name])];
   }
  }
  const moved = p.x !== undefined || p.y !== undefined || p.w !== undefined || p.h !== undefined || 'screenPin' in p;
  if (next.screenPin) {
   next.sectionId = null;
  } else if (moved) {
   next.sectionId = sectionAt(state, next.x + next.w / 2, next.y + next.h / 2, next.tabId || 'tab_main');
   const target = next.sectionId ? state.sections[next.sectionId] : null;
   if (target?.locked && actor.role !== 'admin' && next.sectionId !== note.sectionId) return fail(`Sektionen ”${target.title}” är låst.`);
  }
  let nextState = withNote(state, next);
  const touchedNotes = [note.id];
  const touchedSections = [];
  if (moved) {
   for (const sid of new Set([note.sectionId, next.sectionId])) {
    if (!sid) continue;
    const arr = arrangeSection(nextState, sid);
    nextState = arr.state;
    touchedNotes.push(...arr.touchedNotes);
    if (arr.sectionChanged) touchedSections.push(sid);
   }
  }
  return {
   ok: true,
   state: nextState,
   touched: {notes: [...new Set(touchedNotes)], ...(touchedSections.length ? {sections: touchedSections} : {})}
  };
 },

 'note.delete'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const allowed = canEdit(state, note, actor);
  if (!allowed.ok) return allowed;
  if (actor.role !== 'admin' && !state.settings.allowMemberDelete && note.authorId !== actor.id) return fail('Du kan bara ta bort egna lappar.');
  const notes = {...state.notes};
  delete notes[op.id];
  const clusters = state.clusters.map(c => (c.noteIds.includes(op.id) ? {...c, noteIds: c.noteIds.filter(id => id !== op.id)} : c));
  const connectors = {...(state.connectors ?? {})};
  const removedConnectors = [];
  for (const c of Object.values(connectors)) {
   if (c.fromId === op.id || c.toId === op.id) {
    delete connectors[c.id];
    removedConnectors.push(c.id);
   }
  }
  const settings = state.settings.spotlight?.noteId === op.id ? {...state.settings, spotlight: null} : state.settings;
  return {
   ok: true,
   state: {...state, notes, clusters, connectors, settings},
   touched: {
    notes: [op.id],
    clusters: true,
    ...(removedConnectors.length ? {connectors: removedConnectors} : {}),
    ...(settings !== state.settings ? {settings: true} : {})
   }
  };
 },

 'note.claim'(state, op, actor, at) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const mode = state.settings.claimMode;
  if (mode === 'off' && actor.role !== 'admin') return fail('Claims är avstängda på det här boardet.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (note.claimedBy) return note.claimedBy.id === actor.id ? fail('Du har redan claimat lappen.') : fail(`${note.claimedBy.name} hann före!`);
  if (note.pinned && actor.role !== 'admin') return fail('Lappen är fastnålad av facilitatorn.');
  let notes = state.notes;
  const touched = [note.id];
  if (mode === 'single' && actor.role !== 'admin') {
   // Ett claim i taget: släpp det förra automatiskt.
   notes = {...notes};
   for (const n of Object.values(state.notes)) {
    if (n.claimedBy?.id === actor.id) {
     notes[n.id] = {...n, claimedBy: null};
     touched.push(n.id);
    }
   }
  } else if (state.settings.claimLimit > 0 && actor.role !== 'admin' && claimsOf(state, actor.id) >= state.settings.claimLimit) {
   return fail(`Du kan ha max ${state.settings.claimLimit} claims.`);
  }
  notes = {...notes, [note.id]: {...note, claimedBy: {id: actor.id, name: actor.name, at}, updatedAt: at}};
  return {ok: true, state: {...state, notes}, touched: {notes: touched}};
 },

 'note.release'(state, op, actor, at) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (!note.claimedBy) return fail('Lappen är inte claimad.');
  if (note.claimedBy.id !== actor.id && actor.role !== 'admin') return fail('Bara den som claimat eller facilitatorn kan släppa lappen.');
  return {ok: true, state: withNote(state, {...note, claimedBy: null, updatedAt: at}), touched: {notes: [note.id]}};
 },

 'note.pick'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (state.settings.pickMode === 'off') return fail('Röstning är inte aktiverad på det här boardet.');
  if (state.settings.ghost) return fail('Vänta tills lapparna är avslöjade.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (note.picks.includes(actor.id)) return fail('Du har redan röstat på den här.');
  const left = picksLeft(state, actor.id, note.sectionId);
  if (!left) {
   const where = state.settings.pickMode === 'section' ? ' i den här sektionen' : '';
   return fail(`Dina röster${where} är slut – ta tillbaka en röst först.`);
  }
  return {ok: true, state: withNote(state, {...note, picks: [...note.picks, actor.id]}), touched: {notes: [note.id]}};
 },

 'note.unpick'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (!note.picks.includes(actor.id)) return fail('Du har inte röstat på den här.');
  if (state.closedAt) return fail('Boardet är stängt.');
  return {ok: true, state: withNote(state, {...note, picks: note.picks.filter(p => p !== actor.id)}), touched: {notes: [note.id]}};
 },

 'note.points.set'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (state.settings.pickMode !== 'points') return fail('100-poängsläge är inte aktivt.');
  if (state.settings.ghost) return fail('Vänta tills lapparna är avslöjade.');
  if (state.closedAt) return fail('Boardet är stängt.');
  const pts = Math.max(0, Math.round(Number(op.points) || 0));
  const currentPts = Number(note.points?.[actor.id]) || 0;
  const remaining = pointsLeft(state, actor.id) ?? 0;
  if (pts - currentPts > remaining) return fail(`Det räcker inte (${remaining} p kvar av ${state.settings.pointBudget ?? 100}).`);
  const nextPoints = {...(note.points ?? {})};
  if (pts === 0) delete nextPoints[actor.id];
  else nextPoints[actor.id] = pts;
  return {ok: true, state: withNote(state, {...note, points: nextPoints}), touched: {notes: [note.id]}};
 },

 'note.merge'(state, op, actor, at) {
  const keep = state.notes[op.keepId ?? op.targetId];
  const drop = state.notes[op.dropId ?? op.sourceId];
  if (!keep || !drop || keep.id === drop.id) return fail('Välj två olika lappar att slå ihop.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (actor.role !== 'admin' && actor.id !== keep.authorId && actor.id !== drop.authorId) {
   return fail('Bara facilitatorn eller en av författarna kan slå ihop lapparna.');
  }
  const keepText = keep.text.trim();
  const dropText = drop.text.trim();
  let mergedText = keep.text;
  const suppliedText = op.text ?? op.mergedText;
  if (typeof suppliedText === 'string' && suppliedText.trim()) {
   mergedText = clampText(suppliedText, LIMITS.text);
  } else if (dropText && keepText.toLowerCase() !== dropText.toLowerCase() && !keepText.toLowerCase().includes(dropText.toLowerCase())) {
   mergedText = clampText(keepText ? `${keepText}\n— ${dropText}` : dropText, LIMITS.text);
  }
  const coAuthors = [...new Set([keep.authorName, ...(keep.coAuthors ?? []), drop.authorName, ...(drop.coAuthors ?? [])])];
  const picks = [...new Set([...(keep.picks ?? []), ...(drop.picks ?? [])])];
  const points = {...(keep.points ?? {})};
  for (const [uid, val] of Object.entries(drop.points ?? {})) points[uid] = (points[uid] ?? 0) + (Number(val) || 0);
  const reactions = {...(keep.reactions ?? {})};
  for (const [em, users] of Object.entries(drop.reactions ?? {})) {
   reactions[em] = [...new Set([...(reactions[em] ?? []), ...users])];
  }
  const comments = [...(keep.comments ?? []), ...(drop.comments ?? [])].sort((a, b) => a.createdAt - b.createdAt);
  const mergedMeta = mergeItemMetaList([keep.meta, drop.meta]);
  const notes = {...state.notes};
  delete notes[drop.id];
  notes[keep.id] = {
   ...keep,
   text: mergedText,
   coAuthors,
   picks,
   points,
   reactions,
   comments,
   ...(mergedMeta ? {meta: mergedMeta} : {}),
   claimedBy: keep.claimedBy ?? drop.claimedBy ?? null,
   updatedAt: at
  };
  const connectors = {...(state.connectors ?? {})};
  const touchedConnectors = [];
  const seenPairs = new Set();
  for (const c of Object.values(connectors)) {
   const fromId = c.fromId === drop.id ? keep.id : c.fromId;
   const toId = c.toId === drop.id ? keep.id : c.toId;
   const pairKey = `${fromId}->${toId}`;
   if (fromId === toId || seenPairs.has(pairKey)) {
    delete connectors[c.id];
    touchedConnectors.push(c.id);
    continue;
   }
   seenPairs.add(pairKey);
   if (fromId !== c.fromId || toId !== c.toId) {
    connectors[c.id] = {...c, fromId, toId};
    touchedConnectors.push(c.id);
   }
  }
  const clusters = state.clusters.map(c => ({
   ...c,
   noteIds: [...new Set(c.noteIds.map(nid => (nid === drop.id ? keep.id : nid)))]
  }));
  let next = {...state, notes, connectors, clusters};
  const arranged = arrangeSection(next, keep.sectionId);
  next = arranged.state;
  return {
   ok: true,
   state: next,
   touched: {
    notes: [...new Set([keep.id, drop.id, ...arranged.touchedNotes])],
    ...(touchedConnectors.length ? {connectors: touchedConnectors} : {}),
    clusters: true
   }
  };
 },

 'note.react'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const current = note.reactions[op.emoji] ?? [];
  if (!REACTIONS.includes(op.emoji) && !current.includes(actor.id)) return fail('Okänd reaktion.');
  const nextList = current.includes(actor.id) ? current.filter(id => id !== actor.id) : [...current, actor.id];
  const reactions = {...note.reactions, [op.emoji]: nextList};
  if (!nextList.length) delete reactions[op.emoji];
  return {ok: true, state: withNote(state, {...note, reactions}), touched: {notes: [note.id]}};
 },

 'note.comment.add'(state, op, actor, at) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  if (state.closedAt) return fail('Boardet är stängt.');
  if (note.hidden && note.authorId !== actor.id) return fail('Vänta tills lappen är avslöjad.');
  const text = clampText(op.text, 600).trim();
  if (!text) return fail('Skriv en kommentar.');
  const comments = note.comments ?? [];
  if (comments.length >= 100) return fail('Max 100 kommentarer per lapp.');
  const id = isId(op.commentId) ? op.commentId : newId('cm');
  if (comments.some(c => c.id === id)) return fail('Kommentaren finns redan.');
  const visibility = ['all', 'author', 'private'].includes(op.visibility) ? op.visibility : 'all';
  const comment = {id, authorId: actor.id, authorName: actor.name, text, visibility, createdAt: at};
  return {ok: true, state: withNote(state, {...note, comments: [...comments, comment]}), touched: {notes: [note.id]}};
 },

 'note.comment.delete'(state, op, actor) {
  const note = state.notes[op.id];
  if (!note) return fail('Lappen finns inte.');
  const comments = note.comments ?? [];
  const target = comments.find(c => c.id === op.commentId);
  if (!target) return fail('Kommentaren finns inte.');
  if (target.authorId !== actor.id && !(actor.role === 'admin' && target.visibility !== 'private')) {
   return fail('Du får bara ta bort egna kommentarer.');
  }
  return {
   ok: true,
   state: withNote(state, {...note, comments: comments.filter(c => c.id !== op.commentId)}),
   touched: {notes: [note.id]}
  };
 }
};

for (const metaOpType of ITEM_META_OP_TYPES) {
 NOTE_OPS[metaOpType] = handleBoardNoteMetaOp;
}
