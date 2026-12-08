// Additiv 3-stegs åtkomstmodell ("Allt är dokument"): Privat -> Inbjudna -> Publik (live-session).
// Designad enligt docs/data-integrity-and-sync-masterplan.md: dokument utan `access`-fält
// fungerar sömlöst som tidigare (legacyDefaultMode).

export const ACCESS_MODES = ['private', 'invite', 'public'];
export const ACCESS_INVITE_ROLES = ['admin', 'editor', 'viewer'];
export const ACCESS_GUEST_ROLES = ['member', 'viewer'];

const cleanStr = (v, max = 160) =>
 String(v ?? '')
  .trim()
  .slice(0, max);

const cleanEmail = v => cleanStr(v, 160).toLowerCase();

function normalizeInvites(list) {
 if (!Array.isArray(list)) return [];
 const out = [];
 const seen = new Set();
 for (const entry of list) {
  const raw = typeof entry === 'string' ? {email: entry} : entry;
  if (!raw || typeof raw !== 'object') continue;
  const userId = raw.userId ? cleanStr(raw.userId, 120) : '';
  const email = raw.email ? cleanEmail(raw.email) : '';
  if (!userId && !email) continue;
  const key = userId ? `u:${userId}` : `e:${email}`;
  if (seen.has(key)) continue;
  seen.add(key);
  out.push({
   ...(userId ? {userId} : {}),
   ...(email ? {email} : {}),
   role: ACCESS_INVITE_ROLES.includes(raw.role) ? raw.role : 'editor',
   addedAt: Number.isFinite(Number(raw.addedAt)) ? Number(raw.addedAt) : Date.now()
  });
 }
 return out;
}

function normalizePublicSession(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const sessionId = cleanStr(raw.sessionId, 80);
 if (!sessionId) return null;
 return {
  sessionId,
  code: cleanStr(raw.code, 16).toUpperCase(),
  openedAt: Number.isFinite(Number(raw.openedAt)) ? Number(raw.openedAt) : Date.now(),
  expiresAt: Number.isFinite(Number(raw.expiresAt)) ? Number(raw.expiresAt) : null,
  guestRole: ACCESS_GUEST_ROLES.includes(raw.guestRole) ? raw.guestRole : 'member',
  allowAnonymous: raw.allowAnonymous !== false
 };
}

/** Skapar en ny additiv DocumentAccess-post. */
export function createDocumentAccess({mode = 'private', ownerId = '', invites = [], publicSession = null} = {}) {
 return {
  mode: ACCESS_MODES.includes(mode) ? mode : 'private',
  ownerId: cleanStr(ownerId, 120),
  invites: normalizeInvites(invites),
  publicSession: normalizePublicSession(publicSession),
  legacy: false
 };
}

/** Normaliserar ett dokumentets `access`-fält; saknat fält ger bakåtkompatibelt legacy-läge. */
export function normalizeDocumentAccess(raw, {legacyDefaultMode = 'public'} = {}) {
 if (!raw || typeof raw !== 'object') {
  return {
   mode: ACCESS_MODES.includes(legacyDefaultMode) ? legacyDefaultMode : 'public',
   ownerId: '',
   invites: [],
   publicSession: null,
   legacy: true
  };
 }
 return {
  mode: ACCESS_MODES.includes(raw.mode) ? raw.mode : 'private',
  ownerId: cleanStr(raw.ownerId, 120),
  invites: normalizeInvites(raw.invites),
  publicSession: normalizePublicSession(raw.publicSession),
  legacy: Boolean(raw.legacy)
 };
}

