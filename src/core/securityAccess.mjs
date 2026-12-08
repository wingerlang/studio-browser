// Granulär ReBAC-säkerhet (Principals, etiketter och åtkomstutvärdering) för Concept Core v2.

import {getAncestors, getNode, resolveRefTarget} from './node.mjs';

export const SECURITY_ACTIONS = Object.freeze(['READ', 'WRITE', 'SHARE', 'PRESENT', 'DECLASSIFY']);
export const PRINCIPAL_KINDS = Object.freeze(['user', 'group', 'org_unit', 'role', 'external_guest']);
export const DENY_MODES = Object.freeze(['invisible', 'redacted']);

/**
 * Skapar en katalog över Principals (användare, grupper, org-enheter, roller, externa gäster).
 * @param {Array<{ id: string, kind?: string, parentIds?: string[], label?: string }>} [principals]
 */
export function createPrincipalDirectory(principals = []) {
 const directory = {
  principals: new Map()
 };
 for (const p of principals) {
  addPrincipal(directory, p);
 }
 return directory;
}

/**
 * Registrerar eller uppdaterar en Principal i katalogen.
 * @param {ReturnType<typeof createPrincipalDirectory>} directory
 * @param {{ id: string, kind?: string, parentIds?: string[], label?: string, email?: string }} principal
 */
export function addPrincipal(directory, principal) {
 if (!principal || !principal.id) {
  throw new Error('Principal måste ha ett id.');
 }
 const id = String(principal.id).trim();
 const kind = PRINCIPAL_KINDS.includes(principal.kind) ? principal.kind : 'user';
 const parentIds = Array.isArray(principal.parentIds) ? [...new Set(principal.parentIds.map(v => String(v ?? '').trim()).filter(v => v && v !== id))] : [];
 const entry = {
  id,
  kind,
  parentIds,
  label: String(principal.label ?? id)
 };
 directory.principals.set(id, entry);
 return entry;
}

function isExternalGuestPrincipal(directory, principalId) {
 const entry = directory?.principals?.get(principalId);
 if (entry) return entry.kind === 'external_guest';
 const idStr = String(principalId || '').trim();
 return idStr.startsWith('g:') || idStr.startsWith('guest:') || idStr.startsWith('external_guest:');
}

/**
 * Expanderar en Principal transitivt uppåt genom `parentIds` med cykelskydd.
 * En `external_guest` får ALDRIG `'authenticated'` i sin expanderade mängd.
 * @param {ReturnType<typeof createPrincipalDirectory> | null | undefined} directory
 * @param {string} principalId
 * @returns {Set<string>}
 */
export function expandPrincipalIds(directory, principalId) {
 const id = String(principalId ?? '').trim();
 const out = new Set();
 if (!id) return out;

 const guest = isExternalGuestPrincipal(directory, id);
 const queue = [id];
 while (queue.length > 0) {
  const cur = queue.shift();
  if (!cur || out.has(cur)) continue;
  if (guest && cur === 'authenticated') continue;
  out.add(cur);
  const entry = directory?.principals?.get(cur);
  if (!entry) continue;
  for (const pid of entry.parentIds) {
   if (!out.has(pid)) queue.push(pid);
  }
 }

 if (!guest) {
  out.add('authenticated');
 }
 out.delete('');
 return out;
}

/**
 * Skapar ett register över säkerhetsetiketter (t.ex. "LÖN", "STYRELSE", "KUNDHEMLIG").
 * @param {Array<Record<string, any>>} [labels]
 */
export function createLabelRegistry(labels = []) {
 const registry = {
  labels: new Map()
 };
 for (const lbl of labels) {
  registerLabel(registry, /** @type {Parameters<typeof registerLabel>[1]} */ (lbl));
 }
 return registry;
}

/**
 * Registrerar en säkerhetsetikett med defaultDenyMode och globala regler.
 * @param {ReturnType<typeof createLabelRegistry>} registry
 * @param {{ id: string, displayName?: string, defaultDenyMode?: 'invisible' | 'redacted', restricted?: boolean, rules?: Array<{ principalId: string, effect: 'ALLOW' | 'DENY', actions: string[] }> }} spec
 */
export function registerLabel(registry, spec) {
 if (!spec || !spec.id) {
  throw new Error('SecurityLabel måste ha ett id.');
 }
 const id = String(spec.id).trim();
 const rules = Array.isArray(spec.rules)
  ? spec.rules
     .filter(r => r && r.principalId)
     .map(r => ({
      principalId: String(r.principalId).trim(),
      effect: r.effect === 'DENY' ? 'DENY' : 'ALLOW',
      actions: Array.isArray(r.actions) ? [...new Set(r.actions.map(a => String(a).trim()))] : ['READ']
     }))
  : [];
 const entry = {
  id,
  displayName: String(spec.displayName ?? id),
  defaultDenyMode: DENY_MODES.includes(spec.defaultDenyMode) ? spec.defaultDenyMode : 'redacted',
  restricted: spec.restricted !== false,
  rules
 };
 registry.labels.set(id, entry);
 return entry;
}

