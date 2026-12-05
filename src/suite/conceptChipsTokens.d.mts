export declare const PERSON_CHIP_VIEWS: string[];
export declare const PERSON_CHIP_VIEW_LABELS: {
    handle: string;
    first: string;
    full: string;
    role: string;
    avatar: string;
};
export declare const CHIP_TOKEN_RE: RegExp;
export declare const CLOCK_DESC_BY_KEY: {
    hhmm: string;
    'hh:mm': string;
    tid: string;
    time: string;
    hhmmss: string;
    'hh:mm:ss': string;
    klocka: string;
    clock: string;
    datum: string;
    idag: string;
    today: string;
    date: string;
    vecka: string;
    week: string;
};
export type ConceptChip = {
    kind: string;
    raw: string;
    display: string;
    plain: string;
    id?: string;
    key?: string;
    prop?: string;
    view?: string;
    compact?: boolean;
    meta?: (Record<string, unknown> & {
        state?: {
            history?: unknown[];
            label?: string;
        };
        label?: string;
        displayName?: string;
        jobTitle?: string;
        department?: string;
        office?: string;
        officeLocation?: string;
        mail?: string;
        email?: string;
        id?: string;
        desc?: string;
        key?: string;
        labelText?: string;
        detail?: string;
        sourceNote?: string;
        title?: string;
    }) | null;
    tool?: string;
    roomId?: string;
    url?: string;
    liveClock?: string;
    liveKey?: string;
    liveTimer?: string;
    liveCountdown?: string;
    spec?: string;
    specInfo?: {
        durationMs?: number;
        label?: string;
        targetHhMm?: string;
    } & Record<string, unknown>;
    isRoomTimer?: boolean;
    done?: boolean | number;
    running?: boolean;
    status?: string;
    statusKey?: string;
    streamId?: string;
    slug?: string;
    field?: string;
    cachedAt?: number;
    options?: string[];
    myVote?: number | null;
    counts?: number[];
    totalVotes?: number;
    count?: number;
    sides?: number;
    rolled?: boolean;
    total?: number;
    rolls?: number[];
    rollCount?: number;
    history?: Array<{
        total?: number;
    }>;
    faceSvg?: string;
    faceKey?: string;
    target?: string;
    safeTarget?: string;
    valid?: boolean;
    svg?: string;
    mode?: string;
    winner?: {
        name?: string;
    } | null;
};
export type ChipCatalog = {
    links?: Array<Record<string, unknown>>;
    constants?: Array<Record<string, unknown> & {
        id?: string;
        key?: string;
        unit?: string;
        value?: unknown;
        builtin?: boolean;
        detail?: string;
    }>;
    streams?: Array<Record<string, unknown> & {
        id?: string;
        streamId?: string;
        slug?: string;
        field?: string;
        value?: unknown;
        unit?: string;
        blocked?: boolean;
        status?: string;
        cachedAt?: number | null;
    }>;
    entra?: Array<Record<string, unknown>>;
    people?: Array<Record<string, unknown>>;
} | null;
/**
 * @typedef {{
 *  kind: string,
 *  raw: string,
 *  display: string,
 *  plain: string,
 *  id?: string,
 *  key?: string,
 *  prop?: string,
 *  view?: string,
 *  compact?: boolean,
 *  meta?: (Record<string, unknown> & {
 *   state?: { history?: unknown[], label?: string },
 *   label?: string,
 *   displayName?: string,
 *   jobTitle?: string,
 *   department?: string,
 *   office?: string,
 *   officeLocation?: string,
 *   mail?: string,
 *   email?: string,
 *   id?: string,
 *   desc?: string,
 *   key?: string,
 *   labelText?: string,
 *   detail?: string,
 *   sourceNote?: string,
 *   title?: string
 *  }) | null,
 *  tool?: string,
 *  roomId?: string,
 *  url?: string,
 *  liveClock?: string,
 *  liveKey?: string,
 *  liveTimer?: string,
 *  liveCountdown?: string,
 *  spec?: string,
 *  specInfo?: { durationMs?: number, label?: string, targetHhMm?: string } & Record<string, unknown>,
 *  isRoomTimer?: boolean,
 *  done?: boolean | number,
 *  running?: boolean,
 *  status?: string,
 *  statusKey?: string,
 *  streamId?: string,
 *  slug?: string,
 *  field?: string,
 *  cachedAt?: number,
 *  options?: string[],
 *  myVote?: number | null,
 *  counts?: number[],
 *  totalVotes?: number,
 *  count?: number,
 *  sides?: number,
 *  rolled?: boolean,
 *  total?: number,
 *  rolls?: number[],
 *  rollCount?: number,
 *  history?: Array<{total?: number}>,
 *  faceSvg?: string,
 *  faceKey?: string,
 *  target?: string,
 *  safeTarget?: string,
 *  valid?: boolean,
 *  svg?: string,
 *  mode?: string,
 *  winner?: {name?: string} | null
 * }} ConceptChip
 */
/**
 * @typedef {{
 *  links?: Array<Record<string, unknown>>,
 *  constants?: Array<Record<string, unknown> & { id?: string, key?: string, unit?: string, value?: unknown, builtin?: boolean, detail?: string }>,
 *  streams?: Array<Record<string, unknown> & { id?: string, streamId?: string, slug?: string, field?: string, value?: unknown, unit?: string, blocked?: boolean, status?: string, cachedAt?: number | null }>,
 *  entra?: Array<Record<string, unknown>>,
 *  people?: Array<Record<string, unknown>>
 * } | null} ChipCatalog
 */
export declare function safeUrl(raw: any): string;
export declare function initialsOf(name: any): string;
/** Hjälpare som löser korta/inbyggda klock- och datumtokens via Graph-motorn. */
export declare function resolveClockBuiltinToken(raw: any, nowInput?: number): {
    id: string;
    key: string;
    value: any;
    unit: string;
    visibility: string;
    builtin: boolean;
} | null;
/** Synkron utvärdering av ren matte och inbyggda klock-/datumkonstanter (utan eval). */
export declare function evaluateSyncChipExpression(expr: any, ctx?: {}): any;
export declare function findPersonEntry(catalog: any, { id, handle }?: {
    handle?: string | undefined;
    id?: string | undefined;
}): any;
export declare function formatPersonViewDisplay(viewMode: any, { baseHandle, fullName, entry }: {
    baseHandle: any;
    entry: any;
    fullName: any;
}): any;
export declare function parseEntraBracketToken(raw: any): {
    id: string;
    labelPart: string;
    viewMode: string;
    prop: string;
} | null;
/** Konverterar valfri person-referens till kanonisk token med önskat visningsläge (`handle`, `first`, `full`, `role`, `avatar`). */
export declare function setPersonChipViewMode(rawToken: any, viewMode?: string, { catalog }?: {
    catalog?: null | undefined;
}): string;
/** Växlar klock-token mellan minutupplösning (`@hh:mm` / `@const.tid`) och sekundupplösning (`@hh:mm:ss` / `@const.hhmmss`). */
export declare function setClockChipViewMode(rawToken: any, targetMode?: string): string;
export declare function resolveContextObject(getRoomContext: any): any;
export declare function readWidgetState(id: any, { getWidgetState, getRoomTimer, getRoomContext, now, isTimer }?: {
    getRoomContext?: null | undefined;
    getRoomTimer?: null | undefined;
    getWidgetState?: null | undefined;
    isTimer?: boolean | undefined;
    now?: number | undefined;
}): any;
export declare function resolveChipWidgetScope(chipEl: any): any;
