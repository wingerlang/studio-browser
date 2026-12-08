// Stilar för Concept Entity Views (`T-1836`, `T-1882`): Skarp arkitektonisk grid (0px hörn, bred modal, mörkt + ljust).
// Injiceras idempotent via `textContent` (0 .innerHTML =, 0 node:*, < 160 rader).

export const ENTITY_VIEW_CSS = `
.ev-root {
 --ev-bg: #0b0f17;
 --ev-card: #101622;
 --ev-row-hover: rgba(148, 163, 184, 0.08);
 --ev-border: rgba(148, 163, 184, 0.16);
 --ev-border-strong: rgba(148, 163, 184, 0.32);
 --ev-text: #f1f5f9;
 --ev-muted: #94a3b8;
 --ev-accent: #38bdf8;
 --ev-accent-soft: rgba(56, 189, 248, 0.12);
 --ev-shield: #10b981;
 --ev-elev: #f59e0b;
 color: var(--ev-text);
 background: var(--ev-bg);
 border: 1px solid var(--ev-border-strong);
 border-radius: 0;
 padding: 24px 28px;
 font-family: system-ui, -apple-system, sans-serif;
 display: grid;
 gap: 20px;
}
.ev-root[data-ev-theme="light"],
:host([data-theme-mode="light"]) .ev-root,
[data-theme-mode="light"] .ev-root {
 --ev-bg: #ffffff;
 --ev-card: #f8fafc;
 --ev-row-hover: rgba(15, 23, 42, 0.045);
 --ev-border: rgba(15, 23, 42, 0.11);
 --ev-border-strong: rgba(15, 23, 42, 0.24);
 --ev-text: #0f172a;
 --ev-muted: #475569;
 --ev-accent: #0369a1;
 --ev-accent-soft: rgba(3, 105, 161, 0.09);
}
.ev-root[data-ev-theme="light"] .ev-btn.is-active,
:host([data-theme-mode="light"]) .ev-btn.is-active,
[data-theme-mode="light"] .ev-btn.is-active,
.ev-root[data-ev-theme="light"] .ev-copy-btn.is-copied,
:host([data-theme-mode="light"]) .ev-copy-btn.is-copied,
[data-theme-mode="light"] .ev-copy-btn.is-copied { color: #047857; }
.ev-head {
 display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 16px;
 padding: 0 48px 16px 0; border-bottom: 1px solid var(--ev-border);
}
.ev-crumbs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.ev-kicker { font-size: 10.5px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--ev-accent); margin-bottom: 6px; display: block; }
.ev-crumb-btn, .ev-btn {
 border: 1px solid var(--ev-border); background: transparent; color: var(--ev-text);
 border-radius: 0; padding: 5px 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer;
 transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;
}
.ev-crumb-btn:hover, .ev-btn:hover:not(:disabled) { border-color: var(--ev-accent); background: var(--ev-accent-soft); }
.ev-btn:disabled { opacity: 0.36; cursor: not-allowed; }
.ev-btn.is-active { border-color: rgba(16, 185, 129, 0.55); background: rgba(16, 185, 129, 0.14); color: #34d399; }
.ev-title { margin: 0; font-size: 22px; font-weight: 700; line-height: 1.2; letter-spacing: -0.02em; }
.ev-sub { margin: 4px 0 0; font-size: 12.5px; color: var(--ev-muted); line-height: 1.45; }
.ev-actions, .ev-badges, .ev-grid, .ev-row-fields { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.ev-badges { margin-top: 8px; }
.ev-pill {
 display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 0;
 font-size: 11px; font-weight: 700; border: 1px solid var(--ev-border); background: var(--ev-accent-soft); color: var(--ev-text);
}
button.ev-pill { cursor: pointer; font-family: inherit; }
button.ev-pill:hover { border-color: var(--ev-accent); color: var(--ev-accent); }
.ev-shield-bar[data-audience="on"], .ev-preview-banner {
 padding: 9px 14px; border-radius: 0; font-size: 12.5px; font-weight: 600;
 display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
}
.ev-shield-bar[data-audience="on"] { border: 1px solid rgba(16, 185, 129, 0.45); background: rgba(16, 185, 129, 0.12); }
.ev-preview-banner { border: 1px solid rgba(245, 158, 11, 0.5); background: rgba(245, 158, 11, 0.14); }
.ev-section { display: grid; gap: 12px; }
.ev-section.is-elevated { padding: 16px; border-radius: 0; border: 1px solid rgba(245, 158, 11, 0.3); border-left: 3px solid var(--ev-elev); background: rgba(245, 158, 11, 0.05); }
.ev-sec-title { margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--ev-muted); }
.ev-blocks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ev-root[data-ev-kind="place"] .ev-blocks { grid-template-columns: 1fr; }
.ev-block { background: var(--ev-card); border: 1px solid var(--ev-border); border-radius: 0; padding: 14px 16px; display: grid; gap: 8px; align-content: start; }
.ev-block.is-wide { grid-column: 1 / -1; }
.ev-block.is-empty { padding: 11px 16px; opacity: 0.78; }
.ev-blk-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-bottom: 7px; border-bottom: 1px solid var(--ev-border); }
.ev-blk-title { margin: 0; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ev-muted); }
.ev-blk-count { font-size: 11px; font-variant-numeric: tabular-nums; color: var(--ev-muted); }
.ev-item { border-top: 1px solid var(--ev-border); padding: 8px 0 0; display: grid; gap: 4px; }
.ev-item:first-of-type { border-top: 0; padding-top: 0; }
.ev-item-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.ev-link {
 background: transparent; border: 0; padding: 0; color: var(--ev-text); font: inherit; font-size: 13px;
 font-weight: 600; text-align: left; cursor: pointer;
}
.ev-link:hover { color: var(--ev-accent); text-decoration: underline; }
.ev-origin-link {
 display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--ev-border); border-radius: 0;
 background: transparent; color: var(--ev-accent); padding: 2px 7px; font: inherit; font-size: 11px; font-weight: 600; cursor: pointer;
}
.ev-origin-link:hover { border-color: var(--ev-accent); background: var(--ev-accent-soft); }
.ev-meta { font-size: 11.5px; color: var(--ev-muted); font-variant-numeric: tabular-nums; }
.ev-fact-val { font-family: ui-monospace, SFMono-Regular, monospace; font-weight: 700; font-size: 13px; }
.ev-copy-btn.is-copied { border-color: rgba(16, 185, 129, 0.6); color: #34d399; }
.ev-inherited-badge { font-size: 11px; padding: 2px 7px; border-radius: 0; border: 1px solid var(--ev-border); background: transparent; color: var(--ev-muted); }
button.ev-inherited-badge { cursor: pointer; font-family: inherit; }
button.ev-inherited-badge:hover { border-color: var(--ev-accent); color: var(--ev-text); }
.ev-role-historical { margin-top: 6px; padding-top: 8px; border-top: 1px dashed var(--ev-border); opacity: 0.82; font-size: 12px; display: grid; gap: 6px; }
.ev-field-chip { font-size: 11px; padding: 2px 7px; border-radius: 0; border: 1px solid var(--ev-border); background: transparent; color: var(--ev-muted); }
.ev-people-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 6px; }
.ev-people-list { display: grid; }
.ev-person-row {
 display: grid; grid-template-columns: minmax(150px, 1.3fr) minmax(100px, 1fr) auto auto; align-items: center;
 gap: 10px; padding: 6px 4px; border-top: 1px solid var(--ev-border); font-size: 12.5px;
}
.ev-person-row:first-child { border-top: 0; }
.ev-person-row:hover { background: var(--ev-row-hover); }
.ev-person-trigger { background: transparent; border: 0; padding: 0; color: inherit; font: inherit; cursor: pointer; text-decoration: underline dotted var(--ev-border-strong); text-underline-offset: 2px; }
.ev-person-trigger:hover { color: var(--ev-accent); text-decoration-color: var(--ev-accent); }
.ev-facts-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }
.ev-fact-card { border: 1px solid var(--ev-border); padding: 8px 10px; display: grid; gap: 4px; }
.ev-history-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding-top: 6px; border-top: 1px dashed var(--ev-border); font-size: 12px; color: var(--ev-muted); }
.ev-pager {
 display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
 margin-top: 4px; padding-top: 8px; border-top: 1px solid var(--ev-border); font-size: 11.5px; color: var(--ev-muted); font-variant-numeric: tabular-nums;
}
.ev-pager-btns { display: inline-flex; align-items: center; gap: 6px; }
.ev-empty { margin: 0; font-size: 12px; color: var(--ev-muted); }
.ev-modal-backdrop { position: fixed; inset: 0; z-index: 1260; background: rgba(4, 6, 11, 0.76); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); display: flex; align-items: center; justify-content: center; padding: 16px; overflow: hidden; }
.ev-modal-backdrop[data-ev-theme="light"],
:host([data-theme-mode="light"]) .ev-modal-backdrop,
[data-theme-mode="light"] .ev-modal-backdrop { background: rgba(15, 23, 42, 0.48); }
.ev-modal-dialog { width: min(1320px, calc(100vw - 32px)); max-height: min(90vh, 920px); overflow-y: auto; position: relative; border-radius: 0; box-shadow: 0 32px 84px rgba(0, 0, 0, 0.72); }
.ev-modal-close { position: absolute; top: 16px; right: 16px; z-index: 4; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; padding: 0; font-size: 18px; line-height: 1; border-radius: 0; }
.ev-modal-dialog[data-ev-theme="light"] .ev-modal-close,
:host([data-theme-mode="light"]) .ev-modal-close,
[data-theme-mode="light"] .ev-modal-close { background: rgba(15, 23, 42, 0.06); color: #0f172a; border-color: rgba(15, 23, 42, 0.2); }
@media (max-width: 860px) { .ev-blocks, .ev-person-row { grid-template-columns: 1fr; } }
@media (max-width: 640px) { .ev-root { padding: 14px; } }
`;

