export declare const STATUS_STATES: readonly string[];
export declare const DEFAULT_POLL_OPTIONS: readonly string[];
/** Genererar ett kort, kollisionsfritt och token-säkert widget-id. */
export declare function createWidgetId(prefix?: string): string;
/**
 * Beräknar antal millisekunder till nästa förekomst av `HH:MM` (eller `HH:MM:SS`) i svensk tid (Europe/Stockholm).
 */
export declare function msUntilNextOccurrence(targetHhMm: any, now?: number): number;
/** Formaterar millisekunder som `MM:SS` eller `HH:MM:SS`. */
export declare function formatCountdownMs(ms: any): string;
/**
 * Tolkar timer-specifikation som varaktighet (`5m`, `90s`, `1h30m`, `10m Paus`)
 * eller klockslag (`14:30`, `14:30 Återsamling`).
 */
export declare function parseTimerSpec(rawSpec: any, now?: number): {
    kind: string;
    targetHhMm: string;
    specText: string;
    durationMs: number;
    label: string;
} | {
    targetHhMm?: undefined;
    kind: string;
    specText: string;
    durationMs: number;
    label: string;
} | null;
/** Skapar kanonisk `[[timer:<id>|<spec>|<label>]]`-token (utan avslutande `|` om etikett saknas). */
export declare function createTimerToken(rawArg: any, id?: string): string;
/** Tolkar `[[timer:<id>|<spec>|<label>]]` eller `@timer`. */
export declare function parseTimerToken(rawToken: any, now?: number): {
    isRoomTimer: boolean;
    id: string;
    spec: string;
    label: string;
    specInfo: {
        kind: string;
        targetHhMm: string;
        specText: string;
        durationMs: number;
        label: string;
    } | {
        targetHhMm?: undefined;
        kind: string;
        specText: string;
        durationMs: number;
        label: string;
    };
} | null;
/**
 * Tolkar fri timer-inmatning från redigeringsfält: stöder `parseTimerSpec` (`5m`, `90s`, `1h30m`, `14:30`)
 * samt rena minut-tal som `7` eller `2.5` (tolkas som minuter).
 */
export declare function parseTimerEditSpec(rawInput: any, now?: number): {
    kind: string;
    targetHhMm: string;
    specText: string;
    durationMs: number;
    label: string;
} | {
    targetHhMm?: undefined;
    kind: string;
    specText: string;
    durationMs: number;
    label: string;
} | null;
/**
 * Returnerar tolkad timer-info om hela texten enbart består av en enstaka `[[timer:...]]` eller `@timer`-token.
 */
export declare function extractSingleTimerToken(rawText: any, now?: number): {
    isRoomTimer: boolean;
    id: string;
    spec: string;
    label: string;
    specInfo: {
        kind: string;
        targetHhMm: string;
        specText: string;
        durationMs: number;
        label: string;
    } | {
        targetHhMm?: undefined;
        kind: string;
        specText: string;
        durationMs: number;
        label: string;
    };
} | null;
/**
 * Byter ut widget-ID:n på klonade/inklistrade `[[timer/status/poll/countdown/pick:...]]`-tokens
 * så att duplicerade kort/block aldrig delar livestatus med originalet.
 */
export declare function regenerateLiveWidgetIdsInText(rawText: any): string;
/** Beräknar visningstext och kvarvarande tid för en timer utifrån widgetState + specInfo + `now`. */
export declare function computeTimerStateDisplay(timerState: any, specInfo: any, now?: number): {
    text: string;
    remainingMs: number;
    running: boolean;
    done: boolean;
};
/**
 * Tolkar inline-tärning som `{{dice}}`, `{{tärning}}`, `{{d20}}`, `{{2d6}}`, `{{dice:2d6#roll1}}`.
 * @param {string} rawToken
 * @param {{scopeId?: string}} [opts]
 */
export declare function parseDiceToken(rawToken: string, { scopeId }?: {
    scopeId?: string;
}): {
    id: string;
    count: number;
    sides: number;
    spec: string;
    tag: string;
    raw: string;
} | null;
/**
 * Slår `count` tärningar med `sides` sidor (stöder valfritt deterministiskt `seed`).
 * @param {{count?: number, sides?: number, seed?: number | string}} [opts]
 */
export declare function rollDiceValues({ count, sides, seed }?: {
    count?: number;
    sides?: number;
    seed?: number | string;
}): {
    count: number;
    sides: number;
    rolls: number[];
    total: number;
};
/** Renderar en skarp liten SVG-tärningsikon för d6-prickar eller siffertärning. */
export declare function renderDiceFaceSvg(value: any, sides?: number): string;
/** Beräknar visning och SVG för `{{dice}}` utifrån `parsed` + sparat `widgetState`. */
export declare function computeDiceDisplay(parsed: any, widgetState: any): {
    rolled: boolean;
    rolls: any;
    total: any;
    count: any;
    sides: any;
    spec: any;
    display: string;
    plain: any;
    faceSvg: string;
    faceKey: string;
    rollCount: number;
    history: any;
};
/** Cyklar status i ordningen Pågår -> Blockerad -> Klar -> Beslutad -> Pågår. */
export declare function nextStatusState(cur: any): string;
/** Tolkar `[[status:<id>|<state>|<label>]]`. */
export declare function parseStatusToken(rawToken: any): {
    id: string;
    initialState: string;
    label: string;
} | null;
/** Tolkar `[[poll:<id>|<opt1>|<opt2>...]]` (standardalternativ `👍|🤔|✋`). */
export declare function parsePollToken(rawToken: any): {
    id: string;
    options: string[];
} | null;
/** Beräknar röstantal per alternativ och aktuell aktörs röst. */
export declare function computePollDisplay(pollInfo: any, widgetState: any, actorId?: string): {
    id: any;
    options: any;
    counts: any[];
    myVote: number | null;
    totalVotes: any;
    votes: any;
};
/**
 * Tolkar nedräkningsspecifikation: `YYYY-MM-DD`, `YYYY-MM-DD HH:MM`, `YYYY-MM-DDTHH:MM`, eller `HH:MM`.
 */
