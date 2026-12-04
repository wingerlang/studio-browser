/** Maskera känsliga svenska ID/telefon-värden till deterministiska, ogiltiga dummy-mönster. */
export declare function maskSensitiveValue(raw: any, kind?: string): string;
/** Skapa en arbetsboksomfattande 1:1-pseudonymiserare för konsekvent mappning mellan blad och rader. */
export declare function createPseudonymMapper(seed?: string): {
    mapPerson: (orig: any) => any;
    mapEmail: (orig: any, linkedPerson?: null) => any;
    mapEntity: (kind: any, orig: any, linkedPerson?: null) => any;
    scrubText: (text: any) => string;
    getPersonMeta: (name: any) => any;
};
/** Statistisk närliggande jitter av numeriska värden och datum utan att bryta rimliga intervall. */
export declare function jitterValue(rawVal: any, semanticType: any, colProfile: any, prng: any): any;
/** Förhandsgranska anonymisering av ett blad med statistik, fältprofiler och atomisk batch. */
export declare function previewSheetAnonymization(doc: any, sheetId?: null, { seed, preserveFormulas, mapper }?: {
    mapper?: null | undefined;
    preserveFormulas?: boolean | undefined;
    seed?: string | undefined;
}): {
    sheetId: any;
    columnProfiles: {};
    sampleChanges: {
        key: string;
        colTitle: any;
        semanticType: any;
        before: string;
        after: string;
    }[];
    totalChanges: number;
    formulaCount: number;
    changes: {
        key: string;
        raw: string;
    }[];
};
/** Generera säkra, ångerbara operationer (i bladet eller som ny kopia) för /anonymisera. */
export declare function anonymizeSheet(doc: any, sheetId?: null, { seed, mode, copyName }?: {
    copyName?: null | undefined;
    mode?: string | undefined;
    seed?: string | undefined;
}): {
    ok: boolean;
    error: string;
    ops: never[];
    newSheetId?: undefined;
    preview?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    newSheetId: string;
    ops: Record<string, unknown>[];
    preview: {
        sheetId: any;
        columnProfiles: {};
        sampleChanges: {
            key: string;
            colTitle: any;
            semanticType: any;
            before: string;
            after: string;
        }[];
        totalChanges: number;
        formulaCount: number;
        changes: {
            key: string;
            raw: string;
        }[];
    };
} | {
    error?: undefined;
    newSheetId?: undefined;
    ok: boolean;
    ops: {
        type: string;
        sheetId: any;
        changes: {
            key: string;
            raw: string;
        }[];
    }[];
    preview: {
        sheetId: any;
        columnProfiles: {};
        sampleChanges: {
            key: string;
            colTitle: any;
            semanticType: any;
            before: string;
            after: string;
        }[];
        totalChanges: number;
        formulaCount: number;
        changes: {
            key: string;
            raw: string;
        }[];
    };
};
/**
 * Icke-destruktiv arbetsboksanonymisering helt i minnet (bevarar `redacted`, formler & strippar frö/salt).
 */
export declare function anonymizeWorkbookInMemory(doc: any, { seed, preserveFormulas }?: {
    preserveFormulas?: boolean | undefined;
    seed?: string | undefined;
}): any;
