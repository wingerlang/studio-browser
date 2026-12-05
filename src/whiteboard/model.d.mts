export type Actor = {
    id: string;
    name: string;
    role: 'admin' | 'member' | 'guest' | 'viewer' | string;
    color?: string;
    isGuest?: boolean;
    via?: string;
};
export type Claim = {
    id: string;
    name: string;
    at: number;
};
export type Comment = {
    id: string;
    authorId: string;
    authorName: string;
    text: string;
    visibility: 'all' | 'author' | 'private';
    createdAt: number;
};
export type Note = {
    id: string;
    kind: 'note' | 'ticket' | 'heading' | 'text' | 'table' | 'checklist' | 'shortcut' | 'image' | 'person' | 'qr';
    title: string;
    text: string;
    color: string;
    x: number;
    y: number;
    w: number;
    h: number;
    sectionId: string | null;
    authorId: string;
    authorName: string;
    coAuthors: string[];
    createdAt: number;
    updatedAt: number;
    claimedBy: Claim | null;
    picks: string[];
    points: Record<string, number>;
    reactions: Record<string, string[]>;
    comments: Comment[];
    pinned: boolean;
    hidden: boolean;
    masked?: boolean;
    cluster: string | null;
    tags: string[];
    font?: string | null;
    cardStyle?: string;
    shape?: string;
    collapsed?: boolean;
    anonymous?: boolean;
    pulseVotes?: number;
    screenPin?: {
        x: number;
        y: number;
        w: number;
        h: number;
    } | null;
    contributorIds?: string[];
    tabId?: string;
    headers?: string[];
    rows?: string[][];
    items?: Array<{
        id?: string;
        text: string;
        done?: boolean;
    }>;
    mergedFromTab?: string | null;
    mergedAt?: number;
    imageUrl?: string;
    shortcut?: Record<string, unknown> | null;
    personName?: string;
    personRole?: string;
    personEmail?: string;
    qrValue?: string;
    budget?: number;
    effort?: number;
    overLimit?: boolean;
    limitBadge?: string;
    meta?: import('../types/core.d.mts').ItemMeta;
};
export type Section = {
    id: string;
    title: string;
    hint: string;
    x: number;
    y: number;
    w: number;
    h: number;
    color: string;
    pickLimit: number | null;
    locked: boolean;
    layout: 'free' | 'grid' | 'compact';
    autoGrow: boolean;
    tabId?: string;
    mergedFromTab?: string | null;
    mergedAt?: number;
    budgetLimit?: number;
    overLimit?: boolean;
    limitBadge?: string;
};
export type Connector = {
    id: string;
    fromId: string;
    toId: string;
    routing: 'straight' | 'step';
    directed: boolean;
    label: string;
    color: string;
};
export type Cluster = {
    id: string;
    label: string;
    x: number;
    y: number;
    noteIds: string[];
    keywords: string[];
};
export type Checkin = {
    id: string;
    kind: 'scale' | 'matrix';
    title: string;
    leftLabel: string;
    rightLabel: string;
    topLabel: string;
    bottomLabel: string;
    x: number;
    y: number;
    w: number;
    h: number;
    marks: Record<string, {
        nx: number;
        ny: number;
        name: string;
        color: string;
        at: number;
    }>;
    tabId?: string;
    mergedFromTab?: string | null;
    mergedAt?: number;
};
export type HistoryEvent = {
    seq: number;
    type: string;
    actorName: string;
    at: number;
    summary: string;
};
export type TimeCapsule = {
    id: string;
    sourceTitle: string;
    createdAt: number;
    opened: boolean;
    items: Array<{
        id: string;
        text: string;
        ownerName: string;
        status: 'open' | 'done' | 'moved';
        movedNoteId?: string;
    }>;
};
export type BoardEmbed = {
    id: string;
    kind?: 'entity' | 'tool' | string;
    title?: string;
    x: number;
    y: number;
    w?: number;
    h?: number;
    tabId?: string;
    visibility?: string;
    frameless?: boolean;
    snapshot?: unknown;
    authorId?: string;
    authorName?: string;
    createdAt?: number;
    frozenAt?: number | null;
    mergedFromTab?: string | null;
    mergedAt?: number;
    tool?: string | null;
    roomId?: string | null;
    entityType?: string | null;
    entityId?: string | null;
};
export type Settings = {
    pickMode: 'off' | 'board' | 'section' | 'points';
    pickLimit: number;
    pointBudget: number;
    picksHidden: boolean;
    allowMemberCreate: boolean;
    allowMemberDelete: boolean;
    colorMode: 'assigned' | 'free';
    claimMode: 'off' | 'single' | 'multi';
    claimLimit: number;
    ghost: null | {
        startedAt: number;
        endsAt: number | null;
    };
    timer: null | {
        startedAt: number;
        endsAt: number;
        duration: number;
        label?: string;
    };
    watermark: null | {
        text: string;
        opacity: number;
        style: 'center' | 'diagonal' | 'corner';
    };
    phase: null | {
        index: number;
        steps: string[];
    };
    spotlight: null | {
        noteId: string;
        startedAt: number;
    };
    timePoll: null | {
        startedAt: number;
        endsAt: number;
        votes: Record<string, 'more' | 'next'>;
    };
    lastFx?: Record<string, unknown> | null;
    frozen: boolean;
    maxNotesPerUser: number;
    font?: string;
    theme?: string | null;
    anonymous?: boolean;
    blurOthers?: boolean;
    tabs?: Array<{
        id: string;
        title: string;
        hidden?: boolean;
        members?: string[];
    }>;
};
export type BoardState = {
    id: string;
    title: string;
    createdAt: number;
    seq: number;
    settings: Settings;
    sections: Record<string, Section>;
    notes: Record<string, Note>;
    connectors: Record<string, Connector>;
    clusters: Cluster[];
    checkins: Record<string, Checkin>;
    history: HistoryEvent[];
    capsule: TimeCapsule | null;
    embeds?: Record<string, BoardEmbed>;
    liveWidgets?: Record<string, Record<string, unknown>>;
    projections?: import('../types/core.d.mts').LiveProjectionBinding[];
    locked?: boolean;
    frozen?: boolean;
    people: Record<string, {
        id: string;
        name: string;
        color: string;
        role: string;
        firstSeen: number;
    }>;
    closedAt: number | null;
};
/** @typedef {{id: string, name: string, role: 'admin' | 'member' | 'guest' | 'viewer' | string, color?: string, isGuest?: boolean, via?: string}} Actor */
/** @typedef {{id: string, name: string, at: number}} Claim */
/** @typedef {{id: string, authorId: string, authorName: string, text: string, visibility: 'all' | 'author' | 'private', createdAt: number}} Comment */
/**
 * @typedef {{
 *  id: string, kind: 'note' | 'ticket' | 'heading' | 'text' | 'table' | 'checklist' | 'shortcut' | 'image' | 'person' | 'qr',
 *  title: string, text: string, color: string, x: number, y: number, w: number, h: number,
 *  sectionId: string | null, authorId: string, authorName: string, coAuthors: string[], createdAt: number, updatedAt: number,
 *  claimedBy: Claim | null, picks: string[], points: Record<string, number>, reactions: Record<string, string[]>, comments: Comment[], pinned: boolean,
 *  hidden: boolean, masked?: boolean, cluster: string | null, tags: string[],
 *  font?: string | null, cardStyle?: string, shape?: string, collapsed?: boolean, anonymous?: boolean, pulseVotes?: number,
 *  screenPin?: {x: number, y: number, w: number, h: number} | null, contributorIds?: string[], tabId?: string,
 *  headers?: string[], rows?: string[][], items?: Array<{id?: string, text: string, done?: boolean}>,
 *  mergedFromTab?: string | null, mergedAt?: number, imageUrl?: string, shortcut?: Record<string, unknown> | null,
 *  personName?: string, personRole?: string, personEmail?: string, qrValue?: string,
 *  budget?: number, effort?: number, overLimit?: boolean, limitBadge?: string,
 *  meta?: import('../types/core.d.mts').ItemMeta
 * }} Note
 */
