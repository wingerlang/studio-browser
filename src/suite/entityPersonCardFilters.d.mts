/** Hämtar ursprunglig personpost från `ctx.people` för fält som inte ingår i `CanonicalPersonRecord`. */
export declare function findRawPersonRecord(ctx: any, canonicalPerson: any, resolver: any): Record<string, unknown> | null;
/** Avgör om en krets, roll eller historikpost är konfidentiell/privat. */
export declare function isConfidentialEntry(entry: any): boolean;
/** Fail-closed kontroll av om betraktaren får se en krets (kräver explicit medlemskap vid konfidentiell krets). */
export declare function canViewerSeeCircle(circle: any, viewer: any, audienceView: any, resolver: any): any;
/** Filtrerar kontorshistorik Zero-Leak-säkert (döljer redacted/hidden/invisible samt konfidentiell historik i `audienceView`). */
export declare function filterVisibleOfficeHistory(person: any, rawPerson?: null, audienceView?: boolean): any[];
/** Filtrerar aktiva roller Zero-Leak-säkert via `partitionPersonRoles` och `canViewerSeeDepthTier`. */
export declare function filterVisiblePersonRoles(person: any, ctx: any, resolver: any): any[];
/** Returnerar fail-closed Zero-Leak-filtrerade kretsar/grupper och korskollar strängnamn mot `ctx.circles`. */
export declare function resolveVisiblePersonCircles(person: any, rawPerson: any, ctx: any, resolver: any): {
    name: string;
    entityKey: string;
    confidential: boolean;
}[];