export declare function parseCountdownSpec(rawSpec: any, now?: number): {
    kind: string;
    specText: string;
    targetMs: number;
    label: string;
} | null;
/** Skapar `[[countdown:<id>|<spec>|<label>]]`-token. */
export declare function createCountdownToken(rawArg: any, id?: string): string;
/** Tolkar `[[countdown:<id>|<spec>|<label>]]`. */
export declare function parseCountdownToken(rawToken: any, now?: number): {
    id: string;
    spec: string;
    targetMs: number;
    label: string;
} | null;
/** Beräknar visningstext, kvarvarande tid och `done` för en nedräkning. */
export declare function computeCountdownDisplay(specOrToken: any, now?: number): {
    text: string;
    remainingMs: number;
    done: boolean;
    label: string;
    targetMs?: undefined;
} | {
    text: string;
    remainingMs: number;
    done: boolean;
    targetMs: number;
    label: string;
};
/** Tolkar `[[pick:<id>|<mode>|<label>]]`. */
export declare function parsePickToken(rawToken: any): {
    id: string;
    mode: string;
    label: string;
} | null;
/** Slumpar fram en deltagare deterministiskt vid seed/rng eller med `Math.random`. */
export declare function pickRandomParticipant(candidates?: any[], seedOrRng?: undefined): {
    id: string;
    name: string;
} | null;
/** Beräknar dokumentprogress (`done/total klara`) från `ctx.docProgress` eller `extractDocumentReferences(ctx.doc)`. */
export declare function computeProgressDisplay(_rawToken?: string, ctx?: {}): {
    done: number;
    total: number;
    label: string;
};
/** Beräknar antal aktiva användare för `@online`. */
export declare function computeOnlineDisplay(ctx?: {}): {
    count: number;
    label: string;
};
/** Validerar QR-mål mot XSS (`javascript:`, `data:` etc.) och tillåter enbart säkra rumssökvägar och http(s)-URL:er. */
export declare function sanitizeQrTarget(rawTarget: any): string;
/** Tolkar `[[qr:<target>|<label>]]` och stödjer `room`/`@room`/`/` som alias för aktuellt rum. */
export declare function parseQrToken(rawToken: any, opts?: {}): {
    rawTarget: string;
    safeTarget: string;
    isCurrentRoom: boolean;
    valid: boolean;
    label: string;
} | null;
/**
 * Extraherar en ensam giltig `[[qr:...]]`-token när hela blockets text enbart består av en QR-token.
 */
export declare function extractSingleQrToken(rawText: any, opts?: {}): {
    rawTarget: string;
    safeTarget: string;
    isCurrentRoom: boolean;
    valid: boolean;
    label: string;
    raw: string;
} | null;
/** Skapar `[[qr:<target>|<label>]]`-token om målet är säkert (bevarar `room`-aliaset). */
export declare function createQrToken(rawTarget: any, label?: string): string;
/** Renderar SVG-sträng för säker QR-måladdress (returnerar tom sträng vid osäker adress). */
export declare function renderQrWidgetSvg(rawTarget: any, opts?: {}): string;
/** Avgör om en aktör får rösta i live-widgets utifrån dokumentets låsstatus och roll. */
export declare function canVoteInLiveWidgets(doc: any, actor: any, { allowVotes }?: {
    allowVotes?: boolean | undefined;
}): boolean;
/**
 * Bygger en kanonisk `widget.update`-operation utifrån en widget-handling och rumskontext.
 * @param {Record<string, any>} [act]
 * @param {Record<string, any>} [roomCtx]
 */
export declare function buildWidgetUpdateOp(act?: Record<string, any>, roomCtx?: Record<string, any>): any;
/**
 * Ren, additiv tillståndsreducerare för live-widgets i dokument/rum.
 * Bevarar okända widget-nycklar och okända fält samt skyddar mot gästmutationer på timer/status/slumpa.
 */
export declare function applyLiveWidgetUpdate(prevMap: any, op: any, actor: any, at?: number, { canEdit, allowGuestPoll, participants }?: {
    allowGuestPoll?: boolean | undefined;
    canEdit?: boolean | undefined;
    participants?: never[] | undefined;
}): {
    ok: boolean;
    error: string;
    state?: undefined;
    widget?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    state: any;
    widget: any;
};
/** Läser ett widget-tillstånd från ett kontextobjekt (`widgets`, `liveWidgets` eller `doc.liveWidgets`). */
export declare function readWidgetFromCtx(ctx: any, id: any, nowMs?: number): any;
/**
 * Konverterar live-widgettokens i text till läsbar svensk klartext för Markdown-, HTML- och CSV-rapporter.
 */
export declare function renderLiveWidgetsToPlainText(rawText: any, ctx?: {}): string;