/** Tänder publikt live-läge med ny sessionId (ogiltigförklarar automatiskt gamla gäst-JWT:er). */
export function openPublicSession(access, {sessionId = '', code = '', guestRole = 'member', allowAnonymous = true, expiresAt = null, now = Date.now()} = {}) {
 const base = normalizeDocumentAccess(access, {legacyDefaultMode: 'private'});
 const sid = cleanStr(sessionId, 80) || `ps_${now.toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
 return {
  ...base,
  legacy: false,
  mode: 'public',
  publicSession: {
   sessionId: sid,
   code: cleanStr(code || base.publicSession?.code || '', 16).toUpperCase(),
   openedAt: now,
   expiresAt: expiresAt && Number.isFinite(Number(expiresAt)) ? Number(expiresAt) : null,
   guestRole: ACCESS_GUEST_ROLES.includes(guestRole) ? guestRole : 'member',
   allowAnonymous: allowAnonymous !== false
  }
 };
}

/** Stänger live-läget och nollställer publicSession medan dokumentet lever kvar orört. */
export function closePublicSession(access, {fallbackMode = null} = {}) {
 const base = normalizeDocumentAccess(access, {legacyDefaultMode: 'private'});
 const nextMode =
  fallbackMode && fallbackMode !== 'public' && ACCESS_MODES.includes(fallbackMode) ? fallbackMode : base.invites.length > 0 ? 'invite' : 'private';
 return {
  ...base,
  legacy: false,
  mode: nextMode,
  publicSession: null
 };
}

/**
 * Kontrollerar om en identitet får ansluta till dokumentet och vilken roll den får.
 * Returnerar {allowed: boolean, role?: 'admin'|'member'|'viewer', reason?: string}.
 */
export function canAccessDocument(accessInput, {identity = null, isAdminKey = false, tokenSessionId = null, now = Date.now()} = {}) {
 const access = normalizeDocumentAccess(accessInput);
 if (isAdminKey) return {allowed: true, role: 'admin'};
 const idStr = cleanStr(identity?.id, 140);
 const rawId = idStr.replace(/^t:/, '');
 const email = cleanEmail(identity?.email || '');
 const isGuest = !idStr || idStr.startsWith('g:') || identity?.via === 'name';

 if (access.ownerId && (idStr === access.ownerId || rawId === access.ownerId)) {
  return {allowed: true, role: 'admin'};
 }
 if (access.mode === 'private') {
  if (!access.ownerId && identity?.role === 'admin' && !isGuest) return {allowed: true, role: 'admin'};
  return {allowed: false, reason: 'Dokumentet är privat.'};
 }
 if (identity?.role === 'admin' && !isGuest) {
  return {allowed: true, role: 'admin'};
 }

 if (access.mode === 'invite') {
  if (isGuest) return {allowed: false, reason: 'Dokumentet är endast öppet för inbjudna.'};
  const match = access.invites.find(inv => (inv.userId && (inv.userId === idStr || inv.userId === rawId)) || (inv.email && email && inv.email === email));
  if (!match) return {allowed: false, reason: 'Du är inte inbjuden till detta dokument.'};
  return {allowed: true, role: match.role === 'admin' ? 'admin' : match.role === 'viewer' ? 'viewer' : 'member'};
 }

 // mode === 'public'
 if (access.legacy && !access.publicSession) {
  return {allowed: true, role: identity?.role === 'admin' ? 'admin' : identity?.role === 'viewer' ? 'viewer' : 'member'};
 }
 if (!access.publicSession) {
  return {allowed: false, reason: 'Live-sessionen har avslutats.'};
 }
 if (access.publicSession.expiresAt && now > access.publicSession.expiresAt) {
  return {allowed: false, reason: 'Live-sessionen har löpt ut.'};
 }
 if (tokenSessionId && tokenSessionId !== access.publicSession.sessionId) {
  return {allowed: false, reason: 'Gammal live-session — skanna den nya QR-koden.'};
 }
 if (!access.publicSession.allowAnonymous && isGuest) {
  return {allowed: false, reason: 'Inloggning krävs för denna session.'};
 }
 return {
  allowed: true,
  role: identity?.role === 'admin' ? 'admin' : identity?.role === 'viewer' ? 'viewer' : access.publicSession.guestRole || 'member'
 };
}

/** Returnerar en säker sammanfattning av åtkomsten för klientens Dokument-bar. */
export function summarizeAccessForClient(accessInput, {isAdmin = false, fallbackCode = ''} = {}) {
 const access = normalizeDocumentAccess(accessInput);
 const publicActive = access.mode === 'public' && (access.legacy || Boolean(access.publicSession));
 return {
  mode: access.mode,
  legacy: Boolean(access.legacy),
  publicActive,
  code: access.mode === 'public' ? access.publicSession?.code || cleanStr(fallbackCode, 16) : '',
  guestRole: access.publicSession?.guestRole || 'member',
  allowAnonymous: access.publicSession?.allowAnonymous ?? true,
  inviteCount: access.invites.length,
  ...(isAdmin ? {ownerId: access.ownerId, invites: access.invites} : {})
 };
}