/** @typedef {{id: string, title: string, hint: string, x: number, y: number, w: number, h: number, color: string, pickLimit: number | null, locked: boolean, layout: 'free' | 'grid' | 'compact', autoGrow: boolean, tabId?: string, mergedFromTab?: string | null, mergedAt?: number, budgetLimit?: number, overLimit?: boolean, limitBadge?: string}} Section */
/** @typedef {{id: string, fromId: string, toId: string, routing: 'straight' | 'step', directed: boolean, label: string, color: string}} Connector */
/** @typedef {{id: string, label: string, x: number, y: number, noteIds: string[], keywords: string[]}} Cluster */
/** @typedef {{id: string, kind: 'scale' | 'matrix', title: string, leftLabel: string, rightLabel: string, topLabel: string, bottomLabel: string, x: number, y: number, w: number, h: number, marks: Record<string, {nx: number, ny: number, name: string, color: string, at: number}>, tabId?: string, mergedFromTab?: string | null, mergedAt?: number}} Checkin */
/** @typedef {{seq: number, type: string, actorName: string, at: number, summary: string}} HistoryEvent */
/** @typedef {{id: string, sourceTitle: string, createdAt: number, opened: boolean, items: Array<{id: string, text: string, ownerName: string, status: 'open' | 'done' | 'moved', movedNoteId?: string}>}} TimeCapsule */
/** @typedef {{id: string, kind?: 'entity' | 'tool' | string, title?: string, x: number, y: number, w?: number, h?: number, tabId?: string, visibility?: string, frameless?: boolean, snapshot?: unknown, authorId?: string, authorName?: string, createdAt?: number, frozenAt?: number | null, mergedFromTab?: string | null, mergedAt?: number, tool?: string | null, roomId?: string | null, entityType?: string | null, entityId?: string | null}} BoardEmbed */
/**
 * @typedef {{
 *  pickMode: 'off' | 'board' | 'section' | 'points', pickLimit: number, pointBudget: number, picksHidden: boolean, allowMemberCreate: boolean,
 *  allowMemberDelete: boolean, colorMode: 'assigned' | 'free', claimMode: 'off' | 'single' | 'multi', claimLimit: number,
 *  ghost: null | {startedAt: number, endsAt: number | null},
 *  timer: null | {startedAt: number, endsAt: number, duration: number, label?: string},
 *  watermark: null | {text: string, opacity: number, style: 'center' | 'diagonal' | 'corner'},
 *  phase: null | {index: number, steps: string[]},
 *  spotlight: null | {noteId: string, startedAt: number},
 *  timePoll: null | {startedAt: number, endsAt: number, votes: Record<string, 'more' | 'next'>},
 *  lastFx?: Record<string, unknown> | null,
 *  frozen: boolean, maxNotesPerUser: number,
 *  font?: string, theme?: string | null, anonymous?: boolean, blurOthers?: boolean,
 *  tabs?: Array<{id: string, title: string, hidden?: boolean, members?: string[]}>
 * }} Settings
 */
