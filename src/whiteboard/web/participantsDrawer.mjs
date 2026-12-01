// Rena hjälpfunktioner för Whiteboardens högra deltagarlista & bidragsmarkering.

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const initials = name =>
 String(name ?? '?')
  .split(/\s+/)
  .map(w => w.match(/\p{L}|\p{N}/u)?.[0] ?? '')
  .join('')
  .slice(0, 2)
  .toUpperCase() || '?';

/**
 * Avgör om ett kort (lapp, rubrik, text, checklista, tabell, ticket) tillhör eller har redigerats/kommenterats av deltagaren.
 */
export function noteMatchesParticipant(note, person) {
 if (!note || !person) return false;
 if (note.masked || note.anonymous) return false;
 const pid = person.id;
 const pname = person.name;
 if (pid) {
  if (note.authorId === pid) return true;
  if (Array.isArray(note.contributorIds) && note.contributorIds.includes(pid)) return true;
  if (note.claimedBy?.id === pid) return true;
  if (Array.isArray(note.comments) && note.comments.some(c => c.authorId === pid)) return true;
 }
 if (pname) {
  if (note.authorName === pname) return true;
  if (Array.isArray(note.coAuthors) && note.coAuthors.includes(pname)) return true;
  if (note.claimedBy?.name === pname) return true;
  if (Array.isArray(note.comments) && note.comments.some(c => c.authorName === pname)) return true;
 }
 return false;
}

export function embedMatchesParticipant(embed, person) {
 if (!embed || !person) return false;
 return Boolean(person.id && embed.authorId === person.id);
}

/**
 * Samlar alla deltagare (online + alla som skapat, redigerat eller kommenterat på boardet).
 */
export function collectParticipants(doc, rtPeers, me) {
 const map = new Map();
 const byName = new Map();

 const ensure = ({id, name, color = '#38bdf8', role = 'member', online = false, cid = null}) => {
  const key = id || (name ? `name:${name}` : null);
  if (!key) return null;
  let rec = map.get(key) || (name ? byName.get(name) : null);
  if (!rec) {
   rec = {
    id: key,
    name: name || 'Deltagare',
    color,
    role,
    online: Boolean(online),
    cid: cid || null,
    isMe: Boolean(me?.id && key === me.id),
    createdCount: 0,
    editedCount: 0,
    commentCount: 0,
    totalCount: 0
   };
   map.set(key, rec);
   if (name && !byName.has(name)) byName.set(name, rec);
  } else {
   if (online) rec.online = true;
   if (cid && !rec.cid) rec.cid = cid;
   if (role === 'admin') rec.role = 'admin';
   if (color && color !== '#38bdf8') rec.color = color;
   if (me?.id && rec.id === me.id) rec.isMe = true;
  }
  return rec;
 };

 if (me?.id) {
  ensure({id: me.id, name: me.name, color: me.color || '#38bdf8', role: me.role, online: true, cid: me.cid});
 }

 for (const p of Object.values(doc?.people ?? {})) {
  ensure({id: p.id, name: p.name, color: p.color, role: p.role, online: false});
 }

 if (rtPeers) {
  for (const p of rtPeers.values()) {
   ensure({id: p.id, name: p.name, color: p.color, role: p.role, online: true, cid: p.cid});
  }
 }

 for (const n of Object.values(doc?.notes ?? {})) {
  if (n.masked || n.anonymous) continue;
  const authorRec = ensure({id: n.authorId, name: n.authorName});
  if (authorRec) authorRec.createdCount += 1;

  for (const cid of n.contributorIds ?? []) {
   if (cid && cid !== n.authorId) {
    const edRec = ensure({id: cid, name: doc?.people?.[cid]?.name || cid});
    if (edRec) edRec.editedCount += 1;
   }
  }
  for (const coName of n.coAuthors ?? []) {
   if (coName && coName !== n.authorName) {
    const matched = byName.get(coName) || ensure({id: `name:${coName}`, name: coName});
    const trackedById = matched && Array.isArray(n.contributorIds) && n.contributorIds.includes(matched.id);
    if (matched && !trackedById) matched.editedCount += 1;
   }
  }
  for (const c of n.comments ?? []) {
   const cmRec = ensure({id: c.authorId, name: c.authorName});
   if (cmRec) cmRec.commentCount += 1;
  }
 }

 for (const emb of Object.values(doc?.embeds ?? {})) {
  if (emb?.authorId) {
   const rec = ensure({id: emb.authorId, name: doc?.people?.[emb.authorId]?.name || 'Inbäddning'});
   if (rec) rec.createdCount += 1;
  }
 }

 const list = [...map.values()].map(r => ({
  ...r,
  totalCount: r.createdCount + r.editedCount + r.commentCount
 }));

 list.sort((a, b) => {
  if (a.online !== b.online) return a.online ? -1 : 1;
  if (a.isMe !== b.isMe) return a.isMe ? -1 : 1;
  if (a.totalCount !== b.totalCount) return b.totalCount - a.totalCount;
  return a.name.localeCompare(b.name, 'sv');
 });
 return list;
}

