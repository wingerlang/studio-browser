export type Actor = import('./modelState.mjs').Actor;
export type Claim = import('./modelState.mjs').Claim;
export type Comment = import('./modelState.mjs').Comment;
export type Note = import('./modelState.mjs').Note;
export type Section = import('./modelState.mjs').Section;
export type Connector = import('./modelState.mjs').Connector;
export type Cluster = import('./modelState.mjs').Cluster;
export type Checkin = import('./modelState.mjs').Checkin;
export type HistoryEvent = import('./modelState.mjs').HistoryEvent;
export type TimeCapsule = import('./modelState.mjs').TimeCapsule;
export type BoardEmbed = import('./modelState.mjs').BoardEmbed;
export type Settings = import('./modelState.mjs').Settings;
export type BoardState = import('./modelState.mjs').BoardState;
/** @typedef {import('./modelState.mjs').Actor} Actor */
/** @typedef {import('./modelState.mjs').Claim} Claim */
/** @typedef {import('./modelState.mjs').Comment} Comment */
/** @typedef {import('./modelState.mjs').Note} Note */
/** @typedef {import('./modelState.mjs').Section} Section */
/** @typedef {import('./modelState.mjs').Connector} Connector */
/** @typedef {import('./modelState.mjs').Cluster} Cluster */
/** @typedef {import('./modelState.mjs').Checkin} Checkin */
/** @typedef {import('./modelState.mjs').HistoryEvent} HistoryEvent */
/** @typedef {import('./modelState.mjs').TimeCapsule} TimeCapsule */
/** @typedef {import('./modelState.mjs').BoardEmbed} BoardEmbed */
/** @typedef {import('./modelState.mjs').Settings} Settings */
/** @typedef {import('./modelState.mjs').BoardState} BoardState */
export { arrangeSection, findOpenSpot, hasScatteredItems, pushDownUnderOverlay } from './modelLayout.mjs';
export { applyPatch, needsProjection, patchFor, projectEmbed, projectNote, projectState } from './modelProjection.mjs';
export { BOARD_FONTS, CARD_STYLES, CURSOR_COLORS, LIMITS, NOTE_COLORS, NOTE_KINDS, NOTE_SHAPES, REACTIONS, SECTION_LAYOUTS, canEdit, clampText, colorFor, createBoardState, defaultSettings, newId, notePoints, picksLeft, pointsLeft, sectionAt } from './modelState.mjs';
/** Utbyggnad: registrera en egen operation (t.ex. ett nytt verktyg ovanpå boardet). */
export declare function registerOp(type: any, handler: any): void;
export declare function knownOps(): string[];
export declare function applyOp(state: any, op: any, actor: any, at?: number): any;
