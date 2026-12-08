/** Genererar ett kort, kollisionsfritt och token-säkert widget-id. */
export declare function createWidgetId(prefix?: string): string;
/** Skapar stabilt hash-id för deterministiska inline-widgets. */
export declare function hashWidgetKey(input: any): string;
/** Delar upp `raw` på semikolon `;` utanför citattecken `"..."` och nästade `{{...}}`. */
export declare function splitMustacheParams(raw: any): string[];
/** Beräknar ms till nästa förekomst av `HH:MM` (eller `HH:MM:SS`) i Europe/Stockholm. */
export declare function msUntilNextOccurrence(targetHhMm: any, now?: number): number;
/** Formaterar millisekunder som `MM:SS` eller `HH:MM:SS`. */
export declare function formatCountdownMs(ms: any): string;
/** Tolkar timer-specifikation som varaktighet (`5m`, `90s`, `1h30m Paus`) eller klockslag (`14:30`). */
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
/** Skapar kanonisk `[[timer:<id>|<spec>|<label>]]`-token. */
export declare function createTimerToken(rawArg: any, id?: string): string;
/** Tolkar `[[timer:<id>|<spec>|<label>]]`, `{{timer(:spec)}}` eller `@timer`. */
export declare function parseTimerToken(rawToken: any, now?: number, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    isRoomTimer: boolean;
    id: string;
    spec: string;
    label: string;
    specInfo: {
        kind: string;
        specText: string;
        durationMs: number;
        label: string;
    };
} | {
    isRoomTimer: boolean;
    id: string;
    spec: string;
    label: string;
    specInfo: {
        label: string;
    } | {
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
/** Tolkar fri timer-inmatning (`5m`, `90s`, `14:30`, `7`). */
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
/** Returnerar tolkad timer-info om hela texten enbart består av en `[[timer:...]]`, `{{timer...}}` eller `@timer`. */
export declare function extractSingleTimerToken(rawText: any, now?: number): {
    isRoomTimer: boolean;
    id: string;
    spec: string;
    label: string;
    specInfo: {
        label: string;
    } | {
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
/** Beräknar visningstext och kvarvarande tid för en timer. */
export declare function computeTimerStateDisplay(timerState: any, specInfo: any, now?: number): {
    text: string;
    remainingMs: any;
    running: boolean;
    done: boolean;
};
/** Tolkar nedräkningsspecifikation: `YYYY-MM-DD`, `YYYY-MM-DD HH:MM`, eller `HH:MM`. */
export declare function parseCountdownSpec(rawSpec: any, now?: number): {
    kind: string;
    specText: string;
    targetMs: number;
    label: string;
} | null;
/** Skapar `[[countdown:<id>|<spec>|<label>]]`-token. */
export declare function createCountdownToken(rawArg: any, id?: string): string;
/** Tolkar `[[countdown:<id>|<spec>|<label>]]` eller `{{countdown:...}}`. */
export declare function parseCountdownToken(rawToken: any, now?: number, { scopeId }?: {
    scopeId?: string | undefined;
}): {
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
/** Tolkar `{{tidtagning}}` / `{{stopwatch}}` / `{{tidtagning:Etikett}}`. */
export declare function parseStopwatchToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    label: string;
    tag: string;
    raw: string;
} | null;
/** Beräknar förfluten tid och visning för uppräknande tidtagning. */
export declare function computeStopwatchDisplay(parsed: any, state: any, now?: number): {
    elapsedMs: number;
    seconds: number;
    running: boolean;
    laps: any;
    label: string;
    text: string;
    display: string;
};
/** Tolkar `{{pomodoro}}` / `{{fokus}}` / `{{pomodoro:25/5; Etikett}}`. */
export declare function parsePomodoroToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    workMs: number;
    breakMs: number;
    workMin: number;
    breakMin: number;
    label: string;
    tag: string;
    raw: string;
} | null;
/** Beräknar aktiv fas, kvarvarande tid och antal cykler för Pomodoro / Fokus-timer. */
export declare function computePomodoroDisplay(parsed: any, state: any, now?: number): {
    phase: string;
    phaseLabel: string;
    remainingMs: any;
    seconds: number;
    running: boolean;
    done: boolean;
    cycles: number;
    label: string;
    text: string;
    display: string;
};
/** Reducer för timer-operationer (`start`, `pause`, `add`, `set`, `reset`, `toggle`). */
export declare function applyTimerUpdate(cur: any, id: any, p: any, action: any, nowMs: any, updatedBy: any): {
    ok: boolean;
    widget: any;
} | {
    ok: boolean;
    error: string;
};
/** Reducer för `stopwatch` och `pomodoro`. */
export declare function applyClockWorkflowUpdate(kind: any, cur: any, id: any, p: any, action: any, nowMs: any, updatedBy: any): {
    ok: boolean;
    widget: any;
} | {
    ok: boolean;
    error: string;
};