/**
 * @typedef {{
 *  id: string, title: string, createdAt: number, seq: number, settings: Settings,
 *  sections: Record<string, Section>, notes: Record<string, Note>, connectors: Record<string, Connector>, clusters: Cluster[],
 *  checkins: Record<string, Checkin>, history: HistoryEvent[], capsule: TimeCapsule | null,
 *  embeds?: Record<string, BoardEmbed>,
 *  liveWidgets?: Record<string, Record<string, unknown>>,
 *  projections?: import('../types/core.d.mts').LiveProjectionBinding[],
 *  locked?: boolean, frozen?: boolean,
 *  people: Record<string, {id: string, name: string, color: string, role: string, firstSeen: number}>,
 *  closedAt: number | null
 * }} BoardState
 */
export declare const NOTE_KINDS: Set<string>;
export declare const NOTE_SHAPES: Set<string>;
export declare const SECTION_LAYOUTS: Set<string>;
export declare const BOARD_FONTS: Set<string>;
export declare const CARD_STYLES: Set<string>;
export declare const NOTE_COLORS: string[];
export declare const CURSOR_COLORS: string[];
export declare const REACTIONS: string[];
export declare const LIMITS: Readonly<{
    text: 2000;
    title: 140;
    notes: 3000;
    sections: 200;
    connectors: 1500;
    coord: 200000;
    size: 4000;
    tags: 8;
}>;
/** @returns {Settings} */
export declare function defaultSettings(): Settings;
/** @param {{id: string, title?: string, createdAt?: number}} init @returns {BoardState} */
export declare function createBoardState({ id, title, createdAt }: {
    id: string;
    title?: string;
    createdAt?: number;
}): BoardState;
/** Stabil färg ur en sträng (användar-id) – samma användare får samma färg överallt. */
export declare function colorFor(seed: any, palette?: string[]): string;
export declare function clampText(value: any, max: any): string;
/** Vilken sektion ligger en punkt i? Minsta träffade sektion vinner (sektioner kan nästlas). */
export declare function sectionAt(state: any, x: any, y: any, tabId?: null): any;
/** Hur många picks har användaren kvar? null = picks av. */
export declare function picksLeft(state: any, userId: any, sectionId?: null): number | null;
/** Totala poäng (polletter) som satts på en lapp. */
export declare function notePoints(note: any): number;
/** Hur många poäng har användaren kvar i 100-poängsläget? null = inte aktivt. */
export declare function pointsLeft(state: any, userId: any): number | null;
/** Får aktören ändra lappen? Ger orsak när svaret är nej. */
export declare function canEdit(state: any, note: any, actor: any): {
    error?: undefined;
    ok: boolean;
} | {
    ok: boolean;
    error: string;
};
/** Ordna lappar i sektionen vid grid/compact-läge och/eller låt sektionen växa automatiskt. */
export declare function arrangeSection(state: any, sectionId: any): {
    state: any;
    touchedNotes: any[];
    sectionChanged: boolean;
};
/** Flyttar underliggande kort nedåt när en instruktionslapp eller rubrik skapas rakt ovanpå dem. */
export declare function pushDownUnderOverlay(state: any, overlayNote: any, gap?: number): {
    state: any;
    touchedNotes: any[];
    sectionChanged: boolean;
};
/** Utbyggnad: registrera en egen operation (t.ex. ett nytt verktyg ovanpå boardet). */
export declare function registerOp(type: any, handler: any): void;
export declare function knownOps(): string[];
/** Returnerar true om något objekt på fliken ligger långt ifrån huvudklustret. */
export declare function hasScatteredItems(state: any, tabId?: string, maxDist?: number): boolean;
/** Hittar en ledig position (x, y) på fliken så att nya objekt aldrig hamnar på/under befintliga. */
export declare function findOpenSpot(state: any, tabId?: string, w?: number, h?: number, preferCenter?: {
    x: number;
    y: number;
}): {
    x: number;
    y: number;
};
export declare function applyOp(state: any, op: any, actor: any, at?: number): any;
/** Mottagarens vy av en lapp: dold text i tyst runda, dolda röster i blindläge och filtrerade kommentarer. */
export declare function projectNote(note: any, viewerId: any, settings: any): any;
export declare function projectEmbed(embed: any, viewerId: any): any;
/** Behöver tillståndet projiceras per mottagare? (Annars kan samma meddelande sändas till alla.) */
export declare function needsProjection(state: any): boolean;
/** @param {BoardState} state @param {string} viewerId */
export declare function projectState(state: BoardState, viewerId: string): BoardState | {
    id: string;
    title: string;
    createdAt: number;
    seq: number;
    settings: Settings;
    sections: Record<string, Section>;
    connectors: Record<string, Connector>;
    clusters: Cluster[];
    checkins: Record<string, Checkin>;
    history: HistoryEvent[];
    capsule: TimeCapsule | null;
    projections?: import('../types/core.d.mts').LiveProjectionBinding[];
    locked?: boolean;
    frozen?: boolean;
    closedAt: number | null;
    liveWidgets: Record<string, Record<string, unknown>>;
    notes: {};
    embeds: {};
    people: Record<string, {
        id: string;
        name: string;
        color: string;
        role: string;
        firstSeen: number;
    }>;
};
/** Bygg en patch (ändrade entiteter) som klienter kan applicera utan reducer. */
export declare function patchFor(state: any, touched: any, viewerId: any): {
    seq: any;
    full: BoardState | {
        id: string;
        title: string;
        createdAt: number;
        seq: number;
        settings: Settings;
        sections: Record<string, Section>;
        connectors: Record<string, Connector>;
        clusters: Cluster[];
        checkins: Record<string, Checkin>;
        history: HistoryEvent[];
        capsule: TimeCapsule | null;
        projections?: import('../types/core.d.mts').LiveProjectionBinding[];
        locked?: boolean;
        frozen?: boolean;
        closedAt: number | null;
        liveWidgets: Record<string, Record<string, unknown>>;
        notes: {};
        embeds: {};
        people: Record<string, {
            id: string;
            name: string;
            color: string;
            role: string;
            firstSeen: number;
        }>;
    };
} | {
    seq: any;
};
/** Applicera en patch från servern på klientens bekräftade tillstånd. */
export declare function applyPatch(state: any, patch: any): any;
/** Små hjälpare för id:n. */
export declare function newId(prefix?: string): string;
