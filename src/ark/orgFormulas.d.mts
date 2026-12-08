export declare const ORG_ACCESS_ERROR = "#\u00C5TKOMST!";
/** Returnerar `true` om funktionsnamnet hör till org-/kalenderformlerna. */
export declare function isOrgFormulaName(rawName: any): boolean;
/** Returnerar `true` om aktören är extern gäst eller saknar organisationsbehörighet. */
export declare function isUnauthorizedOrgActor(actor: any): boolean;
/** Beräknar deterministiskt tidsfönster (`fromMs`, `toMs`, `weekdays`) för `"dag"`, `"vecka"` eller `"månad"`. */
export declare function resolvePeriodBounds(periodRaw?: string, nowInput?: number, customWindow?: null): {
    fromMs: number;
    toMs: number;
    fromIso: string;
    toIso: string;
    weekdays: number;
};
/** Utvärderar `=MÖTESTID`, `=TILLGÄNGLIG` och `=TEAMSTORLEK` med strikt Zero-Leak ReBAC (`#ÅTKOMST!`). */
export declare function evalOrgFormula(rawName: any, evalArgNodes: any, ctx?: {}): any;
