/**
 * Tolkar en Ark-cell med ett smart inline-objekt och returnerar dess aktuella värde, sekunder,
 * metadatafält och om objektet tickar i realtid. Returnerar `null` för vanliga celler och formler.
 * @param {string} rawStr
 * @param {{doc?: any, sheetId?: string, cellKey?: string, now?: Date | number | string, roomContext?: any}} [opts]
 */
export declare function resolveSmartObjectCell(rawStr: string, { doc, sheetId, cellKey, now, roomContext }?: {
    doc?: any;
    sheetId?: string;
    cellKey?: string;
    now?: Date | number | string;
    roomContext?: any;
}): {
    kind: string;
    widgetId: string;
    value: number;
    numeric: number;
    text: string;
    seconds: number;
    ticking: boolean;
    fields: {
        seconds: number;
        sekunder: number;
        minutes: number;
        minuter: number;
        hour: number;
        timme: number;
        minute: number;
        minut: number;
        second: number;
        sekund: number;
        text: string;
    };
} | {
    kind: string;
    widgetId: string;
    isDice: boolean;
    value: any;
    numeric: any;
    text: any;
    seconds: null;
    ticking: boolean;
    fields: {
        total: any;
        summa: any;
        rolled: boolean;
        slagen: boolean;
        rolls: any;
        count: any;
        sides: any;
        spec: any;
        rollcount: number;
    };
    isRoomTimer?: undefined;
    options?: undefined;
    counts?: undefined;
} | {
    isDice?: undefined;
    kind: string;
    widgetId: string;
    isRoomTimer: boolean;
    value: number;
    numeric: number;
    text: string;
    seconds: number;
    ticking: boolean;
    fields: {
        seconds: number;
        sekunder: number;
        ms: number;
        minutes: number;
        minuter: number;
        hours: number;
        timmar: number;
        running: boolean;
        aktiv: boolean;
        done: boolean;
        klar: boolean;
        duration: number;
        elapsed: number;
        forfluten: number;
        progress: number;
        label: string;
        text: string;
    };
    options?: undefined;
    counts?: undefined;
} | {
    isDice?: undefined;
    isRoomTimer?: undefined;
    kind: string;
    widgetId: string;
    value: number;
    numeric: number;
    text: string;
    seconds: number;
    ticking: boolean;
    fields: {
        seconds: number;
        sekunder: number;
        ms: number;
        minutes: number;
        minuter: number;
        hours: number;
        timmar: number;
        days: number;
        dagar: number;
        done: boolean;
        klar: boolean;
        label: string;
        text: string;
    };
    options?: undefined;
    counts?: undefined;
} | {
    isDice?: undefined;
    isRoomTimer?: undefined;
    kind: string;
    widgetId: string;
    value: any;
    numeric: any;
    text: string;
    seconds: null;
    ticking: boolean;
    options: any;
    counts: any[];
    fields: {
        votes: any;
        roster: any;
        röster: any;
        total: any;
        top: string;
        vinnare: string;
        winner: string;
        topcount: number;
        options: any;
        myvote: any;
        text: string;
    };
} | {
    isDice?: undefined;
    isRoomTimer?: undefined;
    options?: undefined;
    counts?: undefined;
    kind: string;
    widgetId: string;
    value: string;
    numeric: null;
    text: string;
    seconds: null;
    ticking: boolean;
    fields: {
        state: string;
        status: string;
        label: string;
        done: boolean;
        klar: boolean;
        blocked: boolean;
        index: number;
        text: string;
    };
} | {
    isDice?: undefined;
    isRoomTimer?: undefined;
    options?: undefined;
    counts?: undefined;
    kind: string;
    widgetId: string;
    value: string;
    numeric: null;
    text: string;
    seconds: null;
    ticking: boolean;
    fields: {
        winner: string;
        vinnare: string;
        name: string;
        namn: string;
        count: any;
        antal: any;
        label: string;
        text: string;
    };
} | {
    isDice?: undefined;
    isRoomTimer?: undefined;
    options?: undefined;
    counts?: undefined;
    kind: string;
    widgetId: string;
    value: number;
    numeric: number;
    text: string;
    seconds: null;
    ticking: boolean;
    fields: {
        done: number;
        klar: number;
        klara: number;
        total: number;
        totalt: number;
        ratio: number;
        percent: number;
        procent: number;
        text: string;
    };
} | {
    isDice?: undefined;
    isRoomTimer?: undefined;
    options?: undefined;
    counts?: undefined;
    kind: string;
    widgetId: string;
    value: number;
    numeric: number;
    text: string;
    seconds: null;
    ticking: boolean;
    fields: {
        count: number;
        antal: number;
        online: number;
        text: string;
    };
} | null;
/**
 * Konverterar smart objekt, tal eller tidssträng (`"04:30"`, `"1h 30m"`, `"⏱ 02:15 · Paus"`) till sekunder.
 * @param {any} val
 * @param {any} [smartObj]
 * @returns {number | null}
 */
export declare function parseDurationToSeconds(val: any, smartObj?: any): number | null;
/**
 * Konverterar smart objekt eller text/tid/valuta/procent till rent tal.
 * @param {any} val
 * @param {any} [smartObj]
 * @returns {number | null}
 */
export declare function parseSmartToNumber(val: any, smartObj?: any): number | null;
/**
 * Hämtar namngivet fält eller röstalternativ från ett smart objekt (`=SMART(A1; "running")` etc.).
 * @param {any} smartObj
 * @param {any} fieldName
 * @param {any} [fallbackVal]
 */
export declare function getSmartObjectField(smartObj: any, fieldName: any, fallbackVal?: any): any;
/**
 * Hittar alla cellnycklar i ett blad som innehåller en viss live-widget (eller rums-timer).
 * @param {any} sheet
 * @param {string} sheetId
 * @param {string} widgetId
 * @param {{isRoomTimer?: boolean}} [opts]
 * @returns {string[]}
 */
export declare function findSmartObjectCellKeysForWidget(sheet: any, sheetId: string, widgetId: string, { isRoomTimer }?: {
    isRoomTimer?: boolean;
}): string[];
/**
 * Returnerar cellnycklar i ett blad vars smarta objekt tickar nu eller nyss avslutade ett tick (1 -> 0).
 * @param {any} sheet
 * @param {any} doc
 * @param {string} sheetId
 * @param {Date | number} [now]
 * @param {any} [roomContext]
 * @param {Record<string, any> | null} [prevEvalCells]
 * @returns {string[]}
 */
export declare function findTickingSmartObjectKeys(sheet: any, doc: any, sheetId: string, now?: Date | number, roomContext?: any, prevEvalCells?: Record<string, any> | null): string[];