function ruleMatches(rule, expandedPrincipals, action) {
 if (!rule || !expandedPrincipals.has(rule.principalId)) return false;
 return Array.isArray(rule.actions) && (rule.actions.includes(action) || rule.actions.includes('*'));
}

export function strictestDenyMode(modes) {
 return modes.includes('invisible') ? 'invisible' : 'redacted';
}

function collectRuleChain(graph, node) {
 const chain = [...getAncestors(graph, node.id), node];
 let cutIdx = 0;
 for (let i = chain.length - 1; i >= 0; i--) {
  if (chain[i]?.security?.inheritParent === false) {
   cutIdx = i;
   break;
  }
 }
 return chain.slice(cutIdx);
}

function collectEffectiveLabels(graph, node, ruleChain, visited = new Set()) {
 const labels = new Set();
 if (!node || visited.has(node.id)) return labels;
 visited.add(node.id);

 for (const item of ruleChain) {
  for (const lbl of item?.security?.labels || []) {
   labels.add(lbl);
  }
 }

 if (!node.security?.declassifiedAggregate && Array.isArray(node.security?.taintedByNodeIds)) {
  for (const srcId of node.security.taintedByNodeIds) {
   const srcNode = getNode(graph, srcId);
   if (!srcNode) continue;
   const srcChain = collectRuleChain(graph, srcNode);
   for (const lbl of collectEffectiveLabels(graph, srcNode, srcChain, visited)) {
    labels.add(lbl);
   }
  }
 }

 return labels;
}

function resolveEffectiveDenyMode(node, effectiveLabels, labelRegistry, extraModes = []) {
 const candidates = [...extraModes, node?.security?.denyMode || 'redacted'];
 if (labelRegistry) {
  for (const lblId of effectiveLabels) {
   const def = labelRegistry.labels.get(lblId);
   if (def?.defaultDenyMode) candidates.push(def.defaultDenyMode);
  }
 }
 return strictestDenyMode(candidates);
}

/**
 * Utvärderar om `principalId` får utföra `action` på `nodeId`.
 * Explicit DENY vinner alltid, inheritParent:false bryter föräldraarv,
 * restricted-labels kräver egen ALLOW, och live RefNode kräver behörighet på målet.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {string} nodeId
 * @param {string} principalId
 * @param {'READ' | 'WRITE' | 'SHARE' | 'PRESENT' | 'DECLASSIFY'} [action]
 * @param {{ directory?: ReturnType<typeof createPrincipalDirectory> | null, labelRegistry?: ReturnType<typeof createLabelRegistry> | null, _visitedRefs?: Set<string> }} [opts]
 */
