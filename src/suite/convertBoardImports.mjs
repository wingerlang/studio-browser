// Konverterare till Concept | Board: Pulse -> Board och Mind -> Board.

import {computeChoiceStats, computeScaleStats, computeWordFrequencies} from '../pulse/model.mjs';
import {arrangeSection, createBoardState} from '../whiteboard/model.mjs';

function buildImportedNote(actor, timestamp, fields) {
 return {
  title: '',
  text: '',
  authorId: actor.id,
  authorName: actor.name,
  coAuthors: [],
  createdAt: timestamp,
  updatedAt: timestamp,
  claimedBy: null,
  picks: [],
  points: {},
  reactions: {},
  comments: [],
  pinned: false,
  hidden: false,
  cluster: null,
  tags: [],
  font: 'consid',
  cardStyle: 'solid',
  collapsed: false,
  anonymous: false,
  ...fields
 };
}

/**
 * Konvertera en Concept | Pulse-session till ett komplett Concept | Board-dokument.
 */
export function pulseToBoardState(pulseDoc, {id = `b_${Date.now().toString(36)}`, actor = {id: 'sys', name: 'Concept'}} = {}) {
 const title = pulseDoc?.title ? `${pulseDoc.title} (Board)` : 'Konverterad Puls';
 let board = createBoardState({id, title});
 if (pulseDoc?.watermark) {
  board.settings.watermark = pulseDoc.watermark;
 }

 const now = Date.now();
 const questions = Object.values(pulseDoc?.questions ?? {});
 let secX = 40;
 let noteSeq = 1;

 for (let qIdx = 0; qIdx < questions.length; qIdx++) {
  const q = questions[qIdx];
  const secId = `sec_p_${qIdx + 1}`;
  board.sections[secId] = {
   id: secId,
   title: q.prompt || `Fråga ${qIdx + 1}`,
   hint: q.kind === 'wordcloud' ? 'Importerat ordmoln' : q.kind === 'choice' ? 'Importerad omröstning' : 'Importerad skala',
   x: secX,
   y: 40,
   w: 520,
   h: 460,
   color: qIdx % 2 === 0 ? '#a5d8ff' : '#d8f5a2',
   pickLimit: null,
   locked: false,
   layout: 'grid',
   autoGrow: true
  };

  if (q.kind === 'wordcloud') {
   const words = computeWordFrequencies(pulseDoc?.responses ?? [], q.id);
   words.forEach((w, i) => {
    const nid = `n_p_${noteSeq++}`;
    const customColor = pulseDoc?.wordColors?.[w.word.toLowerCase()];
    board.notes[nid] = buildImportedNote(actor, now + noteSeq, {
     id: nid,
     kind: 'note',
     title: w.word,
     text: w.word,
     pulseVotes: w.count,
     color: customColor || '#fff3a8',
     x: secX + 24 + (i % 2) * 224,
     y: 120 + Math.floor(i / 2) * 168,
     w: 200,
     h: 140,
     sectionId: secId,
     tags: ['pulse']
    });
   });
  } else if (q.kind === 'choice') {
   const stats = computeChoiceStats(q, pulseDoc?.responses ?? []);
   stats.forEach((c, i) => {
    const nid = `n_p_${noteSeq++}`;
    board.notes[nid] = buildImportedNote(actor, now + noteSeq, {
     id: nid,
     kind: 'ticket',
     title: c.label,
     text: `${c.count} röster (${c.pct}%)`,
     color: '#b2f2bb',
     x: secX + 24 + (i % 2) * 236,
     y: 120 + Math.floor(i / 2) * 168,
     w: 220,
     h: 140,
     sectionId: secId,
     tags: ['pulse']
    });
   });
  } else {
   const st = computeScaleStats(pulseDoc?.responses ?? [], q.id, q.min, q.max);
   const nid = `n_p_${noteSeq++}`;
   board.notes[nid] = buildImportedNote(actor, now + noteSeq, {
    id: nid,
    kind: 'note',
    title: `Snitt: ${st.avg} / ${q.max}`,
    text: `${st.count} inskickade svar`,
    color: '#ffd8be',
    x: secX + 24,
    y: 120,
    w: 240,
    h: 140,
    sectionId: secId,
    tags: ['pulse']
   });
  }

  secX += 560;
  board = arrangeSection(board, secId).state;
 }

 // Preserve shared headings/texts created inside Pulse
 for (const ann of Object.values(pulseDoc?.annotations ?? {})) {
  const nid = `n_ann_${noteSeq++}`;
  board.notes[nid] = buildImportedNote(actor, now + noteSeq, {
   id: nid,
   kind: ann.kind === 'heading' ? 'heading' : 'text',
   title: '',
   text: ann.text || '',
   color: ann.color || '#18181b',
   x: 40 + (Number(ann.x) || 0),
   y: 540 + (Number(ann.y) || 0),
   w: ann.kind === 'heading' ? 360 : 280,
   h: ann.kind === 'heading' ? 60 : 96,
   sectionId: null,
   tags: []
  });
 }

 return board;
}

/**
 * Konvertera en Concept | Mind-tankekarta till ett Concept | Board-dokument.
 */
export function mindToBoardState(mindDoc, {id = `b_${Date.now().toString(36)}`, actor = {id: 'sys', name: 'Concept'}} = {}) {
 const title = mindDoc?.title ? `${mindDoc.title} (Board)` : 'Konverterad Mindmap';
 const board = createBoardState({id, title});
 const nodes = Object.values(mindDoc?.nodes ?? {});
 const rootId = mindDoc?.rootId || 'root';
 const branches = nodes.filter(n => n.parentId === rootId);
 const now = Date.now();
 let secX = 40;
 let noteSeq = 1;

 for (let i = 0; i < branches.length; i++) {
  const br = branches[i];
  const secId = `sec_m_${i + 1}`;
  board.sections[secId] = {
   id: secId,
   title: br.text || `Gren ${i + 1}`,
   hint: 'Från Concept | Mind',
   x: secX,
   y: 40,
   w: 440,
   h: 420,
   color: '#a5d8ff',
   pickLimit: null,
   locked: false,
   layout: 'grid',
   autoGrow: true
  };
  const children = nodes.filter(n => n.parentId === br.id);
  const items = children.length ? children : [br];
  items.forEach((nd, j) => {
   const nid = `n_m_${noteSeq++}`;
   board.notes[nid] = buildImportedNote(actor, now + noteSeq, {
    id: nid,
    kind: 'note',
    title: '',
    text: nd.text || 'Nod',
    color: '#fff3a8',
    x: secX + 24 + (j % 2) * 204,
    y: 112 + Math.floor(j / 2) * 150,
    w: 190,
    h: 130,
    sectionId: secId,
    tags: ['mind']
   });
  });
  secX += 480;
 }
 return board;
}
