export declare const DEFAULT_SUITE_BRAND: Readonly<{
    suite: "Concept";
    separator: " | ";
    workspace: "Concept | Space";
    workspaceShort: "CONCEPT";
    finder: "Magic Finder";
    tools: Readonly<{
        whiteboard: Readonly<{
            name: "Board";
            tagline: "Realtidswhiteboard med flikar, lappar, sektioner, tyst runda, magneter och 100p.";
        }>;
        pulse: Readonly<{
            name: "Pulse";
            tagline: "Ordmoln, omröstning, skala, levande stämningsvåg och Topp-2-duell i realtid.";
        }>;
        mindmap: Readonly<{
            name: "Mind";
            tagline: "Samarbets-tankekarta med grenar, hopfällning och export till lappar.";
        }>;
        deck: Readonly<{
            name: "Deck";
            tagline: "Interaktiva presentationer i realtid med följ-ledare, Q&A, reaktioner och inbäddade verktyg.";
        }>;
        notes: Readonly<{
            name: "Notes";
            tagline: "Snabbkort som Google Keep + anteckningsbok som OneNote med checklistor, tabeller & live datakällor.";
        }>;
        ark: Readonly<{
            name: "Ark";
            tagline: "Realtidskalkyl med formler, kolumntyper och sömlösa live-länkar.";
        }>;
        source: Readonly<{
            name: "Source";
            tagline: "Kurateringsbart källflöde med inkorg, regler, vyer och gemensam Blob Store.";
        }>;
        messages: Readonly<{
            name: "Messages";
            tagline: "Enhetlig kommunikationsbas för mejl, meddelanden, @notiser och förhandsvisade utskick.";
        }>;
        studio: Readonly<{
            name: "Space";
            tagline: "Master-arbetsyta med flikar, dynamisk split-screen, dra-för-att-dela och samlad rapport.";
        }>;
    }>;
}>;
export declare const SUITE_BRAND: {
    suite: string;
    separator: string;
    workspace: string;
    workspaceShort: string;
    finder: string;
    tools: Record<string, {
        name?: string;
        tagline?: string;
    }>;
};
export declare function normalizeBrandToolKey(toolId: any): any;
export declare function getSuiteBrand(): {
    suite: string;
    separator: string;
    workspace: string;
    workspaceShort: string;
    finder: string;
    tools: Record<string, {
        name?: string;
        tagline?: string;
    }>;
};
export declare function suiteName(): string;
export declare function toolShortName(toolId: any): string;
export declare function toolFullName(toolId: any): string;
export declare function toolTagline(toolId: any): string;
/**
 * Tillåt värdappar eller framtida konfiguration att byta namn på sviten eller enskilda verktyg vid körning.
 */
export declare function configureSuiteBrand(overrides?: {}): {
    suite: string;
    separator: string;
    workspace: string;
    workspaceShort: string;
    finder: string;
    tools: Record<string, {
        name?: string;
        tagline?: string;
    }>;
};
/**
 * Registrerar ett värdspecifikt verktyg eller tillägg i svitens varumärkesregister.
 * @param {string} rawKey
 * @param {{ name?: string, tagline?: string }} [entry]
 */
export declare function registerSuiteBrandTool(rawKey: string, entry?: {
    name?: string;
    tagline?: string;
}): {
    name?: string;
    tagline?: string;
} | null;
export declare function resetSuiteBrand(): {
    suite: string;
    separator: string;
    workspace: string;
    workspaceShort: string;
    finder: string;
    tools: Record<string, {
        name?: string;
        tagline?: string;
    }>;
};
