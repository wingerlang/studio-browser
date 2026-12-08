/**
 * Löser upp vilket blad och vilken cellnyckel en toppnivå-override avser:
 * 1) explicit `Sheet!Cell`-prefix, 2) `scenario.sheetId`, 3) enda bladet som fallback.
 * @template T
 * @param {string} rawKey
 * @param {Record<string, unknown> | null | undefined} scenario
 * @param {Record<string, T>} sheetMap
 * @returns {{ entry: T, cellRef: string } | null}
 */
export declare function resolveScenarioOverrideTarget<T>(rawKey: string, scenario: Record<string, unknown> | null | undefined, sheetMap: Record<string, T>): {
    entry: T;
    cellRef: string;
} | null;
/** Strippar dolda/redacted cellkoordinater ur toppnivå-scenarios vid läsprojektion. */
export declare function scrubTopLevelScenarios(scenarios: any, sheetChecks: any): any;
/** Write-safe sammanslagning av toppnivå-scenarios vid sparning (`0 bytes` läcka / tamper-skydd). */
export declare function mergeTopLevelScenariosSafe(curScenarios: any, incScenarios: any, restrictedBySheet: any, counters: any): {};
/** Samlar dolda cellkoordinater per blad och skyddar `editLog`/`proposals`/`ruleTemplates`/`scenarios` vid rumssparande. */
export declare function mergeTopLevelArkSecurityState(cur: any, next: any, principalId: any, opts: any, prepareSheetFn: any, counters: any): void;