export function evaluateAccess(graph, nodeId, principalId, action = 'READ', {directory = null, labelRegistry = null, _visitedRefs = new Set()} = {}) {
 if (!SECURITY_ACTIONS.includes(action)) {
  throw new Error(`Ogiltig säkerhetsåtgärd "${action}".`);
 }

 const node = getNode(graph, nodeId);
 if (!node) {
  return {allowed: false, reason: 'missing', denyMode: 'invisible', labels: []};
 }

 const expanded = expandPrincipalIds(directory, principalId);
 const ruleChain = collectRuleChain(graph, node);
 const effectiveLabelsSet = collectEffectiveLabels(graph, node, ruleChain);
 const effectiveLabels = [...effectiveLabelsSet];
 const defaultDeny = resolveEffectiveDenyMode(node, effectiveLabelsSet, labelRegistry);

 // 1. Explicit DENY vinner alltid – i nod/ärvd kedja eller i aktiva etiketter
 for (const item of ruleChain) {
  for (const r of item?.security?.rules || []) {
   if (r.effect === 'DENY' && ruleMatches(r, expanded, action)) {
    const mode = strictestDenyMode([defaultDeny, item.security?.denyMode || 'redacted']);
    return {allowed: false, reason: 'explicit-deny', denyMode: mode, labels: effectiveLabels};
   }
  }
 }
 if (labelRegistry) {
  for (const lblId of effectiveLabels) {
   const def = labelRegistry.labels.get(lblId);
   if (!def) continue;
   for (const r of def.rules) {
    if (r.effect === 'DENY' && ruleMatches(r, expanded, action)) {
     return {allowed: false, reason: 'label-deny', denyMode: strictestDenyMode([defaultDeny, def.defaultDenyMode]), labels: effectiveLabels};
    }
   }
  }
 }

 // 2. Restricted labels måste uttryckligen tillåta användaren
 if (labelRegistry) {
  for (const lblId of effectiveLabels) {
   const def = labelRegistry.labels.get(lblId);
   if (!def || !def.restricted) continue;
   const hasLabelAllow = def.rules.some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, action));
   if (!hasLabelAllow) {
    return {
     allowed: false,
     reason: 'restricted-label',
     denyMode: strictestDenyMode([defaultDeny, def.defaultDenyMode]),
     labels: effectiveLabels
    };
   }
  }
 }

 // 3. Noden eller ärvd kedja måste ha minst ett matchande ALLOW (deny-by-default).
 // För DECLASSIFY godtas även arbetsytans READ/WRITE om en aktiv etikett uttryckligen ger DECLASSIFY.
 let chainAllowed = false;
 for (const item of ruleChain) {
  for (const r of item?.security?.rules || []) {
   if (r.effect === 'ALLOW' && ruleMatches(r, expanded, action)) {
    chainAllowed = true;
    break;
   }
  }
  if (chainAllowed) break;
 }
 if (!chainAllowed && action === 'DECLASSIFY' && labelRegistry && effectiveLabels.length > 0) {
  const labelGrantsDeclassify = effectiveLabels.some(lblId => {
   const def = labelRegistry.labels.get(lblId);
   return def?.rules?.some(r => r.effect === 'ALLOW' && ruleMatches(r, expanded, 'DECLASSIFY'));
  });
  const hasWorkspaceAccess = ruleChain.some(item =>
   (item?.security?.rules || []).some(r => r.effect === 'ALLOW' && (ruleMatches(r, expanded, 'READ') || ruleMatches(r, expanded, 'WRITE')))
  );
  if (labelGrantsDeclassify && hasWorkspaceAccess) {
   chainAllowed = true;
  }
 }
 if (!chainAllowed) {
  return {allowed: false, reason: 'no-allow-rule', denyMode: defaultDeny, labels: effectiveLabels};
 }

 // 4. Om noden är en live RefNode måste mottagaren också ha behörighet på mål-noden
 if (node.kind === 'ref' && node.ref?.mode !== 'snapshot') {
  if (_visitedRefs.has(node.id)) {
   return {allowed: false, reason: 'ref-cycle', denyMode: defaultDeny, labels: effectiveLabels};
  }
  const nextVisited = new Set(_visitedRefs);
  nextVisited.add(node.id);
  const resolved = resolveRefTarget(graph, node.id);
  if (!resolved.ok || !resolved.target) {
   return {allowed: false, reason: `ref-${resolved.reason || 'missing'}`, denyMode: defaultDeny, labels: effectiveLabels};
  }
  const targetRes = evaluateAccess(graph, resolved.target.id, principalId, action, {
   directory,
   labelRegistry,
   _visitedRefs: nextVisited
  });
  if (!targetRes.allowed) {
   return {
    allowed: false,
    reason: `ref-target-${targetRes.reason}`,
    denyMode: strictestDenyMode([defaultDeny, targetRes.denyMode]),
    labels: [...new Set([...effectiveLabels, ...(targetRes.labels || [])])]
   };
  }
 }

 // 4b. Om noden är tainted av andra noder (t.ex. låst via DENY eller inheritParent:false)
 // måste mottagaren också ha READ-behörighet till varje taint-källa tills aggregatet avklassificerats.
 if (
  !node.security?.declassifiedAggregate &&
  Array.isArray(node.security?.taintedByNodeIds) &&
  node.security.taintedByNodeIds.length > 0 &&
  (action === 'READ' || action === 'PRESENT')
 ) {
  const nextVisited = new Set(_visitedRefs);
  nextVisited.add(node.id);
  for (const srcId of node.security.taintedByNodeIds) {
   if (!srcId || nextVisited.has(srcId)) continue;
   const srcRes = evaluateAccess(graph, srcId, principalId, 'READ', {
    directory,
    labelRegistry,
    _visitedRefs: nextVisited
   });
   if (!srcRes.allowed) {
    return {
     allowed: false,
     reason: 'tainted-source-denied',
     denyMode: strictestDenyMode([defaultDeny, srcRes.denyMode]),
     labels: [...new Set([...effectiveLabels, ...(srcRes.labels || [])])]
    };
   }
  }
 }

 return {allowed: true, reason: 'allowed', denyMode: null, labels: effectiveLabels};
}
