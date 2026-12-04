export declare const COMMAND_COLLECT_EVENT = "concept-command-collect";
/** Normaliserar svensk/engelsk text för diakritik-tolerant sökning och aliasmatchning. */
export declare function foldSv(value: any): string;
/**
 * Tolkar en rå söksträng i Ctrl+K-paletten och avgör om den är ett `/`-kommando,
 * vilket kommando som avses och eventuella inline-argument.
 */
export declare function parsePaletteInput(rawQuery?: string): {
    raw: string;
    isSlash: boolean;
    commandToken: string;
    rawToken: string;
    args: string;
    argParts: string[];
    hasSpaceAfterToken: boolean;
};
/**
 * Registrerar ett globalt `/`-masterkommando i hela Concept-sviten.
 * Returnerar en funktion för att avregistrera kommandot igen.
 */
export declare function registerGlobalCommand(def: any): () => void;
export declare function unregisterGlobalCommand(id: any): boolean;
export declare function listGlobalCommands(): any[];
export declare function clearCustomGlobalCommands(): void;
export declare const BUILTIN_MASTER_COMMANDS: readonly any[];
/** Slår ihop inbyggda, globala och kontext-specifika kommandon och filtrerar på tillgänglighet. */
export declare function resolveAvailableCommands(ctx?: {}): any[];
/** Matchar och rangordnar masterkommandon mot rå query (stöder både `/...` och vanlig hybridsök). */
export declare function matchMasterCommands(commands: any, query?: string, { slashOnly, limit }?: {
    limit?: number | undefined;
    slashOnly?: boolean | undefined;
}): any[];
/** Filtrerar undermenyns objekt med svensk/engelsk diakritik-tolerant sökning. */
export declare function filterSubItems(items: any, query?: string): any[];