export function renderParticipantsDrawerHtml({
 participants,
 selectedId,
 pinned,
 anonymousMode,
 followingId,
 isAdmin = false,
 spotlightActive = false,
 groupsOpen = false,
 tabCount = 1,
 teamCount = 2,
 teamsHidden = true
}) {
 const onlineCount = participants.filter(p => p.online).length;
 const safeTeams = Math.max(2, Math.min(6, Number(teamCount) || 2));
 const rows = participants.length
  ? participants
     .map(p => {
      const isSelected = selectedId === p.id;
      const label = anonymousMode ? (p.isMe ? `${p.name} (du)` : 'Anonym') : p.name;
      const summary = [
       p.createdCount ? `${p.createdCount} skapade` : '',
       p.editedCount ? `${p.editedCount} redigerade` : '',
       p.commentCount ? `${p.commentCount} komm.` : ''
      ]
       .filter(Boolean)
       .join(' · ');
      const followBtn =
       p.online && p.cid && !p.isMe && !anonymousMode
        ? `<button type="button" class="pd-follow${followingId === p.cid ? ' on' : ''}" data-person-follow="${esc(p.cid)}" title="Följ markör">${followingId === p.cid ? 'Följer' : 'Följ'}</button>`
        : '';
      return `<div class="pd-row${isSelected ? ' on' : ''}">
       <button type="button" class="pd-pick" ${anonymousMode ? 'disabled aria-disabled="true" title="Anonymt läge aktivt"' : `data-person-pick="${esc(p.id)}"`} aria-pressed="${isSelected ? 'true' : 'false'}">
        <span class="pd-avatar" style="--c:${esc(anonymousMode ? '#64748b' : p.color)}">${esc(anonymousMode ? '?' : initials(label))}${p.online ? '<i class="pd-online" title="Online"></i>' : ''}</span>
        <span class="pd-info">
         <strong>${esc(label)}${p.role === 'admin' && !anonymousMode ? ' <span class="pd-role">värd</span>' : ''}</strong>
         <small>${anonymousMode ? (p.online ? 'Aktiv i rummet' : 'Deltagare') : summary || (p.online ? 'Aktiv just nu' : 'Deltagare')}</small>
        </span>
        <span class="pd-count" title="Totalt antal bidrag">${anonymousMode ? '·' : p.totalCount}</span>
       </button>
       ${followBtn}
      </div>`;
     })
     .join('')
  : '<p class="pd-empty">Inga deltagare registrerade ännu.</p>';

 const facBar = isAdmin
  ? `<div class="pd-fac-bar" role="group" aria-label="Facilitatorkontroller">
   <button type="button" class="btn sm" data-pd-act="summon" title="Flytta alla deltagares vy hit">Samla alla hit</button>
   <button type="button" class="btn sm${spotlightActive ? ' on' : ''}" data-pd-act="spotlight" title="Fokusera gruppen på toppvalet">${spotlightActive ? 'Avsluta Spotlight' : 'Spotlight'}</button>
   <button type="button" class="btn sm" data-pd-act="celebrate" title="Skicka konfetti till alla">Konfetti</button>
   <button type="button" class="btn sm${groupsOpen ? ' on' : ''}" data-pd-act="groups-toggle" aria-expanded="${groupsOpen ? 'true' : 'false'}" title="Dela upp deltagare i lag">Grupper</button>
  </div>${
   groupsOpen
    ? `<div class="pd-groups-box">
     <div class="pd-groups-row">
      <label class="pd-groups-lbl"><span>Lag</span><select data-pd-team-count aria-label="Antal lag">${[2, 3, 4, 5, 6].map(n => `<option value="${n}"${n === safeTeams ? ' selected' : ''}>${n} lag</option>`).join('')}</select></label>
      <label class="pd-groups-chk"><input type="checkbox" data-pd-teams-hidden ${teamsHidden ? 'checked' : ''}> Dölj flikar för övriga</label>
     </div>
     <div class="pd-groups-acts">
      <button type="button" class="btn sm primary" data-pd-act="teams-tabs">Lagflikar</button>
      <button type="button" class="btn sm" data-pd-act="teams-sections">Lagsektioner</button>
      ${tabCount > 1 ? '<button type="button" class="btn sm" data-pd-act="teams-merge">Merga hit</button>' : ''}
     </div>
    </div>`
    : ''
  }`
  : '';

 return `<div class="pd-head">
  <div>
   <strong>Deltagare (${participants.length})</strong>
   <small>${onlineCount} online · ${anonymousMode ? 'Anonymt läge aktivt' : 'Klicka för att markera bidrag'}</small>
  </div>
  <div class="pd-head-acts">
   <button type="button" class="mini${pinned ? ' on' : ''}" data-pd-act="pin" aria-pressed="${pinned ? 'true' : 'false'}" title="Lås panel öppen">${pinned ? 'Fäst' : 'Fäst'}</button>
   <button type="button" class="mini" data-pd-act="close" aria-label="Stäng deltagarlista">×</button>
  </div>
 </div>
 ${facBar}
 ${selectedId ? `<div class="pd-active-bar"><button type="button" class="btn sm" data-pd-act="clear-filter">Visa allas bidrag</button></div>` : ''}
 <div class="pd-list" role="list">${rows}</div>`;
}
