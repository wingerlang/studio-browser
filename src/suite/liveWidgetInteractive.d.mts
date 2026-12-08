export declare const STATUS_STATES: readonly string[];
export declare const DEFAULT_POLL_OPTIONS: readonly string[];
export declare const RAG_STATES: readonly string[];
/** Tolkar inline-tärning som `{{dice}}`, `{{tärning}}`, `{{d20}}`, `{{2d6}}`, `{{dice:2d6#roll1}}`. */
export declare function parseDiceToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    count: number;
    sides: number;
    spec: string;
    tag: string;
    raw: string;
} | null;
/** Slår `count` tärningar med `sides` sidor (stöder valfritt deterministiskt `seed`). */
export declare function rollDiceValues({ count, sides, seed }?: {
    count?: number | undefined;
    seed?: undefined;
    sides?: number | undefined;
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
/** Tolkar `[[poll:<id>|<opt1>|<opt2>...]]`. */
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
/** Tolkar `[[pick:<id>|<mode>|<label>]]`. */
export declare function parsePickToken(rawToken: any): {
    id: string;
    mode: string;
    label: string;
} | null;
/** Slumpar fram en deltagare deterministiskt vid seed/rng eller kryptografisk slump. */
export declare function pickRandomParticipant(candidates?: any[], seedOrRng?: undefined): {
    id: string;
    name: string;
} | null;
/** Tolkar `{{räknare:Kaffe; 0; steg:1}}` / `{{counter:...}}` (kommutativ delta). */
export declare function parseCounterToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    label: string;
    initial: number;
    step: number;
    tag: string;
    raw: string;
} | null;
/** Beräknar visning och delta för `{{räknare:...}}`. */
export declare function computeCounterDisplay(parsed: any, state: any): {
    value: any;
    baseValue: number;
    totalDelta: any;
    step: number;
    label: string;
    display: string;
    actorDeltas: any;
};
/** Tolkar `{{betyg:1..5}}` / `{{rating:Titel; 1..5}}`. */
export declare function parseRatingToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    min: number;
    max: number;
    label: string;
    tag: string;
    raw: string;
} | null;
/** Beräknar medelvärde, fördelning och aktörens betyg för `{{betyg:...}}`. */
export declare function computeRatingDisplay(parsed: any, state: any, actorId?: string): {
    min: number;
    max: number;
    count: number;
    average: number;
    values: number[];
    myRating: number | null;
    ratings: any;
    label: string;
    display: string;
};
/** Tolkar `{{slantsingling}}` / `{{coin}}`. */
export declare function parseCoinToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    label: string;
    tag: string;
    raw: string;
} | null;
/** Beräknar visning för `{{slantsingling}}` (`Krona` = 1, `Klave` = 0). */
export declare function computeCoinDisplay(parsed: any, state: any): {
    flipped: boolean;
    side: any;
    numericValue: number | null;
    flipCount: number;
    history: any;
    label: string;
    display: any;
};
/** Tolkar `{{hjul:Pizza; Sushi; Tacos}}` / `{{wheel:...}}` (`;` standard, `|` fallback). */
export declare function parseWheelToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    options: any;
    tag: string;
    raw: string;
} | null;
/** Beräknar visning för `{{hjul:...}}`. */
export declare function computeWheelDisplay(parsed: any, state: any): {
    options: any;
    winner: any;
    winnerIdx: any;
    spun: boolean;
    spinCount: number;
    history: any;
    display: any;
};
/** Tolkar `{{trafikljus}}` / `{{rag}}` (`1|2|3` = Grön/Gul/Röd). */
export declare function parseRagToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    initialLevel: number;
    label: string;
    tag: string;
    raw: string;
} | null;
/** Beräknar visning och triggarvärde för `{{trafikljus}}`. */
export declare function computeRagDisplay(parsed: any, state: any): {
    level: any;
    state: string;
    emoji: string;
    label: string;
    display: string;
};
/** Reducerar interaktiva widgets (`status`, `poll`, `pick`, `dice`, `counter`, `rating`, `coin`, `wheel`, `rag`). */
export declare function applyInteractiveWidgetUpdate(kind: any, cur: any, id: any, p: any, action: any, actorId: any, nowMs: any, updatedBy: any, participants?: any[]): {
    ok: boolean;
    widget: any;
} | {
    ok: boolean;
    error: string;
};
