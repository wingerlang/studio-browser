export declare function normalizeRuleTags(raw: any): string[];
export declare function isPrivateSourceObject(obj: any): boolean;
/** Skapar en normaliserad Source-regel (stöder både `{match, set}` och Lager-3 DSL `när … → föreslå …`). */
export declare function makeSourceRule(rawInput?: {}, fallbackId?: string): {
    id: any;
    name: string;
    enabled: boolean;
    mode: any;
    dsl?: any;
    parsedWhen?: (import("../types/core.mjs").FacilitateCondition & {
        filter?: ReturnType<typeof import("../core/dslGrammar.mjs").parseDslFilter>;
        widget?: string;
    }) | undefined;
    match: {
        kind: any;
        titleContains: string;
        tag: string;
        senderContains: string;
        folderContains: string;
        fieldKey: string;
        fieldContains: string;
    };
    set: {
        category: string;
        addTags: string[];
        status: any;
        visibility: any;
        boundConceptId: any;
    };
};
/** Utvärderar om en regel matchar ett Source-objekt (aldrig på `private`-objekt). */
export declare function ruleMatches(rule: any, obj: any): boolean;
/** Applicerar signal- och kategoriseringsregler (`föreslå` som standard för Lager-3 DSL-regler). */
export declare function applySourceRules(obj: any, rules?: any[], { force, applySuggestions, now }?: {
    applySuggestions?: boolean | undefined;
    force?: boolean | undefined;
    now?: number | undefined;
}): any;
/** Accepterar ett `föreslå`-förslag och spårar ändringen under `appliedByRuleId`. */
export declare function acceptSourceRuleSuggestion(obj: any, ruleId: any, { force, now }?: {
    force?: boolean | undefined;
    now?: number | undefined;
}): any;
/** Ångrar/återställer enbart de ändringar eller förslag som gjorts av `ruleId` (`rule:revert`). */
export declare function revertSourceRuleOnObject(obj: any, ruleId: any): {
    obj: any;
    changed: boolean;
};
/** Lindar in ett `SourceObject` som Core-nod där `private` strippas helt ur öppen metadata och kräver `partitionStore`. */
export declare function wrapSourceObjectAsCoreNode(obj: any, { conceptNodeId, actorId, now }?: {
    actorId?: string | undefined;
    conceptNodeId?: null | undefined;
    now?: number | undefined;
}): {
    id: string;
    kind: string;
    appType: string;
    parentId: any;
    tags: any[];
    title: string;
    properties: {
        visibilityPartition: string;
        sourceObjectId: any;
        ownerPrincipalId: any;
        kind?: undefined;
        status?: undefined;
        occurredAt?: undefined;
    } | {
        ownerPrincipalId?: undefined;
        visibilityPartition: any;
        sourceObjectId: any;
        kind: any;
        status: any;
        occurredAt: any;
    };
    payloadRef: string;
    payload: any;
    security: {
        inheritParent: boolean;
        denyMode: string;
        labels: string[];
        rules: {
            principalId: any;
            effect: string;
            actions: string[];
        }[];
    };
    provenance: {
        createdBy: any;
        createdAt: string;
        updatedBy: any;
        updatedAt: string;
    };
};
/** Sparar ett `SourceObject` i `coreStore` så `'private'` alltid går via `requiresSecurityPartition()` till `partitionStore` (`0 bytes` i `nodes.json`). */
export declare function saveSourceObjectPartitioned(coreStore: any, obj: any, opts?: {}): Promise<{
    node: any;
    partitioned: boolean;
}>;
/** Flyttar alla `private`-objekt ur ett `Source`-dokument till `partitionStore` (`0 bytes` kvar i öppet dokument). */
export declare function partitionPrivateSourceObjects(state: any, partitionStore: any): {
    state: any;
    privateRefs: {
        id: string;
        ref: string;
        ownerPrincipalId: any;
    }[];
};
/** Återförenar enbart ägarens egna `private`-objekt från `partitionStore` (Zero-Leak för alla andra). */
export declare function rehydratePrivateSourceObjects(state: any, partitionStore: any, actor: any): any;