/**
 * Injicerar `ENTITY_VIEW_CSS` idempotent i Document eller ShadowRoot utan `.innerHTML =`.
 * @param {Document | ShadowRoot | HTMLElement | null} rootOrDoc
 */
export function ensureEntityViewStyles(rootOrDoc) {
 if (!rootOrDoc || typeof rootOrDoc !== 'object') return false;
 const doc = 'createElement' in rootOrDoc ? rootOrDoc : rootOrDoc.ownerDocument;
 if (!doc || typeof doc.createElement !== 'function') return false;
 const rootNode = typeof rootOrDoc.getRootNode === 'function' ? rootOrDoc.getRootNode() : rootOrDoc;
 const isShadow = (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) || (rootNode?.nodeType === 11 && 'host' in rootNode);
 const target = /** @type {Document | HTMLElement | ShadowRoot} */ (isShadow ? rootNode : doc.head || doc.body || rootOrDoc);
 if (typeof target.querySelector === 'function' && target.querySelector('[data-ev-styles="1"]')) return true;
 if (typeof target.append !== 'function' && typeof target.appendChild !== 'function') return false;
 const styleEl = doc.createElement('style');
 styleEl.setAttribute?.('data-ev-styles', '1');
 styleEl.textContent = ENTITY_VIEW_CSS;
 if (typeof target.append === 'function') target.append(styleEl);
 else target.appendChild(styleEl);
 return true;
}
