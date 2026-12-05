/** Öppnar filväljare för CSV, TSV eller tabulär JSON. */
export declare function openDataFilePicker(host: any): Promise<void>;
/** Importerar textinnehåll från CSV/TSV/JSON till aktivt eller nytt blad. */
export declare function importDataFileContent(host: any, text: any, filename?: string, handle?: null, { replaceSheetId }?: {
    replaceSheetId?: null | undefined;
}): boolean;
/** Sparar tillbaka ändringar till kopplad CSV/JSON-fil eller laddar ner kopia. */
export declare function saveLinkedDataFile(host: any, sheetId?: null): Promise<boolean>;
/** Läser in en kopplad fil från disk på nytt. */
export declare function reloadLinkedDataFile(host: any, sheetId?: null): Promise<boolean>;
